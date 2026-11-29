import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_SPEED,
  MAX_SPEED,
  LANES,
  clampLaneIndex,
  computeSpeed,
  computeScore,
  computeTrackCurve,
  createInitialPlayerPhysics,
  stepPlayerVertical,
  getCurveOffset,
  getPlayerAABB,
  getObstacleAABB,
  checkAABBOverlap,
  generateSpawnWave,
  isWavePassable,
} from './rules';

function makeSeededRng(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

test('clampLaneIndex keeps index within 0..2', () => {
  assert.equal(clampLaneIndex(-2), 0);
  assert.equal(clampLaneIndex(0), 0);
  assert.equal(clampLaneIndex(1), 1);
  assert.equal(clampLaneIndex(2), 2);
  assert.equal(clampLaneIndex(5), 2);
  assert.equal(LANES[0], -2.5);
  assert.equal(LANES[1], 0);
  assert.equal(LANES[2], 2.5);
});

test('computeSpeed increases gradually with distance and caps at MAX_SPEED', () => {
  const startSpeed = computeSpeed(0);
  const midSpeed = computeSpeed(300);
  const lateSpeed = computeSpeed(5000);
  assert.equal(startSpeed, BASE_SPEED);
  assert.ok(midSpeed > startSpeed);
  assert.equal(lateSpeed, MAX_SPEED);
});

test('computeScore combines integer meters and bonus points', () => {
  assert.equal(computeScore(42.9, 50), 92);
  assert.equal(computeScore(-5, -10), 0);
});

test('jump physics reaches peak above LOW_BARRIER and lands back at y = 0', () => {
  let state = createInitialPlayerPhysics();
  let step = stepPlayerVertical(state, 0.016, true, false);
  assert.equal(step.jumped, true);
  assert.equal(step.state.isGrounded, false);

  let maxY = 0;
  state = step.state;
  for (let i = 0; i < 120; i++) {
    step = stepPlayerVertical(state, 0.016, false, false);
    state = step.state;
    if (state.y > maxY) maxY = state.y;
    if (step.landed) break;
  }

  assert.ok(maxY > 1.8, `Expected jump peak > 1.8m, got ${maxY}`);
  assert.equal(state.y, 0);
  assert.equal(state.isGrounded, true);
});

test('slide reduces player AABB height to clear HIGH_BEAM without collision', () => {
  const standingBox = getPlayerAABB(0, 0, false);
  const slidingBox = getPlayerAABB(0, 0, true);
  const beamBox = getObstacleAABB({ laneX: 0, z: 0, type: 'HIGH_BEAM' });

  assert.ok(standingBox.maxY > beamBox.minY, 'Standing player hits HIGH_BEAM');
  assert.ok(slidingBox.maxY < beamBox.minY, 'Sliding player clears HIGH_BEAM');
  assert.equal(checkAABBOverlap(standingBox, beamBox), true);
  assert.equal(checkAABBOverlap(slidingBox, beamBox), false);
});

test('jumping clears LOW_BARRIER AABB cleanly', () => {
  const lowBox = getObstacleAABB({ laneX: -2.5, z: 0, type: 'LOW_BARRIER' });
  const standingBox = getPlayerAABB(-2.5, 0, false);
  const jumpingBox = getPlayerAABB(-2.5, 1.35, false);

  assert.equal(checkAABBOverlap(standingBox, lowBox), true);
  assert.equal(checkAABBOverlap(jumpingBox, lowBox), false);
});

test('TALL_TOWER cannot be cleared by jumping or sliding in the same lane', () => {
  const towerBox = getObstacleAABB({ laneX: 2.5, z: 0, type: 'TALL_TOWER' });
  const jumpingBox = getPlayerAABB(2.5, 2.2, false);
  const slidingBox = getPlayerAABB(2.5, 0, true);
  const sideLaneBox = getPlayerAABB(0, 0, false);

  assert.equal(checkAABBOverlap(jumpingBox, towerBox), true);
  assert.equal(checkAABBOverlap(slidingBox, towerBox), true);
  assert.equal(checkAABBOverlap(sideLaneBox, towerBox), false);
});

test('generateSpawnWave guarantees at least one passable path across 500 waves', () => {
  const rng = makeSeededRng(1337);
  for (let i = 0; i < 500; i++) {
    const distance = i * 5;
    const wave = generateSpawnWave(-80, distance, rng);
    assert.ok(wave.obstacles.length >= 1, 'Each wave spawns at least 1 obstacle');
    assert.equal(
      isWavePassable(wave.obstacles),
      true,
      `Wave ${i} at distance ${distance} must have at least one passable lane`
    );
  }
});

test('getCurveOffset returns 0 at z >= 0 and quadratic horizon bend for z < 0', () => {
  assert.deepEqual(getCurveOffset(0, 1.5, -0.8), { x: 0, y: 0 });
  assert.deepEqual(getCurveOffset(2.5, 1.5, -0.8), { x: 0, y: 0 });

  const ahead = getCurveOffset(-50, 1, 1);
  assert.ok(Math.abs(ahead.x - 50 * 50 * 0.0008) < 1e-9);
  assert.ok(Math.abs(ahead.y - 50 * 50 * 0.0003) < 1e-9);
});

test('computeTrackCurve starts straight at 0 and oscillates smoothly', () => {
  const start = computeTrackCurve(0);
  assert.equal(start.curveX, 0);
  assert.equal(start.curveY, 0);

  let minX = Infinity;
  let maxX = -Infinity;
  for (let d = 0; d <= 600; d += 10) {
    const { curveX } = computeTrackCurve(d);
    if (curveX < minX) minX = curveX;
    if (curveX > maxX) maxX = curveX;
  }
  assert.ok(minX < -0.5 && maxX > 0.5, 'Curve should alternate left and right');
});
