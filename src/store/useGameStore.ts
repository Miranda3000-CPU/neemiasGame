import { create } from 'zustand';
import {
  BASE_SPEED,
  GameState,
  HIT_SLOW_DURATION,
  INVULN_DURATION,
  PURSUIT_DURATION,
  computeScore,
} from '@/src/game/rules';
import { liveTelemetry, resetLiveTelemetry } from '@/src/game/liveState';
import { gameAudio } from '@/src/game/audio';

const HIGH_SCORE_STORAGE_KEY = 'neemias_jerusalem_highscore_v1';

function syncBodyDataset(state: GameState): void {
  if (typeof document === 'undefined') return;
  const map: Record<GameState, string> = {
    MENU: 'title',
    PLAYING: 'playing',
    PAUSED: 'paused',
    GAME_OVER: 'gameover',
  };
  document.body.dataset.state = map[state];
}

function readStoredHighScore(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeStoredHighScore(value: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(Math.floor(value)));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export interface GameStoreState {
  gameState: GameState;
  score: number;
  distance: number;
  bonusPoints: number;
  collectiblesCount: number;
  highScore: number;
  isNewRecord: boolean;
  speed: number;
  lives: number;
  maxLives: number;
  isPursued: boolean;
  pursuitTimer: number;
  gateBanner: string | null;
  muted: boolean;
  runId: number;
  hydrated: boolean;

  hydrateHighScore: () => void;
  startGame: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  togglePause: () => void;
  restartGame: () => void;
  returnToMenu: () => void;
  toggleMute: () => void;
  setGateBanner: (banner: string | null) => void;
  syncHudStats: (
    distance: number,
    speed: number,
    bonusPoints: number,
    collectiblesCount: number,
    isPursued?: boolean,
    pursuitTimer?: number
  ) => void;
  applyObstacleHit: () => void;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  gameState: 'MENU',
  score: 0,
  distance: 0,
  bonusPoints: 0,
  collectiblesCount: 0,
  highScore: 0,
  isNewRecord: false,
  speed: BASE_SPEED,
  lives: 2,
  maxLives: 2,
  isPursued: false,
  pursuitTimer: 0,
  gateBanner: null,
  muted: false,
  runId: 0,
  hydrated: false,

  hydrateHighScore: () => {
    const stored = readStoredHighScore();
    set({ highScore: stored, hydrated: true });
    syncBodyDataset(get().gameState);
  },

  startGame: () => {
    resetLiveTelemetry(true);
    const highScore = get().hydrated ? get().highScore : readStoredHighScore();
    syncBodyDataset('PLAYING');
    gameAudio.setMuted(get().muted);
    gameAudio.playStart();
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    set((state) => ({
      gameState: 'PLAYING',
      score: 0,
      distance: 0,
      bonusPoints: 0,
      collectiblesCount: 0,
      highScore,
      isNewRecord: false,
      speed: BASE_SPEED,
      lives: 2,
      isPursued: false,
      pursuitTimer: 0,
      gateBanner: null,
      runId: state.runId + 1,
    }));
  },

  pauseGame: () => {
    if (get().gameState !== 'PLAYING') return;
    syncBodyDataset('PAUSED');
    set({ gameState: 'PAUSED' });
  },

  resumeGame: () => {
    if (get().gameState !== 'PAUSED') return;
    syncBodyDataset('PLAYING');
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    set({ gameState: 'PLAYING' });
  },

  togglePause: () => {
    const current = get().gameState;
    if (current === 'PLAYING') get().pauseGame();
    else if (current === 'PAUSED') get().resumeGame();
  },

  restartGame: () => {
    get().startGame();
  },

  returnToMenu: () => {
    resetLiveTelemetry(false);
    syncBodyDataset('MENU');
    set((state) => ({
      gameState: 'MENU',
      score: 0,
      distance: 0,
      bonusPoints: 0,
      collectiblesCount: 0,
      isNewRecord: false,
      speed: BASE_SPEED,
      lives: 2,
      isPursued: false,
      pursuitTimer: 0,
      gateBanner: null,
      runId: state.runId + 1,
    }));
  },

  toggleMute: () => {
    const nextMuted = !get().muted;
    gameAudio.setMuted(nextMuted);
    set({ muted: nextMuted });
  },

  setGateBanner: (banner) => {
    set({ gateBanner: banner });
  },

  syncHudStats: (
    distance,
    speed,
    bonusPoints,
    collectiblesCount,
    isPursued = false,
    pursuitTimer = 0
  ) => {
    const nextDistance = Math.floor(distance);
    const nextSpeed = Math.round(speed * 10) / 10;
    const nextScore = computeScore(nextDistance, bonusPoints);
    const nextPursuitTimer = Math.max(0, Math.round(pursuitTimer * 10) / 10);
    const prev = get();

    if (
      prev.distance === nextDistance &&
      prev.score === nextScore &&
      Math.abs(prev.speed - nextSpeed) < 0.2 &&
      prev.collectiblesCount === collectiblesCount &&
      prev.isPursued === isPursued &&
      Math.abs(prev.pursuitTimer - nextPursuitTimer) < 0.1
    ) {
      return;
    }

    set({
      distance: nextDistance,
      score: nextScore,
      speed: nextSpeed,
      bonusPoints,
      collectiblesCount,
      isPursued,
      pursuitTimer: nextPursuitTimer,
      lives: isPursued ? 1 : 2,
    });
  },

  applyObstacleHit: () => {
    const state = get();
    if (state.gameState !== 'PLAYING') return;

    liveTelemetry.hitstopTimer = 0.055;
    liveTelemetry.cameraTrauma = Math.min(1, liveTelemetry.cameraTrauma + 0.85);
    liveTelemetry.hitFlashTimer = 0.28;

    // Second hit while already pursued -> Immediate Game Over
    if (state.isPursued || liveTelemetry.isPursued) {
      const finalDistance = Math.floor(liveTelemetry.distance);
      const finalBonus = liveTelemetry.bonusPoints;
      const finalScore = computeScore(finalDistance, finalBonus);
      const prevBest = state.highScore;
      const beatRecord = finalScore > prevBest && finalScore > 0;
      const nextBest = beatRecord ? finalScore : prevBest;

      if (beatRecord) {
        writeStoredHighScore(nextBest);
      }

      liveTelemetry.isPursued = false;
      liveTelemetry.pursuitTimer = 0;
      liveTelemetry.slowTimer = 0;

      gameAudio.playGameOver();
      syncBodyDataset('GAME_OVER');
      set({
        lives: 0,
        isPursued: false,
        pursuitTimer: 0,
        distance: finalDistance,
        bonusPoints: finalBonus,
        collectiblesCount: liveTelemetry.collectiblesCount,
        score: finalScore,
        highScore: nextBest,
        isNewRecord: beatRecord,
        gameState: 'GAME_OVER',
      });
      return;
    }

    // First stumble: 20% speed reduction for 1.5s + 10s Saboteur pursuit window
    liveTelemetry.invulnTimer = INVULN_DURATION;
    liveTelemetry.slowTimer = HIT_SLOW_DURATION;
    liveTelemetry.isPursued = true;
    liveTelemetry.pursuitTimer = PURSUIT_DURATION;
    liveTelemetry.introPursuitTimer = 0;

    gameAudio.playHit();
    set({
      lives: 1,
      isPursued: true,
      pursuitTimer: PURSUIT_DURATION,
    });
  },
}));
