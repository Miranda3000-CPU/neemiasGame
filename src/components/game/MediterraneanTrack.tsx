'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGameStore } from '@/src/store/useGameStore';
import {
  GATE_INTERVAL_METERS,
  JERUSALEM_GATES,
  TRACK_SEGMENT_COUNT,
  TRACK_SEGMENT_LENGTH,
  getCurveOffset,
} from '@/src/game/rules';
import { liveTelemetry } from '@/src/game/liveState';
import { getProceduralTextures } from '@/src/game/textures';
import { HebrewSentinel, JewishBuilder } from '@/src/components/game/Characters';

const PARTICLE_COUNT = 96;
const GATE_POOL_SIZE = 2;
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

const curveUniforms = {
  uCurveX: { value: 0 },
  uCurveY: { value: 0 },
};

function applyWorldCurvature(mat: THREE.MeshStandardMaterial, key: string): void {
  mat.customProgramCacheKey = () => `world-curve-${key}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCurveX = curveUniforms.uCurveX;
    shader.uniforms.uCurveY = curveUniforms.uCurveY;
    shader.vertexShader =
      `uniform float uCurveX;\nuniform float uCurveY;\n` +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vec4 worldPosCurved = modelMatrix * vec4(transformed, 1.0);
        float zDist = max(0.0, -worldPosCurved.z);
        worldPosCurved.x += uCurveX * zDist * zDist * 0.0008;
        worldPosCurved.y += uCurveY * zDist * zDist * 0.0003;
        vec4 mvPosition = viewMatrix * worldPosCurved;
        gl_Position = projectionMatrix * mvPosition;
        `
      );
  };
}

interface ActiveGate {
  poolIdx: number;
  z: number;
  name: string;
  milestone: number;
  announced: boolean;
}

interface ParticleSlot {
  active: boolean;
  ambient: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: number;
}

