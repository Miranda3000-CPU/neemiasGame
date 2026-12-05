'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGameStore } from '@/src/store/useGameStore';
import {
  HIT_SLOW_MULTIPLIER,
  LANES,
  LaneIndex,
  clampLaneIndex,
  computeSpeed,
  computeTrackCurve,
  createInitialPlayerPhysics,
  stepPlayerVertical,
} from '@/src/game/rules';
import { emitParticleBurst, liveTelemetry } from '@/src/game/liveState';
import { getProceduralTextures } from '@/src/game/textures';
import { gameAudio } from '@/src/game/audio';
import { NeemiasGLB, type NeemiasMotion } from '@/src/components/game/NeemiasGLB';

const NEEMIAS_MODEL_URL = '/models/neemias.glb';

export function NeemiasRunner() {
  const gameState = useGameStore((s) => s.gameState);
  const runId = useGameStore((s) => s.runId);
  const syncHudStats = useGameStore((s) => s.syncHudStats);
  const [modelAvailable, setModelAvailable] = useState(false);
  const motionRef = useRef<NeemiasMotion>('Idle');
  const landTimerRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(NEEMIAS_MODEL_URL, { method: 'HEAD', cache: 'no-store', signal: controller.signal })
      .then((response) => setModelAvailable(response.ok))
      .catch(() => setModelAvailable(false));
    return () => controller.abort();
  }, []);

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftForearmRef = useRef<THREE.Group>(null);
  const rightForearmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftShinRef = useRef<THREE.Group>(null);
  const rightShinRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const shadowMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const physicsRef = useRef(createInitialPlayerPhysics());
  const laneRef = useRef<LaneIndex>(1);
  const posXRef = useRef(0);
  const stridePhaseRef = useRef(0);
  const hudSyncTimerRef = useRef(0);
  const squashRef = useRef({ x: 1, y: 1, z: 1 });
  const inputQueueRef = useRef({
    laneDelta: 0,
    jump: false,
    slide: false,
  });

  const textures = useMemo(() => getProceduralTextures(4), []);

  // Materials crafted with distinct roughness & metalness variation (>= 0.25 contrast)
  const materials = useMemo(() => {
    return {
      skin: new THREE.MeshStandardMaterial({
        color: '#b87b56',
        roughness: 0.75,
        metalness: 0.02,
      }),
      beard: new THREE.MeshStandardMaterial({
        color: '#2a1b12',
        roughness: 0.92,
        metalness: 0.0,
      }),
      tunic: new THREE.MeshStandardMaterial({
        color: '#d4c2a3',
        roughness: 0.88,
        metalness: 0.0,
      }),
      embroidery: new THREE.MeshStandardMaterial({
        color: '#8c382a',
        roughness: 0.82,
        metalness: 0.02,
      }),
      leather: new THREE.MeshStandardMaterial({
        color: '#4a2c18',
        roughness: 0.5,
        metalness: 0.08,
      }),
      bronze: new THREE.MeshStandardMaterial({
        color: '#b08d57',
        roughness: 0.26,
        metalness: 0.85,
      }),
      turban: new THREE.MeshStandardMaterial({
        color: '#cbb692',
        roughness: 0.84,
        metalness: 0.0,
      }),
      woodTool: new THREE.MeshStandardMaterial({
        color: '#6e4526',
        roughness: 0.74,
        metalness: 0.0,
      }),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  // Reset character position & physics on new run
  useEffect(() => {
    physicsRef.current = createInitialPlayerPhysics();
    laneRef.current = 1;
    posXRef.current = 0;
    stridePhaseRef.current = 0;
    landTimerRef.current = 0;
    hudSyncTimerRef.current = 0;
    squashRef.current = { x: 1, y: 1, z: 1 };
    inputQueueRef.current = { laneDelta: 0, jump: false, slide: false };
    if (rootRef.current) {
      rootRef.current.position.set(0, 0, 0);
      rootRef.current.visible = true;
    }
  }, [runId]);

  // Keyboard controls & window blur hygiene
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const currentState = useGameStore.getState().gameState;

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (currentState === 'PLAYING' || currentState === 'PAUSED') {
          e.preventDefault();
          useGameStore.getState().togglePause();
        }
        return;
      }

      if (e.code === 'KeyM') {
        e.preventDefault();
        useGameStore.getState().toggleMute();
        return;
      }

      if (currentState === 'MENU' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        useGameStore.getState().startGame();
        return;
      }

      if (currentState === 'GAME_OVER' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        useGameStore.getState().restartGame();
        return;
      }

      if (currentState !== 'PLAYING' || e.repeat) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        inputQueueRef.current.laneDelta -= 1;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        inputQueueRef.current.laneDelta += 1;
      } else if (
        e.code === 'ArrowUp' ||
        e.code === 'KeyW' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
        inputQueueRef.current.jump = true;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        inputQueueRef.current.slide = true;
      }
    };

    const clearInputs = () => {
      inputQueueRef.current.laneDelta = 0;
      inputQueueRef.current.jump = false;
      inputQueueRef.current.slide = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', clearInputs);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', clearInputs);
    };
  }, []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = state.clock.elapsedTime;
    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;

    // Idle animation on MENU
    if (gameState === 'MENU') {
      motionRef.current = 'Idle';
      root.visible = true;
      root.position.set(0, 0, 0);
      body.position.set(0, Math.sin(t * 2.4) * 0.03, 0);
      body.rotation.set(0, Math.PI, 0);
      body.scale.set(1, 1, 1);

      if (torsoRef.current) torsoRef.current.rotation.set(0.04, 0, 0);
      if (headRef.current) headRef.current.rotation.set(-0.04, Math.sin(t * 0.9) * 0.14, 0);
      if (leftArmRef.current) leftArmRef.current.rotation.set(0.12 + Math.sin(t * 2.4) * 0.06, 0, 0.12);
      if (rightArmRef.current) rightArmRef.current.rotation.set(-0.12 - Math.sin(t * 2.4) * 0.06, 0, -0.12);
      if (leftForearmRef.current) leftForearmRef.current.rotation.set(-0.35, 0, 0);
      if (rightForearmRef.current) rightForearmRef.current.rotation.set(-0.45, 0, 0);
      if (leftLegRef.current) leftLegRef.current.rotation.set(0.06, 0, 0);
      if (rightLegRef.current) rightLegRef.current.rotation.set(-0.06, 0, 0);
      if (leftShinRef.current) leftShinRef.current.rotation.set(0.08, 0, 0);
      if (rightShinRef.current) rightShinRef.current.rotation.set(0.08, 0, 0);
      if (shadowRef.current) {
        shadowRef.current.scale.set(1, 1, 1);
      }
      return;
    }

    if (gameState !== 'PLAYING') {
      return;
    }

    // Hitstop freeze timer (camera shake / flashes tick in GameCanvas, physics pauses briefly)
    if (liveTelemetry.hitstopTimer > 0) {
      liveTelemetry.hitstopTimer = Math.max(0, liveTelemetry.hitstopTimer - dt);
      return;
    }

    // Invulnerability timer & blink feedback
    if (liveTelemetry.invulnTimer > 0) {
      liveTelemetry.invulnTimer = Math.max(0, liveTelemetry.invulnTimer - dt);
      root.visible = Math.floor(liveTelemetry.invulnTimer * 16) % 2 === 0;
    } else {
      root.visible = true;
    }

    // Consume queued keyboard + mobile swipe inputs
    const totalLaneDelta =
      inputQueueRef.current.laneDelta + liveTelemetry.pendingActions.laneDelta;
    const jumpPressed =
      inputQueueRef.current.jump || liveTelemetry.pendingActions.jump;
    const slidePressed =
      inputQueueRef.current.slide || liveTelemetry.pendingActions.slide;

    inputQueueRef.current.laneDelta = 0;
    inputQueueRef.current.jump = false;
    inputQueueRef.current.slide = false;
    liveTelemetry.pendingActions.laneDelta = 0;
    liveTelemetry.pendingActions.jump = false;
    liveTelemetry.pendingActions.slide = false;

    if (totalLaneDelta !== 0) {
      const nextLane = clampLaneIndex(laneRef.current + Math.sign(totalLaneDelta));
      if (nextLane !== laneRef.current) {
        laneRef.current = nextLane;
        liveTelemetry.targetLane = nextLane;
        gameAudio.playLaneSwitch();
        emitParticleBurst(posXRef.current, 0.15, 0, 0xd8b47c, 4, 2.5);
      }
    }

    // Advance forward speed & distance (with temporary 20% slow on stumble)
    if (liveTelemetry.introPursuitTimer > 0) {
      liveTelemetry.introPursuitTimer = Math.max(0, liveTelemetry.introPursuitTimer - dt);
    }
    if (liveTelemetry.slowTimer > 0) {
      liveTelemetry.slowTimer = Math.max(0, liveTelemetry.slowTimer - dt);
    }
    if (liveTelemetry.isPursued) {
      liveTelemetry.pursuitTimer = Math.max(0, liveTelemetry.pursuitTimer - dt);
      if (liveTelemetry.pursuitTimer <= 0) {
        liveTelemetry.isPursued = false;
        liveTelemetry.pursuitTimer = 0;
      }
    }

    const baseSpeed = computeSpeed(liveTelemetry.distance);
    const speed =
      liveTelemetry.slowTimer > 0 ? baseSpeed * HIT_SLOW_MULTIPLIER : baseSpeed;
    liveTelemetry.speed = speed;
    liveTelemetry.distance += speed * dt;

    // Update smooth Mediterranean horizon curve
    const { curveX, curveY } = computeTrackCurve(liveTelemetry.distance);
    liveTelemetry.curveX = curveX;
    liveTelemetry.curveY = curveY;

    // Smooth lateral lane interpolation (exponential damp + lerp)
    const targetX = LANES[laneRef.current];
    const prevX = posXRef.current;
    posXRef.current = THREE.MathUtils.lerp(
      posXRef.current,
      targetX,
      1 - Math.exp(-15 * dt)
    );
    const lateralVelocity = (posXRef.current - prevX) / Math.max(dt, 0.001);

    // Step vertical physics (jump, coyote time, buffer, fast-fall, slide)
    const step = stepPlayerVertical(
      physicsRef.current,
      dt,
      jumpPressed,
      slidePressed
    );
    physicsRef.current = step.state;

    if (step.jumped) {
      squashRef.current = { x: 0.84, y: 1.2, z: 0.84 };
      gameAudio.playJump();
      emitParticleBurst(posXRef.current, 0.1, 0, 0xe3c38d, 6, 3.2);
    }
    if (step.landed) {
      landTimerRef.current = 0.24;
      squashRef.current = { x: 1.2, y: 0.78, z: 1.2 };
      emitParticleBurst(posXRef.current, 0.08, 0, 0xd7b47e, 7, 3.6);
    }
    if (step.slid) {
      squashRef.current = { x: 1.15, y: 0.8, z: 1.15 };
      gameAudio.playSlide();
      emitParticleBurst(posXRef.current, 0.12, 0.2, 0xd1ad75, 5, 3.0);
    }

    // Update live telemetry for collision & camera
    liveTelemetry.playerX = posXRef.current;
    liveTelemetry.playerY = step.state.y;
    liveTelemetry.isGrounded = step.state.isGrounded;
    liveTelemetry.isSliding = step.state.isSliding;

    landTimerRef.current = Math.max(0, landTimerRef.current - dt);

    // Damp squash-and-stretch back to (1,1,1)
    squashRef.current.x = THREE.MathUtils.damp(squashRef.current.x, 1, 14, dt);
    squashRef.current.y = THREE.MathUtils.damp(squashRef.current.y, 1, 14, dt);
    squashRef.current.z = THREE.MathUtils.damp(squashRef.current.z, 1, 14, dt);

    // Apply position & contact shadow scaling
    root.position.set(posXRef.current, step.state.y, 0);
    if (shadowRef.current) {
      shadowRef.current.position.set(0, -step.state.y + 0.02, 0);
      const heightFactor = Math.max(0.35, 1 - step.state.y * 0.28);
      shadowRef.current.scale.set(heightFactor, heightFactor, 1);
      if (shadowMatRef.current) {
        shadowMatRef.current.opacity = 0.55 * heightFactor;
      }
    }

    // Distance-synced running stride
    stridePhaseRef.current += speed * dt * 0.64;
    const p = stridePhaseRef.current;
    const bankAngle = THREE.MathUtils.clamp(-lateralVelocity * 0.032, -0.32, 0.32);

    body.scale.set(squashRef.current.x, squashRef.current.y, squashRef.current.z);

    if (step.state.isSliding && step.state.isGrounded) {
      motionRef.current = 'Slide';
      // Slide / low roll under HIGH_BEAM
      body.position.y = THREE.MathUtils.damp(body.position.y, -0.46, 18, dt);
      body.rotation.x = THREE.MathUtils.damp(body.rotation.x, -0.95, 18, dt);
      body.rotation.y = Math.PI;
      body.rotation.z = THREE.MathUtils.damp(body.rotation.z, bankAngle * 0.5, 14, dt);

      if (torsoRef.current) torsoRef.current.rotation.x = 0.25;
      if (headRef.current) headRef.current.rotation.set(0.65, 0, 0);
      if (leftArmRef.current) leftArmRef.current.rotation.set(-0.6, 0, 0.35);
      if (rightArmRef.current) rightArmRef.current.rotation.set(-0.6, 0, -0.35);
      if (leftLegRef.current) leftLegRef.current.rotation.set(0.45, 0, 0);
      if (rightLegRef.current) rightLegRef.current.rotation.set(-0.2, 0, 0);
      if (leftShinRef.current) leftShinRef.current.rotation.set(0.95, 0, 0);
      if (rightShinRef.current) rightShinRef.current.rotation.set(0.35, 0, 0);
    } else if (!step.state.isGrounded) {
      motionRef.current = step.state.vy > 0 ? 'Jump' : 'Fall';
      // Airborne jump pose
      body.position.y = THREE.MathUtils.damp(body.position.y, 0, 16, dt);
      const airPitch = THREE.MathUtils.clamp(-step.state.vy * 0.022, -0.25, 0.28);
      body.rotation.x = THREE.MathUtils.damp(body.rotation.x, airPitch, 14, dt);
      body.rotation.y = Math.PI;
      body.rotation.z = THREE.MathUtils.damp(body.rotation.z, bankAngle, 14, dt);

      if (torsoRef.current) torsoRef.current.rotation.x = 0.14;
      if (headRef.current) headRef.current.rotation.set(-0.1, 0, 0);
      if (leftArmRef.current) leftArmRef.current.rotation.set(-0.85, 0, 0.25);
      if (rightArmRef.current) rightArmRef.current.rotation.set(0.45, 0, -0.25);
      if (leftForearmRef.current) leftForearmRef.current.rotation.set(-0.7, 0, 0);
      if (rightForearmRef.current) rightForearmRef.current.rotation.set(-0.8, 0, 0);
      if (leftLegRef.current) leftLegRef.current.rotation.set(-0.55, 0, 0);
      if (rightLegRef.current) rightLegRef.current.rotation.set(0.42, 0, 0);
      if (leftShinRef.current) leftShinRef.current.rotation.set(0.85, 0, 0);
      if (rightShinRef.current) rightShinRef.current.rotation.set(0.55, 0, 0);
    } else {
      motionRef.current = landTimerRef.current > 0 ? 'Land' : 'Run';
      // Running cycle
      const runBob = Math.abs(Math.sin(p)) * 0.11;
      body.position.y = THREE.MathUtils.damp(body.position.y, runBob, 22, dt);
      body.rotation.x = THREE.MathUtils.damp(body.rotation.x, 0.14, 16, dt);
      body.rotation.y = Math.PI;
      body.rotation.z = THREE.MathUtils.damp(body.rotation.z, bankAngle, 16, dt);

      const legSwing = Math.sin(p) * 0.92;
      const armSwing = Math.sin(p) * 0.85;

      if (torsoRef.current) {
        torsoRef.current.rotation.set(0.12, Math.sin(p) * 0.08, 0);
      }
      if (headRef.current) {
        headRef.current.rotation.set(-0.1, -Math.sin(p) * 0.05, 0);
      }
      if (leftArmRef.current) leftArmRef.current.rotation.set(-armSwing, 0, 0.14);
      if (rightArmRef.current) rightArmRef.current.rotation.set(armSwing, 0, -0.14);
      if (leftForearmRef.current) {
        leftForearmRef.current.rotation.set(-0.75 - Math.max(0, -armSwing) * 0.45, 0, 0);
      }
      if (rightForearmRef.current) {
        rightForearmRef.current.rotation.set(-0.75 - Math.max(0, armSwing) * 0.45, 0, 0);
      }

      if (leftLegRef.current) leftLegRef.current.rotation.set(legSwing, 0, 0);
      if (rightLegRef.current) rightLegRef.current.rotation.set(-legSwing, 0, 0);
      if (leftShinRef.current) {
        leftShinRef.current.rotation.set(Math.max(0.08, -Math.cos(p) * 0.85 + 0.35), 0, 0);
      }
      if (rightShinRef.current) {
        rightShinRef.current.rotation.set(Math.max(0.08, Math.cos(p) * 0.85 + 0.35), 0, 0);
      }
    }

    // Throttled HUD store sync (<= 10Hz)
    hudSyncTimerRef.current += dt;
    if (hudSyncTimerRef.current >= 0.1) {
      hudSyncTimerRef.current = 0;
      syncHudStats(
        liveTelemetry.distance,
        liveTelemetry.speed,
        liveTelemetry.bonusPoints,
        liveTelemetry.collectiblesCount,
        liveTelemetry.isPursued,
        liveTelemetry.pursuitTimer
      );
    }
  });

  return (
    <group ref={rootRef} name="NeemiasRunner">
      {/* Grounded radial contact shadow */}
      <mesh
        ref={shadowRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.02, 0]}
      >
        <circleGeometry args={[0.72, 24]} />
        <meshBasicMaterial
          ref={shadowMatRef}
          map={textures.contactShadowMap}
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>

      {/* Articulated character hierarchy (facing -Z via rotation.y = Math.PI, total height ~1.9m) */}
      <group ref={bodyRef} rotation={[0, Math.PI, 0]}>
        <group visible={!modelAvailable}>
        {/* Pelvis & Asymmetric Lower Tunic Hem */}
        <group position={[0, 0.85, 0]}>
          <mesh castShadow receiveShadow material={materials.tunic}>
            <cylinderGeometry args={[0.23, 0.28, 0.32, 12]} />
          </mesh>
          {/* Asymmetric angled hem flap */}
          <mesh
            position={[0.04, -0.14, 0.02]}
            rotation={[0, 0, -0.16]}
            castShadow
            receiveShadow
            material={materials.tunic}
          >
            <cylinderGeometry args={[0.24, 0.3, 0.2, 10]} />
          </mesh>
          {/* Vertical Terracotta Embroidery continuation */}
          <mesh position={[0, -0.02, 0.255]} rotation={[-0.14, 0, 0]} castShadow material={materials.embroidery}>
            <boxGeometry args={[0.075, 0.32, 0.025]} />
          </mesh>

          {/* Left Leg (Hip -> Thigh -> Knee/Shin -> Leather-Strap Sandal) */}
          <group ref={leftLegRef} position={[-0.13, -0.04, 0]}>
            <mesh position={[0, -0.2, 0]} castShadow receiveShadow material={materials.tunic}>
              <capsuleGeometry args={[0.095, 0.24, 6, 10]} />
            </mesh>
            <group ref={leftShinRef} position={[0, -0.38, 0]}>
              <mesh position={[0, -0.18, 0]} castShadow receiveShadow material={materials.skin}>
                <capsuleGeometry args={[0.075, 0.24, 6, 10]} />
              </mesh>
              {/* Leather-Strap Sandal */}
              <mesh position={[0, -0.39, 0.04]} castShadow receiveShadow material={materials.leather}>
                <boxGeometry args={[0.14, 0.045, 0.24]} />
              </mesh>
              <mesh position={[0, -0.35, 0.08]} castShadow material={materials.leather}>
                <boxGeometry args={[0.13, 0.03, 0.04]} />
              </mesh>
              <mesh position={[0, -0.34, -0.02]} castShadow material={materials.leather}>
                <torusGeometry args={[0.068, 0.015, 6, 10]} />
              </mesh>
            </group>
          </group>

          {/* Right Leg */}
          <group ref={rightLegRef} position={[0.13, -0.04, 0]}>
            <mesh position={[0, -0.2, 0]} castShadow receiveShadow material={materials.tunic}>
              <capsuleGeometry args={[0.095, 0.24, 6, 10]} />
            </mesh>
            <group ref={rightShinRef} position={[0, -0.38, 0]}>
              <mesh position={[0, -0.18, 0]} castShadow receiveShadow material={materials.skin}>
                <capsuleGeometry args={[0.075, 0.24, 6, 10]} />
              </mesh>
              {/* Leather-Strap Sandal */}
              <mesh position={[0, -0.39, 0.04]} castShadow receiveShadow material={materials.leather}>
                <boxGeometry args={[0.14, 0.045, 0.24]} />
              </mesh>
              <mesh position={[0, -0.35, 0.08]} castShadow material={materials.leather}>
                <boxGeometry args={[0.13, 0.03, 0.04]} />
              </mesh>
              <mesh position={[0, -0.34, -0.02]} castShadow material={materials.leather}>
                <torusGeometry args={[0.068, 0.015, 6, 10]} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Torso & Builder Gear */}
        <group ref={torsoRef} position={[0, 1.19, 0]}>
          {/* Main Raw Linen Tunic Torso */}
          <mesh castShadow receiveShadow material={materials.tunic}>
            <cylinderGeometry args={[0.25, 0.22, 0.56, 12]} />
          </mesh>

          {/* V-Neck Cut Detail */}
          <mesh position={[0, 0.21, 0.21]} rotation={[0.15, 0, Math.PI]} castShadow material={materials.skin}>
            <coneGeometry args={[0.085, 0.14, 4]} />
          </mesh>

          {/* Vertical Terracotta Embroidery Strip */}
          <mesh position={[0, -0.04, 0.235]} castShadow material={materials.embroidery}>
            <boxGeometry args={[0.075, 0.44, 0.025]} />
          </mesh>
          <mesh position={[0, 0.18, 0.23]} rotation={[0, 0, 0.52]} material={materials.embroidery}>
            <boxGeometry args={[0.035, 0.14, 0.025]} />
          </mesh>
          <mesh position={[0, 0.18, 0.23]} rotation={[0, 0, -0.52]} material={materials.embroidery}>
            <boxGeometry args={[0.035, 0.14, 0.025]} />
          </mesh>

          {/* Wide Leather Belt + Bronze Buckle */}
          <mesh position={[0, -0.21, 0]} castShadow receiveShadow material={materials.leather}>
            <cylinderGeometry args={[0.24, 0.24, 0.12, 14]} />
          </mesh>
          <mesh position={[0, -0.21, 0.238]} castShadow material={materials.bronze}>
            <boxGeometry args={[0.12, 0.1, 0.04]} />
          </mesh>

          {/* Side Pouch + Coupled Mason's Hammer */}
          <group position={[0.26, -0.25, 0.02]}>
            <mesh castShadow receiveShadow material={materials.leather}>
              <boxGeometry args={[0.12, 0.17, 0.16]} />
            </mesh>
            <mesh position={[0, 0.06, 0.02]} material={materials.bronze}>
              <boxGeometry args={[0.125, 0.03, 0.04]} />
            </mesh>
            <group position={[0.04, -0.02, 0.02]} rotation={[0.35, 0, 0.15]}>
              <mesh castShadow material={materials.woodTool}>
                <cylinderGeometry args={[0.022, 0.022, 0.34, 8]} />
              </mesh>
              <mesh position={[0, 0.16, 0]} rotation={[0, 0, Math.PI / 2]} castShadow material={materials.bronze}>
                <cylinderGeometry args={[0.052, 0.052, 0.16, 10]} />
              </mesh>
            </group>
          </group>

          {/* Left Arm (Shoulder -> Elbow -> Hand) */}
          <group ref={leftArmRef} position={[-0.31, 0.2, 0]}>
            <mesh position={[0, -0.06, 0]} castShadow receiveShadow material={materials.tunic}>
              <capsuleGeometry args={[0.085, 0.12, 6, 10]} />
            </mesh>
            <mesh position={[0, -0.18, 0]} castShadow receiveShadow material={materials.skin}>
              <capsuleGeometry args={[0.068, 0.16, 6, 10]} />
            </mesh>
            <group ref={leftForearmRef} position={[0, -0.29, 0]}>
              <mesh position={[0, -0.14, 0]} castShadow receiveShadow material={materials.skin}>
                <capsuleGeometry args={[0.058, 0.2, 6, 10]} />
              </mesh>
              <mesh position={[0, -0.28, 0]} castShadow material={materials.skin}>
                <sphereGeometry args={[0.062, 10, 10]} />
              </mesh>
            </group>
          </group>

          {/* Right Arm (Shoulder -> Elbow -> Hand) */}
          <group ref={rightArmRef} position={[0.31, 0.2, 0]}>
            <mesh position={[0, -0.06, 0]} castShadow receiveShadow material={materials.tunic}>
              <capsuleGeometry args={[0.085, 0.12, 6, 10]} />
            </mesh>
            <mesh position={[0, -0.18, 0]} castShadow receiveShadow material={materials.skin}>
              <capsuleGeometry args={[0.068, 0.16, 6, 10]} />
            </mesh>
            <group ref={rightForearmRef} position={[0, -0.29, 0]}>
              <mesh position={[0, -0.14, 0]} castShadow receiveShadow material={materials.skin}>
                <capsuleGeometry args={[0.058, 0.2, 6, 10]} />
              </mesh>
              <mesh position={[0, -0.28, 0]} castShadow material={materials.skin}>
                <sphereGeometry args={[0.062, 10, 10]} />
              </mesh>
            </group>
          </group>

          {/* Head (dodecahedronGeometry), Thick Eyebrows, Beard & Layered Turban */}
          <group ref={headRef} position={[0, 0.44, 0]}>
            {/* Neck */}
            <mesh position={[0, -0.1, 0]} castShadow material={materials.skin}>
              <cylinderGeometry args={[0.08, 0.1, 0.14, 10]} />
            </mesh>
            {/* Smoothed Low-Poly Cranium */}
            <mesh position={[0, 0.06, 0]} castShadow receiveShadow material={materials.skin}>
              <dodecahedronGeometry args={[0.175, 1]} />
            </mesh>
            {/* Nose */}
            <mesh position={[0, 0.05, 0.165]} material={materials.skin}>
              <boxGeometry args={[0.044, 0.072, 0.055]} />
            </mesh>
            {/* Thick Coffee-Brown Eyebrows */}
            <mesh position={[-0.065, 0.105, 0.15]} rotation={[0, 0, 0.1]} material={materials.beard}>
              <boxGeometry args={[0.068, 0.025, 0.03]} />
            </mesh>
            <mesh position={[0.065, 0.105, 0.15]} rotation={[0, 0, -0.1]} material={materials.beard}>
              <boxGeometry args={[0.068, 0.025, 0.03]} />
            </mesh>
            {/* Full Beard & Mustache */}
            <mesh position={[0, -0.03, 0.09]} castShadow material={materials.beard}>
              <sphereGeometry args={[0.142, 12, 12]} />
            </mesh>
            <mesh position={[0, -0.085, 0.11]} castShadow material={materials.beard}>
              <coneGeometry args={[0.11, 0.15, 10]} />
            </mesh>
            {/* Layered Sand-Linen Turban (Cylinder core + Torus wraps) */}
            <mesh position={[0, 0.18, 0]} castShadow receiveShadow material={materials.turban}>
              <cylinderGeometry args={[0.175, 0.185, 0.16, 14]} />
            </mesh>
            <mesh
              position={[0, 0.14, 0]}
              rotation={[Math.PI / 2 - 0.08, 0, 0]}
              castShadow
              receiveShadow
              material={materials.turban}
            >
              <torusGeometry args={[0.18, 0.052, 8, 18]} />
            </mesh>
            <mesh
              position={[0, 0.21, 0]}
              rotation={[Math.PI / 2 + 0.1, 0, 0]}
              castShadow
              material={materials.turban}
            >
              <torusGeometry args={[0.155, 0.044, 8, 16]} />
            </mesh>
            {/* Terracotta & Bronze Accent Clasp */}
            <mesh
              position={[0, 0.13, 0]}
              rotation={[Math.PI / 2 - 0.08, 0, 0]}
              castShadow
              material={materials.embroidery}
            >
              <torusGeometry args={[0.195, 0.018, 6, 18]} />
            </mesh>
            <mesh position={[0.14, 0.14, 0.12]} material={materials.bronze}>
              <sphereGeometry args={[0.03, 8, 8]} />
            </mesh>
          </group>
        </group>
        {modelAvailable && (
          <Suspense fallback={null}>
            <NeemiasGLB url={NEEMIAS_MODEL_URL} motionRef={motionRef} />
          </Suspense>
        )}
      </group>
    </group>
  );
}
