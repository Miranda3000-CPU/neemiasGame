import { BASE_SPEED, INTRO_PURSUIT_DURATION, LaneIndex } from './rules';

export type SwipeDirection = 'left' | 'right' | 'up' | 'down';

export interface LiveTelemetry {
  playerX: number;
  playerY: number;
  targetLane: LaneIndex;
  isGrounded: boolean;
  isSliding: boolean;
  distance: number;
  speed: number;
  bonusPoints: number;
  collectiblesCount: number;
  invulnTimer: number;
  hitstopTimer: number;
  cameraTrauma: number;
  hitFlashTimer: number;
  collectFlashTimer: number;
  introPursuitTimer: number;
  isPursued: boolean;
  pursuitTimer: number;
  slowTimer: number;
  curveX: number;
  curveY: number;
  pendingActions: {
    laneDelta: number;
    jump: boolean;
    slide: boolean;
  };
  particleEvents: Array<{
    x: number;
    y: number;
    z: number;
    color: number;
    count: number;
    speed: number;
  }>;
}

export const liveTelemetry: LiveTelemetry = {
  playerX: 0,
  playerY: 0,
  targetLane: 1,
  isGrounded: true,
  isSliding: false,
  distance: 0,
  speed: BASE_SPEED,
  bonusPoints: 0,
  collectiblesCount: 0,
  invulnTimer: 0,
  hitstopTimer: 0,
  cameraTrauma: 0,
  hitFlashTimer: 0,
  collectFlashTimer: 0,
  introPursuitTimer: 0,
  isPursued: false,
  pursuitTimer: 0,
  slowTimer: 0,
  curveX: 0,
  curveY: 0,
  pendingActions: {
    laneDelta: 0,
    jump: false,
    slide: false,
  },
  particleEvents: [],
};

export function resetLiveTelemetry(introPursuit = false): void {
  liveTelemetry.playerX = 0;
  liveTelemetry.playerY = 0;
  liveTelemetry.targetLane = 1;
  liveTelemetry.isGrounded = true;
  liveTelemetry.isSliding = false;
  liveTelemetry.distance = 0;
  liveTelemetry.speed = BASE_SPEED;
  liveTelemetry.bonusPoints = 0;
  liveTelemetry.collectiblesCount = 0;
  liveTelemetry.invulnTimer = 0;
  liveTelemetry.hitstopTimer = 0;
  liveTelemetry.cameraTrauma = 0;
  liveTelemetry.hitFlashTimer = 0;
  liveTelemetry.collectFlashTimer = 0;
  liveTelemetry.introPursuitTimer = introPursuit ? INTRO_PURSUIT_DURATION : 0;
  liveTelemetry.isPursued = false;
  liveTelemetry.pursuitTimer = 0;
  liveTelemetry.slowTimer = 0;
  liveTelemetry.curveX = 0;
  liveTelemetry.curveY = 0;
  liveTelemetry.pendingActions.laneDelta = 0;
  liveTelemetry.pendingActions.jump = false;
  liveTelemetry.pendingActions.slide = false;
  liveTelemetry.particleEvents.length = 0;
}

export function queueSwipeAction(dir: SwipeDirection): void {
  if (dir === 'left') liveTelemetry.pendingActions.laneDelta -= 1;
  else if (dir === 'right') liveTelemetry.pendingActions.laneDelta += 1;
  else if (dir === 'up') liveTelemetry.pendingActions.jump = true;
  else if (dir === 'down') liveTelemetry.pendingActions.slide = true;
}

export function emitParticleBurst(
  x: number,
  y: number,
  z: number,
  color: number,
  count: number,
  speed = 4.5
): void {
  if (liveTelemetry.particleEvents.length < 16) {
    liveTelemetry.particleEvents.push({ x, y, z, color, count, speed });
  }
}