export function MediterraneanTrack() {
  const gameState = useGameStore((s) => s.gameState);
  const runId = useGameStore((s) => s.runId);
  const setGateBanner = useGameStore((s) => s.setGateBanner);

  const segmentRefs = useRef<Array<THREE.Group | null>>([]);
  const builderRefs = useRef<Array<THREE.Group | null>>([]);
  const gateRefs = useRef<Array<THREE.Group | null>>([]);
  const activeGatesRef = useRef<ActiveGate[]>([]);
  const nextGateDistRef = useRef(GATE_INTERVAL_METERS);
  const gateCountRef = useRef(0);
  const bannerTimerRef = useRef(0);

  const segmentZRef = useRef<number[]>(
    Array.from({ length: TRACK_SEGMENT_COUNT }, (_, i) => -i * TRACK_SEGMENT_LENGTH)
  );

  const particleMeshRef = useRef<THREE.InstancedMesh>(null);
  const particlesRef = useRef<ParticleSlot[]>([]);
  const nextParticleIdxRef = useRef(0);

  const textures = useMemo(() => getProceduralTextures(4), []);

  // Shared geometries & materials for zero-GC segment pooling
  const assets = useMemo(() => {
    // Custom LatheGeometry for Mediterranean terracotta amphora
    const amphoraPoints = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.16, 0.02),
      new THREE.Vector2(0.28, 0.25),
      new THREE.Vector2(0.26, 0.48),
      new THREE.Vector2(0.11, 0.65),
      new THREE.Vector2(0.14, 0.8),
      new THREE.Vector2(0.11, 0.82),
    ];
    const amphoraGeo = new THREE.LatheGeometry(amphoraPoints, 14);

    const materials = {
      cobble: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.cobbleMap,
        bumpMap: textures.cobbleBump,
        bumpScale: 0.045,
        roughness: 0.86,
        metalness: 0.04,
      }),
      curbStone: new THREE.MeshStandardMaterial({
        color: '#d9c5a0',
        roughness: 0.8,
        metalness: 0.05,
      }),
      laneGroove: new THREE.MeshStandardMaterial({
        color: '#a89371',
        roughness: 0.9,
        metalness: 0.02,
      }),
      sand: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.sandMap,
        roughness: 0.95,
        metalness: 0.0,
      }),
      ashlar: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.ashlarMap,
        bumpMap: textures.ashlarBump,
        bumpScale: 0.06,
        roughness: 0.82,
        metalness: 0.04,
      }),
      capStone: new THREE.MeshStandardMaterial({
        color: '#e5d1ab',
        roughness: 0.78,
        metalness: 0.05,
      }),
      cedar: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.woodMap,
        roughness: 0.75,
        metalness: 0.02,
      }),
      oliveTrunk: new THREE.MeshStandardMaterial({
        color: '#6e553b',
        roughness: 0.9,
        metalness: 0.0,
      }),
      oliveFoliage: new THREE.MeshStandardMaterial({
        color: '#6e8655',
        roughness: 0.82,
        metalness: 0.02,
      }),
      palmFrond: new THREE.MeshStandardMaterial({
        color: '#4f7a38',
        roughness: 0.76,
        metalness: 0.04,
      }),
      terracotta: new THREE.MeshStandardMaterial({
        color: '#b85a35',
        roughness: 0.7,
        metalness: 0.04,
      }),
      torchFlame: new THREE.MeshStandardMaterial({
        color: '#ffba42',
        emissive: '#ff8a1f',
        emissiveIntensity: 2.4,
        roughness: 0.3,
      }),
      distantHill: new THREE.MeshStandardMaterial({
        color: '#c9a472',
        roughness: 0.94,
        metalness: 0.0,
      }),
      bronze: new THREE.MeshStandardMaterial({
        color: '#b08d57',
        roughness: 0.3,
        metalness: 0.82,
      }),
      crimsonBanner: new THREE.MeshStandardMaterial({
        color: '#8c382a',
        roughness: 0.84,
      }),
    };

    Object.entries(materials).forEach(([key, mat]) => {
      applyWorldCurvature(mat, key);
    });

    return { amphoraGeo, materials };
  }, [textures]);

  useEffect(() => {
    return () => {
      assets.amphoraGeo.dispose();
      Object.values(assets.materials).forEach((m) => m.dispose());
    };
  }, [assets]);

  // Initialize pooled particle slots once (first 36 ambient golden dust motes, rest burst pool)
  useEffect(() => {
    const slots: ParticleSlot[] = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const isAmbient = i < 36;
      slots.push({
        active: isAmbient,
        ambient: isAmbient,
        x: (Math.random() - 0.5) * 14,
        y: 0.6 + Math.random() * 4.5,
        z: -Math.random() * 65 + 6,
        vx: (Math.random() - 0.5) * 0.35,
        vy: 0.15 + Math.random() * 0.25,
        vz: 0,
        life: Math.random() * 10,
        maxLife: 10,
        scale: isAmbient ? 0.055 + Math.random() * 0.04 : 0.12,
        color: 0xffd788,
      });
    }
    particlesRef.current = slots;
  }, []);

  // Reset segment Z positions & gates cleanly on new run
  useEffect(() => {
    curveUniforms.uCurveX.value = 0;
    curveUniforms.uCurveY.value = 0;
    activeGatesRef.current = [];
    nextGateDistRef.current = GATE_INTERVAL_METERS;
    gateCountRef.current = 0;
    bannerTimerRef.current = 0;
    for (let i = 0; i < GATE_POOL_SIZE; i++) {
      const g = gateRefs.current[i];
      if (g) g.visible = false;
    }
    for (let i = 0; i < TRACK_SEGMENT_COUNT; i++) {
      segmentZRef.current[i] = -i * TRACK_SEGMENT_LENGTH;
      const g = segmentRefs.current[i];
      if (g) g.position.z = segmentZRef.current[i];
    }
  }, [runId]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    curveUniforms.uCurveX.value = liveTelemetry.curveX;
    curveUniforms.uCurveY.value = liveTelemetry.curveY;

    if (bannerTimerRef.current > 0) {
      bannerTimerRef.current = Math.max(0, bannerTimerRef.current - dt);
      if (bannerTimerRef.current <= 0) {
        setGateBanner(null);
      }
    }

    const speed =
      gameState === 'PLAYING'
        ? liveTelemetry.hitstopTimer > 0
          ? 0
          : liveTelemetry.speed
        : 0;

    // 1. Scroll modular track segments toward +Z and recycle seamlessly
    if (speed > 0) {
      const totalSpan = TRACK_SEGMENT_COUNT * TRACK_SEGMENT_LENGTH;
      for (let i = 0; i < TRACK_SEGMENT_COUNT; i++) {
        let z = segmentZRef.current[i] + speed * dt;
        if (z > TRACK_SEGMENT_LENGTH + 4) {
          z -= totalSpan;
        }
        segmentZRef.current[i] = z;
        const grp = segmentRefs.current[i];
        if (grp) {
          grp.position.z = z;
        }
      }

      // 1b. Spawn & advance 250m Jerusalem Gates (with Hebrew Sentinels on top)
      if (liveTelemetry.distance >= nextGateDistRef.current - 115) {
        const used = new Set(activeGatesRef.current.map((g) => g.poolIdx));
        let freeIdx = -1;
        for (let i = 0; i < GATE_POOL_SIZE; i++) {
          if (!used.has(i)) {
            freeIdx = i;
            break;
          }
        }
        if (freeIdx !== -1) {
          const milestone = nextGateDistRef.current;
          const name = JERUSALEM_GATES[gateCountRef.current % JERUSALEM_GATES.length];
          gateCountRef.current += 1;
          nextGateDistRef.current += GATE_INTERVAL_METERS;
          activeGatesRef.current.push({
            poolIdx: freeIdx,
            z: -115,
            name,
            milestone,
            announced: false,
          });
          const g = gateRefs.current[freeIdx];
          if (g) g.visible = true;
        }
      }

      const gates = activeGatesRef.current;
      for (let i = gates.length - 1; i >= 0; i--) {
        const gate = gates[i];
        gate.z += speed * dt;
        const grp = gateRefs.current[gate.poolIdx];
        if (grp) {
          const off = getCurveOffset(gate.z, liveTelemetry.curveX, liveTelemetry.curveY);
          grp.position.set(off.x, off.y, gate.z);
        }
        if (!gate.announced && gate.z >= -1) {
          gate.announced = true;
          bannerTimerRef.current = 2.6;
          setGateBanner(`${gate.name} — ${gate.milestone}m`);
        }
        if (gate.z > 16) {
          if (grp) grp.visible = false;
          gates.splice(i, 1);
        }
      }
    }

    // 1c. Keep segment-attached JewishBuilder NPCs aligned to horizon curve
    for (let i = 0; i < TRACK_SEGMENT_COUNT; i++) {
      const bGrp = builderRefs.current[i];
      if (!bGrp) continue;
      const segZ = segmentZRef.current[i];
      const off = getCurveOffset(segZ, liveTelemetry.curveX, liveTelemetry.curveY);
      bGrp.position.set(off.x, off.y, 0);
    }

    // 2. Consume queued particle burst events
    while (liveTelemetry.particleEvents.length > 0) {
      const ev = liveTelemetry.particleEvents.shift()!;
      for (let c = 0; c < ev.count; c++) {
        // Use slots 36..PARTICLE_COUNT-1 for burst ring buffer
        const idx = 36 + (nextParticleIdxRef.current % (PARTICLE_COUNT - 36));
        nextParticleIdxRef.current++;
        const slot = particlesRef.current[idx];
        if (!slot) continue;
        const angle = Math.random() * Math.PI * 2;
        const horiz = (0.4 + Math.random() * 0.8) * ev.speed;
        slot.active = true;
        slot.ambient = false;
        slot.x = ev.x + (Math.random() - 0.5) * 0.3;
        slot.y = ev.y + Math.random() * 0.25;
        slot.z = ev.z + (Math.random() - 0.5) * 0.3;
        slot.vx = Math.cos(angle) * horiz;
        slot.vy = 1.8 + Math.random() * ev.speed * 0.85;
        slot.vz = Math.sin(angle) * horiz;
        slot.life = 0;
        slot.maxLife = 0.45 + Math.random() * 0.3;
        slot.scale = 0.1 + Math.random() * 0.09;
        slot.color = ev.color;
      }
    }

    // 3. Update instanced particle matrix & color with zero GC allocations
    const mesh = particleMeshRef.current;
    if (mesh) {
      const t = state.clock.elapsedTime;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = particlesRef.current[i];
        if (!p || !p.active) {
          _dummy.position.set(0, -100, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          mesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }

        if (p.ambient) {
          p.x += Math.sin(t + i) * 0.22 * dt;
          p.y += Math.cos(t * 0.7 + i) * 0.15 * dt;
          p.z += (speed > 0 ? speed * 0.55 : 1.4) * dt;
          if (p.z > 9) {
            p.z = -62;
            p.x = (Math.random() - 0.5) * 14;
            p.y = 0.5 + Math.random() * 4.5;
          }
          _dummy.position.set(p.x, p.y, p.z);
          _dummy.rotation.set(t + i, t * 0.6, 0);
          _dummy.scale.setScalar(p.scale);
        } else {
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            _dummy.position.set(0, -100, 0);
            _dummy.scale.setScalar(0.001);
            _dummy.updateMatrix();
            mesh.setMatrixAt(i, _dummy.matrix);
            continue;
          }
          p.vy -= 14 * dt;
          p.x += p.vx * dt;
          p.y = Math.max(0.03, p.y + p.vy * dt);
          p.z += (p.vz + speed * 0.4) * dt;

          const shrink = 1 - p.life / p.maxLife;
          _dummy.position.set(p.x, p.y, p.z);
          _dummy.rotation.set(p.life * 6, p.life * 4, 0);
          _dummy.scale.setScalar(p.scale * shrink);
        }

        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        _color.setHex(p.color);
        mesh.setColorAt(i, _color);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  const segmentIndices = useMemo(
    () => Array.from({ length: TRACK_SEGMENT_COUNT }, (_, i) => i),
    []
  );

  return (
    <group name="MediterraneanTrack">
      {/* Pooled Dust & Spark Particles */}
      <instancedMesh
        ref={particleMeshRef}
        args={[undefined, undefined, PARTICLE_COUNT]}
        frustumCulled={false}
      >
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial />
      </instancedMesh>

      {/* Modular Endless Track Segments */}
      {segmentIndices.map((idx) => {
        const hasScaffoldingLeft = idx % 2 === 0;
        const hasScaffoldingRight = idx % 2 === 1;
        const hasOliveLeft = idx % 3 === 0;
        const hasPalmRight = idx % 2 === 0;
        const hasTorch = idx % 2 === 1;

        return (
          <group
            key={idx}
            ref={(el) => {
              segmentRefs.current[idx] = el;
            }}
            position={[0, 0, -idx * TRACK_SEGMENT_LENGTH]}
          >
            {/* Main Jerusalem Limestone Road (Z-subdivided for smooth horizon curvature) */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0, 0]}
              receiveShadow
              material={assets.materials.cobble}
            >
              <planeGeometry args={[9.4, TRACK_SEGMENT_LENGTH + 0.08, 1, 8]} />
            </mesh>

            {/* Subtle Carved Stone Lane Dividers (offset +0.02 on Y to prevent Z-fighting) */}
            <mesh position={[-1.25, 0.015, 0]} receiveShadow material={assets.materials.laneGroove}>
              <boxGeometry args={[0.14, 0.03, TRACK_SEGMENT_LENGTH, 1, 1, 8]} />
            </mesh>
            <mesh position={[1.25, 0.015, 0]} receiveShadow material={assets.materials.laneGroove}>
              <boxGeometry args={[0.14, 0.03, TRACK_SEGMENT_LENGTH, 1, 1, 8]} />
            </mesh>

            {/* Raised Road Curbs */}
            <mesh position={[-4.85, 0.16, 0]} castShadow receiveShadow material={assets.materials.curbStone}>
              <boxGeometry args={[0.45, 0.34, TRACK_SEGMENT_LENGTH + 0.05, 1, 1, 8]} />
            </mesh>
            <mesh position={[4.85, 0.16, 0]} castShadow receiveShadow material={assets.materials.curbStone}>
              <boxGeometry args={[0.45, 0.34, TRACK_SEGMENT_LENGTH + 0.05, 1, 1, 8]} />
            </mesh>

            {/* Wide Judean Sand / Desert Terrain Shoulders (extends far to horizon) */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[-38, -0.08, 0]}
              receiveShadow
              material={assets.materials.sand}
            >
              <planeGeometry args={[66, TRACK_SEGMENT_LENGTH + 0.2, 1, 8]} />
            </mesh>
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[38, -0.08, 0]}
              receiveShadow
              material={assets.materials.sand}
            >
              <planeGeometry args={[66, TRACK_SEGMENT_LENGTH + 0.2, 1, 8]} />
            </mesh>

            {/* Left Rebuilding Jerusalem Ashlar Wall */}
            <group position={[-6.45, 0, 0]}>
              <mesh position={[0, 1.9, 0]} castShadow receiveShadow material={assets.materials.ashlar}>
                <boxGeometry args={[1.6, 3.8, TRACK_SEGMENT_LENGTH + 0.04, 1, 1, 8]} />
              </mesh>
              {/* Unfinished crenellations / stepped rebuilding courses */}
              <mesh position={[0, 4.15, -6]} castShadow receiveShadow material={assets.materials.capStone}>
                <boxGeometry args={[1.7, 0.7, 5.2]} />
              </mesh>
              <mesh position={[0, 4.4, 5]} castShadow receiveShadow material={assets.materials.capStone}>
                <boxGeometry args={[1.7, 1.2, 6.4]} />
              </mesh>
              {/* Buttress Pilasters */}
              <mesh position={[0.92, 2.0, -7]} castShadow receiveShadow material={assets.materials.capStone}>
                <boxGeometry args={[0.45, 4.0, 1.1]} />
              </mesh>
              <mesh position={[0.92, 2.0, 5]} castShadow receiveShadow material={assets.materials.capStone}>
                <boxGeometry args={[0.45, 4.0, 1.1]} />
              </mesh>
            </group>

            {/* Right Rebuilding Jerusalem Ashlar Wall */}
            <group position={[6.45, 0, 0]}>
              <mesh position={[0, 2.05, 0]} castShadow receiveShadow material={assets.materials.ashlar}>
                <boxGeometry args={[1.6, 4.1, TRACK_SEGMENT_LENGTH + 0.04, 1, 1, 8]} />
              </mesh>
              <mesh position={[0, 4.45, -3]} castShadow receiveShadow material={assets.materials.capStone}>
                <boxGeometry args={[1.7, 0.9, 7.2]} />
              </mesh>
              <mesh position={[0, 4.25, 7.5]} castShadow receiveShadow material={assets.materials.capStone}>
                <boxGeometry args={[1.7, 0.6, 4.5]} />
              </mesh>
              <mesh position={[-0.92, 2.0, -6]} castShadow receiveShadow material={assets.materials.capStone}>
                <boxGeometry args={[0.45, 4.0, 1.1]} />
              </mesh>
              <mesh position={[-0.92, 2.0, 6]} castShadow receiveShadow material={assets.materials.capStone}>
                <boxGeometry args={[0.45, 4.0, 1.1]} />
              </mesh>
            </group>

            {/* Timber Builder Scaffolding (Left or Right alternating) */}
            {hasScaffoldingLeft && (
              <group position={[-5.32, 0, -2]}>
                <mesh position={[0, 2.2, -3.2]} castShadow material={assets.materials.cedar}>
                  <cylinderGeometry args={[0.09, 0.11, 4.4, 8]} />
                </mesh>
                <mesh position={[0, 2.2, 3.2]} castShadow material={assets.materials.cedar}>
                  <cylinderGeometry args={[0.09, 0.11, 4.4, 8]} />
                </mesh>
                <mesh position={[-0.35, 2.8, 0]} castShadow material={assets.materials.cedar}>
                  <boxGeometry args={[0.8, 0.12, 7.2]} />
                </mesh>
                <mesh
                  position={[0, 1.4, 0]}
                  rotation={[0.42, 0, 0]}
                  material={assets.materials.cedar}
                >
                  <cylinderGeometry args={[0.05, 0.05, 6.8, 6]} />
                </mesh>
              </group>
            )}

            {hasScaffoldingRight && (
              <group position={[5.32, 0, 2]}>
                <mesh position={[0, 2.2, -3.2]} castShadow material={assets.materials.cedar}>
                  <cylinderGeometry args={[0.09, 0.11, 4.4, 8]} />
                </mesh>
                <mesh position={[0, 2.2, 3.2]} castShadow material={assets.materials.cedar}>
                  <cylinderGeometry args={[0.09, 0.11, 4.4, 8]} />
                </mesh>
                <mesh position={[0.35, 2.8, 0]} castShadow material={assets.materials.cedar}>
                  <boxGeometry args={[0.8, 0.12, 7.2]} />
                </mesh>
                <mesh
                  position={[0, 1.4, 0]}
                  rotation={[-0.42, 0, 0]}
                  material={assets.materials.cedar}
                >
                  <cylinderGeometry args={[0.05, 0.05, 6.8, 6]} />
                </mesh>
              </group>
            )}

            {/* Clay Amphora Clusters along the curbs */}
            <group position={[-4.45, 0, 6.5]}>
              <mesh geometry={assets.amphoraGeo} castShadow material={assets.materials.terracotta} />
              <mesh
                position={[0.42, 0, -0.35]}
                scale={0.78}
                geometry={assets.amphoraGeo}
                castShadow
                material={assets.materials.terracotta}
              />
            </group>

            {idx % 2 === 0 && (
              <group position={[4.45, 0, -5.5]}>
                <mesh geometry={assets.amphoraGeo} castShadow material={assets.materials.terracotta} />
                <mesh
                  position={[-0.36, 0, 0.42]}
                  scale={0.72}
                  geometry={assets.amphoraGeo}
                  castShadow
                  material={assets.materials.terracotta}
                />
              </group>
            )}

            {/* Wall Torch Pillars */}
            {hasTorch && (
              <>
                <group position={[-5.18, 2.4, 0]}>
                  <mesh rotation={[0, 0, -0.45]} material={assets.materials.cedar}>
                    <cylinderGeometry args={[0.06, 0.08, 0.75, 8]} />
                  </mesh>
                  <mesh position={[0.2, 0.35, 0]} material={assets.materials.torchFlame}>
                    <coneGeometry args={[0.12, 0.32, 8]} />
                  </mesh>
                </group>
                <group position={[5.18, 2.4, 0]}>
                  <mesh rotation={[0, 0, 0.45]} material={assets.materials.cedar}>
                    <cylinderGeometry args={[0.06, 0.08, 0.75, 8]} />
                  </mesh>
                  <mesh position={[-0.2, 0.35, 0]} material={assets.materials.torchFlame}>
                    <coneGeometry args={[0.12, 0.32, 8]} />
                  </mesh>
                </group>
              </>
            )}

            {/* Stylized Olive Tree behind Left Wall */}
            {hasOliveLeft && (
              <group position={[-8.3, 0, -1]}>
                <mesh position={[0, 2.2, 0]} rotation={[0.06, 0, -0.08]} castShadow material={assets.materials.oliveTrunk}>
                  <cylinderGeometry args={[0.28, 0.48, 4.4, 8]} />
                </mesh>
                <mesh position={[-0.45, 3.8, 0.2]} rotation={[0, 0, 0.45]} material={assets.materials.oliveTrunk}>
                  <cylinderGeometry args={[0.14, 0.22, 1.8, 7]} />
                </mesh>
                <mesh position={[0, 5.1, 0]} castShadow material={assets.materials.oliveFoliage}>
                  <dodecahedronGeometry args={[1.85, 1]} />
                </mesh>
                <mesh position={[-1.2, 4.65, 0.45]} castShadow material={assets.materials.oliveFoliage}>
                  <dodecahedronGeometry args={[1.25, 1]} />
                </mesh>
                <mesh position={[1.1, 4.75, -0.4]} castShadow material={assets.materials.oliveFoliage}>
                  <dodecahedronGeometry args={[1.35, 1]} />
                </mesh>
              </group>
            )}

            {/* Date Palm behind Right Wall */}
            {hasPalmRight && (
              <group position={[8.5, 0, 2]}>
                <mesh position={[0, 2.4, 0]} rotation={[0.04, 0, 0.08]} castShadow material={assets.materials.oliveTrunk}>
                  <cylinderGeometry args={[0.22, 0.38, 4.8, 8]} />
                </mesh>
                <mesh position={[-0.25, 5.4, 0]} rotation={[0, 0, 0.12]} castShadow material={assets.materials.oliveTrunk}>
                  <cylinderGeometry args={[0.18, 0.22, 2.1, 8]} />
                </mesh>
                {/* Arched Palm Frond Crown */}
                <group position={[-0.4, 6.45, 0]}>
                  {[0, 1, 2, 3, 4, 5].map((f) => (
                    <mesh
                      key={f}
                      rotation={[0.45, (f * Math.PI) / 3, 0]}
                      position={[
                        Math.sin((f * Math.PI) / 3) * 1.35,
                        -0.2,
                        Math.cos((f * Math.PI) / 3) * 1.35,
                      ]}
                      castShadow
                      material={assets.materials.palmFrond}
                    >
                      <boxGeometry args={[0.5, 0.09, 2.7]} />
                    </mesh>
                  ))}
                </group>
              </group>
            )}

            {/* Jewish Builders working on scaffolding and at wall bases */}
            <group
              ref={(el) => {
                builderRefs.current[idx] = el;
              }}
            >
              {hasScaffoldingLeft && (
                <JewishBuilder
                  position={[-5.35, 2.86, -2]}
                  rotation={[0, -Math.PI / 2, 0]}
                  variant={(idx % 3) as 0 | 1 | 2}
                  phaseOffset={idx * 1.1}
                />
              )}
              {hasScaffoldingRight && (
                <JewishBuilder
                  position={[5.35, 2.86, 2]}
                  rotation={[0, Math.PI / 2, 0]}
                  variant={((idx + 1) % 3) as 0 | 1 | 2}
                  phaseOffset={idx * 1.3 + 0.7}
                />
              )}
              {idx % 2 === 0 && (
                <JewishBuilder
                  position={[5.2, 0, -4.5]}
                  rotation={[0, Math.PI / 2, 0]}
                  variant={((idx + 2) % 3) as 0 | 1 | 2}
                  phaseOffset={idx * 0.9 + 2.0}
                />
              )}
            </group>

            {/* Distant Judean Terraced Hills & Watchtowers for Horizon Depth */}
            {idx % 2 === 0 && (
              <>
                <mesh
                  position={[-26, 2.8, -4]}
                  rotation={[0, 0.3, 0]}
                  material={assets.materials.distantHill}
                >
                  <coneGeometry args={[11, 7.5, 6]} />
                </mesh>
                <mesh
                  position={[28, 3.2, 3]}
                  rotation={[0, -0.4, 0]}
                  material={assets.materials.distantHill}
                >
                  <coneGeometry args={[12, 8.5, 6]} />
                </mesh>
              </>
            )}
          </group>
        );
      })}

      {/* 250m Jerusalem Stone Gate Landmarks (Portões de Jerusalém + Guardas Sentinelas) */}
      {[0, 1].map((gIdx) => (
        <group
          key={`gate-${gIdx}`}
          ref={(el) => {
            gateRefs.current[gIdx] = el;
          }}
          visible={false}
        >
          {/* Left Gate Tower */}
          <mesh position={[-6.2, 3.2, 0]} castShadow receiveShadow material={assets.materials.ashlar}>
            <boxGeometry args={[2.3, 6.4, 2.4]} />
          </mesh>
          <mesh position={[-6.2, 6.65, 0]} castShadow receiveShadow material={assets.materials.capStone}>
            <boxGeometry args={[2.6, 0.55, 2.7]} />
          </mesh>
          {/* Right Gate Tower */}
          <mesh position={[6.2, 3.2, 0]} castShadow receiveShadow material={assets.materials.ashlar}>
            <boxGeometry args={[2.3, 6.4, 2.4]} />
          </mesh>
          <mesh position={[6.2, 6.65, 0]} castShadow receiveShadow material={assets.materials.capStone}>
            <boxGeometry args={[2.6, 0.55, 2.7]} />
          </mesh>

          {/* Overhead Limestone Arch Lintel (bottom at y=4.55m, plenty of clearance) */}
          <mesh position={[0, 5.25, 0]} castShadow receiveShadow material={assets.materials.ashlar}>
            <boxGeometry args={[10.8, 1.4, 1.9]} />
          </mesh>
          <mesh position={[0, 6.1, 0]} castShadow receiveShadow material={assets.materials.capStone}>
            <boxGeometry args={[11.2, 0.35, 2.2]} />
          </mesh>
          {/* Arch Side Buttresses */}
          <mesh position={[-4.5, 4.15, 0]} castShadow material={assets.materials.capStone}>
            <boxGeometry args={[1.4, 0.9, 1.8]} />
          </mesh>
          <mesh position={[4.5, 4.15, 0]} castShadow material={assets.materials.capStone}>
            <boxGeometry args={[1.4, 0.9, 1.8]} />
          </mesh>

          {/* Bronze Emblem & Crimson Gate Banners */}
          <mesh position={[0, 5.3, 1.02]} castShadow material={assets.materials.bronze}>
            <cylinderGeometry args={[0.52, 0.52, 0.14, 14]} />
          </mesh>
          <mesh position={[-5.15, 3.5, 1.24]} castShadow material={assets.materials.crimsonBanner}>
            <boxGeometry args={[0.72, 2.1, 0.08]} />
          </mesh>
          <mesh position={[5.15, 3.5, 1.24]} castShadow material={assets.materials.crimsonBanner}>
            <boxGeometry args={[0.72, 2.1, 0.08]} />
          </mesh>

          {/* Two Hebrew Sentinel Guards standing watch atop the Gate */}
          <HebrewSentinel position={[-3.3, 6.28, 0.2]} rotation={[0, 0, 0]} />
          <HebrewSentinel position={[3.3, 6.28, 0.2]} rotation={[0, 0, 0]} />
        </group>
      ))}
    </group>
  );
}
