'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useGameStore } from '@/src/store/useGameStore';
import { liveTelemetry, queueSwipeAction } from '@/src/game/liveState';
import { NeemiasRunner } from '@/src/components/game/NeemiasRunner';
import { SaboteurRunner } from '@/src/components/game/Characters';
import { MediterraneanTrack } from '@/src/components/game/MediterraneanTrack';
import { ObstacleManager } from '@/src/components/game/ObstacleManager';

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/**
 * Software-WebGL loop pacer using WebGL2 fenceSync + 80ms rest so CPU rendering
 * never starves the browser main thread or Playwright screenshot captures.
 */
function SoftwareGlPacer() {
  const { gl, invalidate } = useThree();

  useEffect(() => {
    let active = true;
    let timerId = 0;

    const scheduleNext = () => {
      if (!active) return;
      const ctx = gl.getContext() as WebGL2RenderingContext;
      const sync =
        typeof ctx.fenceSync === 'function'
          ? ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0)
          : null;
      ctx.flush();

      if (!sync) {
        timerId = window.setTimeout(() => {
          if (!active) return;
          invalidate();
          scheduleNext();
        }, 80);
        return;
      }

      const poll = () => {
        if (!active) {
          ctx.deleteSync(sync);
          return;
        }
        const status = ctx.getSyncParameter(sync, ctx.SYNC_STATUS);
        if (status === ctx.UNSIGNALED) {
          timerId = window.setTimeout(poll, 5);
        } else {
          ctx.deleteSync(sync);
          timerId = window.setTimeout(() => {
            if (!active) return;
            invalidate();
            scheduleNext();
          }, 80);
        }
      };

      timerId = window.setTimeout(poll, 5);
    };

    // Kick initial frame & pace continuously
    invalidate();
    scheduleNext();

    return () => {
      active = false;
      window.clearTimeout(timerId);
    };
  }, [gl, invalidate]);

  return null;
}

/**
 * Zero-external-fetch procedural studio IBL via RoomEnvironment + PMREMGenerator.
 */
function ProceduralEnvironment() {
  const gl = useThree((s) => s.gl);

  const envTexture = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const envTarget = pmrem.fromScene(room, 0.04);
    room.dispose();
    pmrem.dispose();
    return envTarget.texture;
  }, [gl]);

  useEffect(() => {
    return () => {
      envTexture.dispose();
    };
  }, [envTexture]);

  return <primitive attach="environment" object={envTexture} />;
}

/**
 * Procedural Mediterranean sunset sky dome + warm sun disk.
 */
function SunsetSky() {
  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color('#2c5d94') },
        uMidColor: { value: new THREE.Color('#df8b4a') },
        uHorizonColor: { value: new THREE.Color('#f4cb87') },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.13, h));
          col = mix(col, uTopColor, smoothstep(0.08, 0.34, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }, []);

  const sunMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          float d = distance(vUv, vec2(0.5)) * 2.0;
          float core = smoothstep(0.36, 0.24, d);
          float halo = exp(-d * 3.4) * 0.65;
          vec3 col = mix(vec3(1.0, 0.78, 0.42), vec3(1.0, 0.96, 0.84), core);
          float alpha = clamp(core + halo, 0.0, 1.0) * smoothstep(1.0, 0.7, d);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
  }, []);

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
      sunMaterial.dispose();
    };
  }, [skyMaterial, sunMaterial]);

  return (
    <group>
      <mesh material={skyMaterial}>
        <sphereGeometry args={[260, 24, 16]} />
      </mesh>
      {/* Warm Glowing Setting Sun ahead on the Jerusalem Horizon */}
      <mesh position={[26, 22, -180]} material={sunMaterial}>
        <planeGeometry args={[42, 42]} />
      </mesh>
    </group>
  );
}

const _lookTarget = new THREE.Vector3();

