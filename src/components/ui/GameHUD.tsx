'use client';

import React from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Home,
  ScrollText,
  Gauge,
} from 'lucide-react';
import { useGameStore } from '@/src/store/useGameStore';
import { PURSUIT_DURATION } from '@/src/game/rules';

function ShieldPip({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-7 w-7 drop-shadow-[0_2px_4px_rgba(10,6,2,0.85)]"
      aria-hidden="true"
    >
      {/* Outer dark silhouette */}
      <path
        d="M12 2L4 5.5v6.2c0 4.9 3.4 9.3 8 10.6 4.6-1.3 8-5.7 8-10.6V5.5L12 2z"
        fill={active ? '#1d130a' : 'rgba(20,14,9,0.55)'}
        stroke={active ? '#e8b95c' : '#6c5840'}
        strokeWidth="1.6"
      />
      {active ? (
        <>
          {/* Bronze/gold interior fill + highlight */}
          <path
            d="M12 3.8L5.6 6.6v5c0 4 2.7 7.6 6.4 8.8 3.7-1.2 6.4-4.8 6.4-8.8v-5L12 3.8z"
            fill="#b8762d"
          />
          <path
            d="M12 3.8L5.6 6.6v5c0 1.4.4 2.8 1 4L12 3.8z"
            fill="#e4b358"
            opacity="0.65"
          />
          <path
            d="M12 7.5v8M8.5 11.5h7"
            stroke="#fff3d1"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </>
      ) : (
        /* Cracked empty socket */
        <path
          d="M9 8.5l2.5 3-1.5 2.5 2.5 3"
          fill="none"
          stroke="#6c5840"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

function ScrollHudIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <rect
        x="5"
        y="4"
        width="14"
        height="16"
        rx="2.5"
        fill="#f5e1a8"
        stroke="#4a2e16"
        strokeWidth="1.5"
      />
      <rect x="3.5" y="4" width="17" height="3" rx="1.2" fill="#d49b35" stroke="#4a2e16" strokeWidth="1.2" />
      <rect x="3.5" y="17" width="17" height="3" rx="1.2" fill="#d49b35" stroke="#4a2e16" strokeWidth="1.2" />
      <rect x="6" y="10.5" width="12" height="2.6" fill="#a83324" />
    </svg>
  );
}

function JerusalemTitleEmblem() {
  return (
    <svg
      viewBox="0 0 560 155"
      className="mx-auto w-full max-w-[520px] drop-shadow-[0_6px_18px_rgba(16,10,4,0.85)]"
      role="img"
      aria-label="Neemias: Corrida pelos Muros"
    >
      {/* Battlement Wall Crest Silhouette */}
      <path
        d="M195 34h18v-12h18v12h18v-12h18v12h26v-12h18v12h18v-12h18v12h18v16H195V34z"
        fill="#2b1d11"
        stroke="#d69f42"
        strokeWidth="2"
      />
      {/* Central Bronze Arch Sun */}
      <circle cx="280" cy="36" r="10" fill="#e9b85b" stroke="#2b1d11" strokeWidth="2" />
      {/* Carved Stone Title Plaque */}
      <path
        d="M36 52h488l-14 54H50L36 52z"
        fill="rgba(26, 17, 10, 0.9)"
        stroke="#d69f42"
        strokeWidth="2.5"
      />
      <path
        d="M46 58h468l-11 42H57L46 58z"
        fill="none"
        stroke="#8d6229"
        strokeWidth="1"
      />
      <text
        x="280"
        y="92"
        textAnchor="middle"
        fill="#f7e7c4"
        fontFamily="var(--font-display), Georgia, serif"
        fontWeight="800"
        fontSize="44"
        letterSpacing="6"
      >
        NEEMIAS
      </text>
      {/* Subtitle Banner */}
      <rect
        x="118"
        y="112"
        width="324"
        height="30"
        rx="2"
        fill="#8f3622"
        stroke="#e0ae54"
        strokeWidth="1.6"
      />
      <text
        x="280"
        y="132"
        textAnchor="middle"
        fill="#fdf0d5"
        fontFamily="var(--font-display), Georgia, serif"
        fontWeight="700"
        fontSize="15"
        letterSpacing="3.5"
      >
        CORRIDA PELOS MUROS
      </text>
    </svg>
  );
}

export function GameHUD() {
  const gameState = useGameStore((s) => s.gameState);
  const score = useGameStore((s) => s.score);
  const distance = useGameStore((s) => s.distance);
  const collectiblesCount = useGameStore((s) => s.collectiblesCount);
  const highScore = useGameStore((s) => s.highScore);
  const isNewRecord = useGameStore((s) => s.isNewRecord);
  const speed = useGameStore((s) => s.speed);
  const lives = useGameStore((s) => s.lives);
  const maxLives = useGameStore((s) => s.maxLives);
  const isPursued = useGameStore((s) => s.isPursued);
  const pursuitTimer = useGameStore((s) => s.pursuitTimer);
  const gateBanner = useGameStore((s) => s.gateBanner);
  const muted = useGameStore((s) => s.muted);

  const startGame = useGameStore((s) => s.startGame);
  const pauseGame = useGameStore((s) => s.pauseGame);
  const resumeGame = useGameStore((s) => s.resumeGame);
  const restartGame = useGameStore((s) => s.restartGame);
  const returnToMenu = useGameStore((s) => s.returnToMenu);
  const toggleMute = useGameStore((s) => s.toggleMute);

  const speedKmh = Math.round(speed * 2.2);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* MENU / TITLE SCREEN */}
      {gameState === 'MENU' && (
        <div className="flex h-full flex-col justify-between">
          {/* Top-right mute utility */}
          <div className="flex items-start justify-end p-4 sm:p-5">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Ativar som' : 'Silenciar som'}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleMute();
              }}
              className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-md border border-[#d69f42]/60 bg-[#1c130b]/85 text-[#f6e6c4] shadow-lg transition-colors hover:bg-[#2d1f12]"
            >
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
          </div>

          {/* Title Lockup anchored in upper sky negative space (leaving center/lower road clear for Neemias) */}
          <div className="mx-auto -mt-8 flex w-full max-w-xl flex-1 flex-col items-center justify-start px-4 pt-1 text-center sm:-mt-10">
            <JerusalemTitleEmblem />

            {/* High Score Plaque */}
            <div className="mt-2.5 inline-flex items-center gap-2 rounded-md border border-[#d69f42]/60 bg-[#1b120a]/88 px-3.5 py-1 text-xs font-semibold tracking-wider text-[#f3d48c] shadow-md sm:text-sm">
              <Trophy className="h-3.5 w-3.5 text-[#f0be59]" />
              <span className="uppercase text-[#c9ae80]">Recorde Máximo:</span>
              <span className="tabular-nums font-display text-sm font-bold text-[#fff1cf] sm:text-base">
                {highScore}
              </span>
            </div>

            {/* Primary Start CTA */}
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                startGame();
              }}
              className="pointer-events-auto mt-3.5 inline-flex items-center gap-2.5 rounded-md border-2 border-[#f2c46d] bg-[#9b3a24] px-7 py-3 font-display text-base font-bold tracking-widest text-[#fff5df] uppercase shadow-[0_8px_24px_rgba(14,8,3,0.8)] transition-transform hover:scale-[1.03] hover:bg-[#b0442b] active:scale-[0.98] sm:text-lg"
            >
              <Play className="h-5 w-5 fill-current" />
              Iniciar Corrida
            </button>
          </div>

          {/* Single flat inline control-hint line at bottom safe margin */}
          <div className="flex justify-center px-4 pb-4">
            <p className="rounded-md bg-[#181009]/82 px-4 py-1.5 text-center text-xs font-medium tracking-wider text-[#f7ebd2] shadow-md sm:text-sm">
              A/D ou Setas Mover · W/Espaço Pular · S Deslizar · P Pausar
            </p>
          </div>
        </div>
      )}

      {/* PLAYING HUD (>= 85% center viewport completely unobstructed) */}
      {gameState === 'PLAYING' && (
        <>
          <div className="flex items-start justify-between gap-3 p-4 sm:p-5">
            {/* Top-Left Cluster: Vitality Shields + Speed + Scrolls */}
            <div className="flex flex-col gap-2">
              <div
                className="flex items-center gap-1.5 rounded-md border border-[#c89648]/60 bg-[#1b120a]/82 px-3 py-1.5 shadow-md"
                aria-label={`Vidas: ${lives} de ${maxLives}`}
              >
                {Array.from({ length: maxLives }, (_, i) => (
                  <ShieldPip key={i} active={i < lives} />
                ))}
              </div>

              <div className="flex items-center gap-3 rounded-md border border-[#c89648]/45 bg-[#1b120a]/78 px-3 py-1.5 text-xs font-semibold text-[#f3dfb8] shadow-md">
                <span className="inline-flex items-center gap-1.5" title="Velocidade">
                  <Gauge className="h-4 w-4 text-[#e6b355]" />
                  <span className="tabular-nums font-bold text-[#fff1cf]">{speedKmh}</span>
                  <span className="text-[10px] uppercase tracking-wider text-[#bfa377]">km/h</span>
                </span>
                <span className="h-3.5 w-px bg-[#c89648]/40" />
                <span className="inline-flex items-center gap-1.5" title="Pergaminhos e Moedas">
                  <ScrollHudIcon />
                  <span className="tabular-nums font-bold text-[#ffd978]">
                    {collectiblesCount}
                  </span>
                </span>
              </div>

              {/* Pulsing Red Pursuit Alert + 10s Countdown Bar */}
              {isPursued && (
                <div
                  role="status"
                  aria-live="polite"
                  data-testid="pursuit-alert"
                  className="animate-pulse rounded-md border border-red-500/80 bg-[#3a0c0e]/90 px-3 py-1.5 shadow-[0_0_16px_rgba(220,38,38,0.45)]"
                >
                  <div className="flex items-center justify-between gap-3 text-[11px] font-bold tracking-wider text-red-200 uppercase">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-red-400" />
                      Sabotador na cola!
                    </span>
                    <span className="tabular-nums text-red-100">
                      {pursuitTimer.toFixed(1)}s
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-red-950/90">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-red-500 to-amber-400 transition-[width] duration-100"
                      style={{
                        width: `${Math.min(100, Math.max(0, (pursuitTimer / PURSUIT_DURATION) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Center Milestone Gate Banner */}
            {gateBanner && (
              <div className="hidden rounded-md border border-[#d69f42]/75 bg-[#1b120a]/88 px-4 py-1.5 text-center shadow-lg sm:block">
                <div className="text-[10px] font-bold tracking-[0.22em] text-[#e8b95c] uppercase">
                  Marco de Jerusalém
                </div>
                <div className="font-display text-sm font-bold tracking-wider text-[#fff2d2]">
                  {gateBanner}
                </div>
              </div>
            )}

            {/* Top-Right Cluster: Score + Distance + Mute/Pause */}
            <div className="flex items-start gap-2.5">
              <div className="rounded-md border border-[#c89648]/60 bg-[#1b120a]/84 px-4 py-2 text-right shadow-md">
                <div className="text-[10px] font-bold tracking-[0.2em] text-[#d5b47c] uppercase">
                  Pontuação
                </div>
                <div
                  data-testid="hud-score"
                  className="tabular-nums font-display text-2xl leading-none font-extrabold text-[#fff2d2] sm:text-3xl"
                >
                  {score}
                </div>
                <div className="mt-1 flex items-center justify-end gap-2 text-xs font-semibold text-[#d9c195]">
                  <span className="tabular-nums">{distance}m</span>
                  <span className="text-[#8a6d43]">|</span>
                  <span className="tabular-nums text-[#f0c164]">Rec {Math.max(highScore, score)}</span>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Pausar jogo"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    pauseGame();
                  }}
                  className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-md border border-[#c89648]/60 bg-[#1b120a]/85 text-[#f6e6c4] shadow-md transition-colors hover:bg-[#2e1f12]"
                >
                  <Pause className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={muted ? 'Ativar som' : 'Silenciar som'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    toggleMute();
                  }}
                  className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-md border border-[#c89648]/60 bg-[#1b120a]/85 text-[#f6e6c4] shadow-md transition-colors hover:bg-[#2e1f12]"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <div />
        </>
      )}

      {/* PAUSED MODAL */}
      {gameState === 'PAUSED' && (
        <div className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-[#120b05]/65 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pause-title"
            className="w-full max-w-sm rounded-lg border-2 border-[#d69f42] bg-[#1e140b]/95 p-6 text-center shadow-[0_20px_50px_rgba(0,0,0,0.8)]"
          >
            <h2
              id="pause-title"
              className="font-display text-2xl font-bold tracking-widest text-[#f7e7c4] uppercase"
            >
              Jogo Pausado
            </h2>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-md border border-[#c89648]/35 bg-[#140d07] p-3">
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-[#bfa377] uppercase">
                  Pontuação
                </div>
                <div className="tabular-nums font-display text-xl font-bold text-[#fff1cf]">
                  {score}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-[#bfa377] uppercase">
                  Distância
                </div>
                <div className="tabular-nums font-display text-xl font-bold text-[#f0be59]">
                  {distance}m
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  resumeGame();
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#f2c46d] bg-[#9b3a24] px-5 py-3 font-display text-sm font-bold tracking-widest text-[#fff5df] uppercase transition-colors hover:bg-[#b0442b]"
              >
                <Play className="h-4 w-4 fill-current" />
                Retomar
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  restartGame();
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#c89648]/60 bg-[#2c1e12] px-5 py-2.5 text-sm font-semibold tracking-wider text-[#f3dfb8] uppercase transition-colors hover:bg-[#3b2919]"
              >
                <RotateCcw className="h-4 w-4" />
                Reiniciar
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  returnToMenu();
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#7c613c]/50 bg-transparent px-5 py-2.5 text-sm font-semibold tracking-wider text-[#cbb389] uppercase transition-colors hover:bg-[#2a1d11]"
              >
                <Home className="h-4 w-4" />
                Menu Principal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {gameState === 'GAME_OVER' && (
        <div className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-[#120b05]/70 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="gameover-title"
            className="w-full max-w-md rounded-lg border-2 border-[#d69f42] bg-[#1e140b]/96 p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
          >
            {isNewRecord && (
              <div className="mb-3 inline-flex items-center gap-2 rounded-md border border-[#f5c864] bg-[#7e4e13] px-3.5 py-1 text-xs font-bold tracking-widest text-[#fff2c6] uppercase">
                <Trophy className="h-4 w-4 text-[#ffd966]" />
                Novo Recorde Alcançado!
              </div>
            )}

            <h2
              id="gameover-title"
              className="font-display text-3xl font-extrabold tracking-widest text-[#f7e7c4] uppercase"
            >
              Fim da Corrida
            </h2>

            <div className="mt-5 grid grid-cols-3 gap-2.5 rounded-md border border-[#c89648]/40 bg-[#140d07] p-3.5">
              <div>
                <div className="text-[10px] font-semibold tracking-wider text-[#bfa377] uppercase">
                  Pontuação
                </div>
                <div
                  data-testid="gameover-score"
                  className="tabular-nums mt-0.5 font-display text-xl font-bold text-[#fff1cf]"
                >
                  {score}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold tracking-wider text-[#bfa377] uppercase">
                  Distância
                </div>
                <div className="tabular-nums mt-0.5 font-display text-xl font-bold text-[#e6c58b]">
                  {distance}m
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold tracking-wider text-[#bfa377] uppercase">
                  Recorde
                </div>
                <div className="tabular-nums mt-0.5 font-display text-xl font-bold text-[#f2be57]">
                  {highScore}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-center gap-2 text-xs font-semibold text-[#d7be92]">
              <ScrollText className="h-4 w-4 text-[#e5b34f]" />
              <span className="tabular-nums">
                {collectiblesCount} tesouros coletados pelos muros
              </span>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  restartGame();
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-md border-2 border-[#f2c46d] bg-[#9b3a24] px-5 py-3 font-display text-sm font-bold tracking-widest text-[#fff5df] uppercase transition-colors hover:bg-[#b0442b]"
              >
                <RotateCcw className="h-4 w-4" />
                Jogar Novamente
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  returnToMenu();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[#c89648]/60 bg-[#2c1e12] px-4 py-3 text-sm font-semibold tracking-wider text-[#f3dfb8] uppercase transition-colors hover:bg-[#3b2919]"
              >
                <Home className="h-4 w-4" />
                Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
