export const LANES = [-2.5, 0, 2.5] as const;
export type LaneIndex = 0 | 1 | 2;

export type GameState = 'MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
export type ObstacleType = 'LOW_BARRIER' | 'HIGH_BEAM' | 'TALL_TOWER';
export type CollectibleType = 'SCROLL' | 'COIN';

export const BASE_SPEED = 14.5;
export const MAX_SPEED = 36;
export const SPEED_ACCEL_PER_METER = 0.022;

export const JUMP_VELOCITY = 13.8;
export const GRAVITY = 36;
export const FAST_FALL_GRAVITY = 68;
export const SLIDE_DURATION = 0.65;
export const JUMP_BUFFER_TIME = 0.12;
export const COYOTE_TIME = 0.1;
export const INVULN_DURATION = 1.4;
export const INITIAL_LIVES = 3;
export const PURSUIT_DURATION = 10;
export const INTRO_PURSUIT_DURATION = 4;
export const HIT_SLOW_DURATION = 1.5;
export const HIT_SLOW_MULTIPLIER = 0.8;
export const GATE_INTERVAL_METERS = 250;
export const JERUSALEM_GATES = [
  'Porta das Ovelhas',
  'Porta das Águas',
  'Porta do Vale',
  'Porta da Fonte',
  'Porta Oriental',
  'Porta da Torre',
] as const;

export const TRACK_SEGMENT_LENGTH = 24;
export const TRACK_SEGMENT_COUNT = 8;

export const SCROLL_BONUS = 50;
export const COIN_BONUS = 15;

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface PlayerPhysicsState {
  y: number;
  vy: number;
  isGrounded: boolean;
  isSliding: boolean;
  slideTimer: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
}

export interface ObstacleBlueprint {
  laneIndex: LaneIndex;
  laneX: number;
  z: number;
  type: ObstacleType;
  variant: number;
}

export interface CollectibleBlueprint {
  laneIndex: LaneIndex;
  laneX: number;
  y: number;
  z: number;
  type: CollectibleType;
}

export function createInitialPlayerPhysics(): PlayerPhysicsState {
  return {
    y: 0,
    vy: 0,
    isGrounded: true,
    isSliding: false,
    slideTimer: 0,
    coyoteTimer: COYOTE_TIME,
    jumpBufferTimer: 0,
  };
}

export function clampLaneIndex(index: number): LaneIndex {
  if (index <= 0) return 0;
  if (index >= 2) return 2;
  return 1;
}

export function computeSpeed(distance: number): number {
  const safeDist = Math.max(0, distance);
  return Math.min(MAX_SPEED, BASE_SPEED + safeDist * SPEED_ACCEL_PER_METER);
}

export function computeScore(distance: number, bonusPoints: number): number {
  return Math.floor(Math.max(0, distance)) + Math.floor(Math.max(0, bonusPoints));
}

export function computeTrackCurve(distance: number): { curveX: number; curveY: number } {
  const d = Math.max(0, distance) * 0.014;
  const rawX = Math.sin(d * 0.8) + 0.4 * Math.sin(d * 0.38);
  const deadzone = 0.22;
  const curveX =
    Math.abs(rawX) <= deadzone
      ? 0
      : (rawX - Math.sign(rawX) * deadzone) * 1.15;
  const curveY = Math.sin(d * 0.52) * 0.85;
  return { curveX, curveY };
}

export function getCurveOffset(
  z: number,
  curveX: number,
  curveY: number
): { x: number; y: number } {
  if (z >= 0) return { x: 0, y: 0 };
  const zDistance = -z;
  return {
    x: curveX * zDistance * zDistance * 0.0008,
    y: curveY * zDistance * zDistance * 0.0003,
  };
}