function CameraRig() {
  const gameState = useGameStore((s) => s.gameState);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = state.clock.elapsedTime;
    const persp = state.camera as THREE.PerspectiveCamera;

    // Decay trauma & flash timers in real dt even during hitstop
    if (liveTelemetry.cameraTrauma > 0) {
      liveTelemetry.cameraTrauma = Math.max(0, liveTelemetry.cameraTrauma - dt * 1.9);
    }
    if (liveTelemetry.hitFlashTimer > 0) {
      liveTelemetry.hitFlashTimer = Math.max(0, liveTelemetry.hitFlashTimer - dt);
    }
    if (liveTelemetry.collectFlashTimer > 0) {
      liveTelemetry.collectFlashTimer = Math.max(0, liveTelemetry.collectFlashTimer - dt);
    }

    if (gameState === 'MENU') {
      // Atmospheric golden-hour camera pan framing Neemias cleanly below the upper sky title
      const panX = Math.sin(t * 0.32) * 1.45;
      const panY = 2.05 + Math.sin(t * 0.45) * 0.14;
      const panZ = 4.9 + Math.cos(t * 0.25) * 0.35;

      persp.position.x = THREE.MathUtils.damp(persp.position.x, panX, 4, dt);
      persp.position.y = THREE.MathUtils.damp(persp.position.y, panY, 4, dt);
      persp.position.z = THREE.MathUtils.damp(persp.position.z, panZ, 4, dt);

      _lookTarget.set(0, 2.15, -10);
      persp.lookAt(_lookTarget);
      if (Math.abs(persp.fov - 54) > 0.05) {
        persp.fov = THREE.MathUtils.damp(persp.fov, 54, 5, dt);
        persp.updateProjectionMatrix();
      }
      return;
    }

    // Gameplay chase camera with damped follow, speed FOV kick, and trauma shake
    const desiredX = liveTelemetry.playerX * 0.58;
    const desiredY = 3.85 + liveTelemetry.playerY * 0.38;
    const desiredZ = 8.0;

    persp.position.x = THREE.MathUtils.damp(persp.position.x, desiredX, 10, dt);
    persp.position.y = THREE.MathUtils.damp(persp.position.y, desiredY, 8, dt);
    persp.position.z = THREE.MathUtils.damp(persp.position.z, desiredZ, 10, dt);

    const shake = liveTelemetry.cameraTrauma * liveTelemetry.cameraTrauma;
    const shakeX = shake * Math.sin(t * 48) * 0.34;
    const shakeY = shake * Math.cos(t * 53) * 0.26;
    const shakeRoll = shake * Math.sin(t * 41) * 0.045;

    persp.position.x += shakeX;
    persp.position.y += shakeY;

    _lookTarget.set(
      liveTelemetry.playerX * 0.38,
      1.35 + liveTelemetry.playerY * 0.28,
      -13
    );
    persp.lookAt(_lookTarget);
    persp.rotation.z += shakeRoll;

    const speedRatio = THREE.MathUtils.clamp(
      (liveTelemetry.speed - 14.5) / (36 - 14.5),
      0,
      1
    );
    const targetFov = 56 + speedRatio * 8;
    if (Math.abs(persp.fov - targetFov) > 0.05) {
      persp.fov = THREE.MathUtils.damp(persp.fov, targetFov, 6, dt);
      persp.updateProjectionMatrix();
    }
  });

  return null;
}

export function GameCanvas() {
  const [isSoftwareGl] = useState<boolean>(() => detectSoftwareWebGL());
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    touchStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!touchStartRef.current) return;
    const dx = e.clientX - touchStartRef.current.x;
    const dy = e.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (useGameStore.getState().gameState !== 'PLAYING') return;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const threshold = 24;
    if (Math.max(absX, absY) < threshold) return;

    if (absX > absY) {
      queueSwipeAction(dx > 0 ? 'right' : 'left');
    } else {
      queueSwipeAction(dy > 0 ? 'down' : 'up');
    }
  };

  return (
    <div
      data-testid="game-canvas-container"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className="fixed inset-0 h-full w-full touch-none select-none"
    >
      <Canvas
        dpr={isSoftwareGl ? 1 : [1, 2]}
        shadows={!isSoftwareGl}
        frameloop={isSoftwareGl ? 'demand' : 'always'}
        camera={{ fov: 52, near: 0.1, far: 350, position: [0, 3.2, 6.4] }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <color attach="background" args={['#efc282']} />
        <fog attach="fog" args={['#efc282', 45, 165]} />

        <ProceduralEnvironment />
        <SunsetSky />
        {isSoftwareGl && <SoftwareGlPacer />}

        {/* Warm Sunset Key Light + Cool Sky / Terracotta Ground Fill */}
        <hemisphereLight args={['#94b9de', '#9c6e42', 0.88]} />
        <directionalLight
          color="#ffd28a"
          intensity={2.35}
          position={[20, 26, 14]}
          castShadow={!isSoftwareGl}
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0005}
          shadow-normalBias={0.02}
          shadow-camera-near={2}
          shadow-camera-far={95}
          shadow-camera-left={-18}
          shadow-camera-right={18}
          shadow-camera-top={24}
          shadow-camera-bottom={-32}
        />

        <CameraRig />
        <MediterraneanTrack />
        <ObstacleManager />
        <NeemiasRunner />
        <SaboteurRunner />
      </Canvas>
    </div>
  );
}