export function stepPlayerVertical(
  prev: PlayerPhysicsState,
  dt: number,
  jumpJustPressed: boolean,
  slideJustPressed: boolean
): {
  state: PlayerPhysicsState;
  jumped: boolean;
  landed: boolean;
  slid: boolean;
} {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  let y = prev.y;
  let vy = prev.vy;
  let isGrounded = prev.isGrounded;
  let isSliding = prev.isSliding;
  let slideTimer = prev.slideTimer;
  let coyoteTimer = isGrounded ? COYOTE_TIME : Math.max(0, prev.coyoteTimer - clampedDt);
  let jumpBufferTimer = jumpJustPressed
    ? JUMP_BUFFER_TIME
    : Math.max(0, prev.jumpBufferTimer - clampedDt);

  let jumped = false;
  let landed = false;
  let slid = false;

  // Slide / fast-fall trigger
  if (slideJustPressed) {
    if (isGrounded) {
      if (!isSliding) slid = true;
      isSliding = true;
      slideTimer = SLIDE_DURATION;
    } else {
      // Air dive -> quick slam down and queue slide on landing
      vy = Math.min(vy, -18);
      isSliding = true;
      slideTimer = SLIDE_DURATION * 0.85;
      slid = true;
    }
  }

  // Execute buffered jump if grounded or within coyote window
  if (jumpBufferTimer > 0 && (isGrounded || coyoteTimer > 0)) {
    vy = JUMP_VELOCITY;
    isGrounded = false;
    isSliding = false;
    slideTimer = 0;
    coyoteTimer = 0;
    jumpBufferTimer = 0;
    jumped = true;
  }

  // Update slide timer while grounded
  if (isSliding && isGrounded) {
    slideTimer -= clampedDt;
    if (slideTimer <= 0) {
      isSliding = false;
      slideTimer = 0;
    }
  }

  // Vertical integration
  if (!isGrounded) {
    const activeGravity = isSliding ? FAST_FALL_GRAVITY : GRAVITY;
    vy -= activeGravity * clampedDt;
    y += vy * clampedDt;

    if (y <= 0) {
      y = 0;
      vy = 0;
      isGrounded = true;
      coyoteTimer = COYOTE_TIME;
      landed = true;
    }
  }

  return {
    state: {
      y,
      vy,
      isGrounded,
      isSliding,
      slideTimer,
      coyoteTimer,
      jumpBufferTimer,
    },
    jumped,
    landed,
    slid,
  };
}

export function getPlayerAABB(
  x: number,
  y: number,
  isSliding: boolean
): AABB {
  const halfWidth = 0.36;
  const halfDepth = 0.34;
  const height = isSliding ? 0.78 : 1.82;

  return {
    minX: x - halfWidth,
    maxX: x + halfWidth,
    minY: y + 0.05,
    maxY: y + height,
    minZ: -halfDepth,
    maxZ: halfDepth,
  };
}

export function getObstacleAABB(obs: {
  laneX: number;
  z: number;
  type: ObstacleType;
}): AABB {
  switch (obs.type) {
    case 'LOW_BARRIER':
      // Limestone block pile or wooden mason's cart — jump over (top = 1.02m)
      return {
        minX: obs.laneX - 0.88,
        maxX: obs.laneX + 0.88,
        minY: 0,
        maxY: 1.02,
        minZ: obs.z - 0.52,
        maxZ: obs.z + 0.52,
      };
    case 'HIGH_BEAM':
      // Scaffolding lintel suspended overhead — slide under (bottom = 0.96m)
      return {
        minX: obs.laneX - 0.95,
        maxX: obs.laneX + 0.95,
        minY: 0.96,
        maxY: 2.85,
        minZ: obs.z - 0.48,
        maxZ: obs.z + 0.48,
      };
    case 'TALL_TOWER':
      // Impassable siege scaffold / tall stone stack — change lane
      return {
        minX: obs.laneX - 0.92,
        maxX: obs.laneX + 0.92,
        minY: 0,
        maxY: 3.3,
        minZ: obs.z - 0.72,
        maxZ: obs.z + 0.72,
      };
  }
}

export function getCollectibleAABB(item: {
  laneX: number;
  y: number;
  z: number;
}): AABB {
  return {
    minX: item.laneX - 0.65,
    maxX: item.laneX + 0.65,
    minY: item.y - 0.65,
    maxY: item.y + 0.65,
    minZ: item.z - 0.65,
    maxZ: item.z + 0.65,
  };
}

export function checkAABBOverlap(a: AABB, b: AABB): boolean {
  return (
    a.minX <= b.maxX &&
    a.maxX >= b.minX &&
    a.minY <= b.maxY &&
    a.maxY >= b.minY &&
    a.minZ <= b.maxZ &&
    a.maxZ >= b.minZ
  );
}

/**
 * Generates a procedural wave across the 3 lanes at zPos while guaranteeing
 * at least one open or cleanly traversable lane so every wave is 100% fair.
 */
export function generateSpawnWave(
  zPos: number,
  distance: number,
  rng: () => number = Math.random
): {
  obstacles: ObstacleBlueprint[];
  collectibles: CollectibleBlueprint[];
} {
  const obstacles: ObstacleBlueprint[] = [];
  const collectibles: CollectibleBlueprint[] = [];

  // Difficulty ramps smoothly with distance: early waves have 1 obstacle, later waves can have 2-3
  const difficulty = Math.min(1, Math.max(0, distance / 650));
  const maxBlockedLanes = difficulty < 0.18 ? 1 : difficulty < 0.55 ? 2 : 3;

  // Choose at least one guaranteed safe lane (completely open OR jump/slide passable)
  const guaranteedOpenLane = Math.floor(rng() * 3) as LaneIndex;

  // Decide how many obstacles in this wave (1 to maxBlockedLanes)
  const targetCount =
    maxBlockedLanes === 1
      ? 1
      : maxBlockedLanes === 2
        ? rng() < 0.45 + difficulty * 0.35
          ? 2
          : 1
        : rng() < 0.25 + difficulty * 0.35
          ? 3
          : rng() < 0.65
            ? 2
            : 1;

  const laneOrder: LaneIndex[] = [0, 1, 2];
  // Shuffle non-guaranteed lanes
  const otherLanes = laneOrder.filter((l) => l !== guaranteedOpenLane);
  if (rng() < 0.5) {
    otherLanes.reverse();
  }

  const pickType = (allowTower: boolean): ObstacleType => {
    const r = rng();
    if (!allowTower) {
      return r < 0.52 ? 'LOW_BARRIER' : 'HIGH_BEAM';
    }
    if (r < 0.34) return 'LOW_BARRIER';
    if (r < 0.66) return 'HIGH_BEAM';
    return 'TALL_TOWER';
  };

  const occupiedLanes = new Set<LaneIndex>();

  if (targetCount === 3) {
    // All 3 lanes get obstacles, so at least one (guaranteedOpenLane) MUST be jump/slide passable (never TALL_TOWER)
    for (const lane of laneOrder) {
      const isGuaranteed = lane === guaranteedOpenLane;
      const type = pickType(!isGuaranteed);
      obstacles.push({
        laneIndex: lane,
        laneX: LANES[lane],
        z: zPos,
        type,
        variant: Math.floor(rng() * 2),
      });
      occupiedLanes.add(lane);
    }
  } else {
    for (let i = 0; i < targetCount; i++) {
      const lane = otherLanes[i];
      if (lane === undefined) break;
      const type = pickType(true);
      obstacles.push({
        laneIndex: lane,
        laneX: LANES[lane],
        z: zPos,
        type,
        variant: Math.floor(rng() * 2),
      });
      occupiedLanes.add(lane);
    }
  }

  // Spawn collectibles either in the guaranteed open lane OR arched above a LOW_BARRIER
  const openLanes = laneOrder.filter((l) => !occupiedLanes.has(l));
  const lowBarrierObs = obstacles.find((o) => o.type === 'LOW_BARRIER');

  if (lowBarrierObs && rng() < 0.42) {
    // High arc coins/scroll rewarding a well-timed jump
    collectibles.push({
      laneIndex: lowBarrierObs.laneIndex,
      laneX: lowBarrierObs.laneX,
      y: 1.95,
      z: zPos,
      type: rng() < 0.4 ? 'SCROLL' : 'COIN',
    });
  } else if (openLanes.length > 0 && rng() < 0.85) {
    const chosenLane = openLanes[Math.floor(rng() * openLanes.length)];
    const trailCount = rng() < 0.45 ? 3 : 1;
    const isScrollLine = rng() < 0.3;

    for (let i = 0; i < trailCount; i++) {
      collectibles.push({
        laneIndex: chosenLane,
        laneX: LANES[chosenLane],
        y: 1.05,
        z: zPos - i * 2.4,
        type: isScrollLine && i === Math.floor(trailCount / 2) ? 'SCROLL' : 'COIN',
      });
    }
  }

  return { obstacles, collectibles };
}

export function isWavePassable(obstacles: ObstacleBlueprint[]): boolean {
  const byLane = new Map<LaneIndex, ObstacleBlueprint>();
  for (const obs of obstacles) {
    byLane.set(obs.laneIndex, obs);
  }
  for (const lane of [0, 1, 2] as LaneIndex[]) {
    const obs = byLane.get(lane);
    if (!obs) return true; // Completely open lane
    if (obs.type === 'LOW_BARRIER' || obs.type === 'HIGH_BEAM') return true; // Traversable via jump or slide
  }
  return false;
}
