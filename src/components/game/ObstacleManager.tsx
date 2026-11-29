'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGameStore } from '@/src/store/useGameStore';
import {
  COIN_BONUS,
  CollectibleType,
  ObstacleType,
  SCROLL_BONUS,
  checkAABBOverlap,
  generateSpawnWave,
  getCollectibleAABB,
  getCurveOffset,
  getObstacleAABB,
  getPlayerAABB,
} from '@/src/game/rules';
import { emitParticleBurst, liveTelemetry } from '@/src/game/liveState';
import { getProceduralTextures } from '@/src/game/textures';
import { gameAudio } from '@/src/game/audio';

const SUB_POOL_SIZE = 10;
const SCROLL_POOL_SIZE = 14;
const COIN_POOL_SIZE = 24;

interface ActiveObstacle {
  type: ObstacleType;
  poolIdx: number;
  laneX: number;
  z: number;
  variant: number;
  hit: boolean;
}

interface ActiveCollectible {
  type: CollectibleType;
  poolIdx: number;
  laneX: number;
  y: number;
  z: number;
  collected: boolean;
}

export function ObstacleManager() {
  const gameState = useGameStore((s) => s.gameState);
  const runId = useGameStore((s) => s.runId);
  const applyObstacleHit = useGameStore((s) => s.applyObstacleHit);

  const lowRefs = useRef<Array<THREE.Group | null>>([]);
  const highRefs = useRef<Array<THREE.Group | null>>([]);
  const towerRefs = useRef<Array<THREE.Group | null>>([]);
  const scrollRefs = useRef<Array<THREE.Group | null>>([]);
  const coinRefs = useRef<Array<THREE.Group | null>>([]);

  const activeObstaclesRef = useRef<ActiveObstacle[]>([]);
  const activeCollectiblesRef = useRef<ActiveCollectible[]>([]);
  const nextWaveDistRef = useRef(26);

  const textures = useMemo(() => getProceduralTextures(4), []);

  const materials = useMemo(() => {
    return {
      stone: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.ashlarMap,
        bumpMap: textures.ashlarBump,
        bumpScale: 0.05,
        roughness: 0.84,
        metalness: 0.04,
      }),
      lightStone: new THREE.MeshStandardMaterial({
        color: '#e6d3ad',
        roughness: 0.78,
        metalness: 0.05,
      }),
      cedar: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.woodMap,
        roughness: 0.74,
        metalness: 0.02,
      }),
      crimsonCloth: new THREE.MeshStandardMaterial({
        color: '#a33322',
        roughness: 0.85,
        metalness: 0.02,
      }),
      bronze: new THREE.MeshStandardMaterial({
        color: '#d69f3c',
        roughness: 0.25,
        metalness: 0.86,
      }),
      parchment: new THREE.MeshStandardMaterial({
        color: '#f7e7be',
        roughness: 0.75,
        metalness: 0.02,
        emissive: '#8f651d',
        emissiveIntensity: 0.28,
      }),
      goldAura: new THREE.MeshStandardMaterial({
        color: '#ffd666',
        emissive: '#ffb82e',
        emissiveIntensity: 1.4,
        roughness: 0.2,
        metalness: 0.85,
      }),
      shadow: new THREE.MeshBasicMaterial({
        map: textures.contactShadowMap,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    };
  }, [textures]);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  const spawnWaveAt = (spawnZ: number, distanceRefVal: number) => {
    const wave = generateSpawnWave(spawnZ, distanceRefVal);

    for (const obs of wave.obstacles) {
      const poolArr =
        obs.type === 'LOW_BARRIER'
          ? lowRefs.current
          : obs.type === 'HIGH_BEAM'
            ? highRefs.current
            : towerRefs.current;

      const usedIndices = new Set(
        activeObstaclesRef.current
          .filter((a) => a.type === obs.type)
          .map((a) => a.poolIdx)
      );
      let freeIdx = -1;
      for (let i = 0; i < SUB_POOL_SIZE; i++) {
        if (!usedIndices.has(i)) {
          freeIdx = i;
          break;
        }
      }
      if (freeIdx !== -1) {
        activeObstaclesRef.current.push({
          type: obs.type,
          poolIdx: freeIdx,
          laneX: obs.laneX,
          z: obs.z,
          variant: obs.variant,
          hit: false,
        });
        const grp = poolArr[freeIdx];
        if (grp) {
          grp.visible = true;
          grp.position.set(obs.laneX, 0, obs.z);
        }
      }
    }

    for (const item of wave.collectibles) {
      const poolArr =
        item.type === 'SCROLL' ? scrollRefs.current : coinRefs.current;
      const maxPool =
        item.type === 'SCROLL' ? SCROLL_POOL_SIZE : COIN_POOL_SIZE;
      const usedIndices = new Set(
        activeCollectiblesRef.current
          .filter((a) => a.type === item.type)
          .map((a) => a.poolIdx)
      );
      let freeIdx = -1;
      for (let i = 0; i < maxPool; i++) {
        if (!usedIndices.has(i)) {
          freeIdx = i;
          break;
        }
      }
      if (freeIdx !== -1) {
        activeCollectiblesRef.current.push({
          type: item.type,
          poolIdx: freeIdx,
          laneX: item.laneX,
          y: item.y,
          z: item.z,
          collected: false,
        });
        const grp = poolArr[freeIdx];
        if (grp) {
          grp.visible = true;
          grp.position.set(item.laneX, item.y, item.z);
        }
      }
    }
  };

  // Reset all pools and pre-seed opening waves cleanly when runId changes
  useEffect(() => {
    activeObstaclesRef.current = [];
    activeCollectiblesRef.current = [];
    nextWaveDistRef.current = 18;

    const hideAll = (arr: Array<THREE.Group | null>) => {
      for (let i = 0; i < arr.length; i++) {
        const g = arr[i];
        if (g) g.visible = false;
      }
    };
    hideAll(lowRefs.current);
    hideAll(highRefs.current);
    hideAll(towerRefs.current);
    hideAll(scrollRefs.current);
    hideAll(coinRefs.current);

    // Pre-seed 3 visible waves ahead while keeping 0..-38m clear for safe opening
    spawnWaveAt(-42, 0);
    spawnWaveAt(-70, 28);
    spawnWaveAt(-98, 56);
  }, [runId]);

  useFrame((state, rawDt) => {
    if (gameState !== 'PLAYING') return;
    if (liveTelemetry.hitstopTimer > 0) return;

    const dt = Math.min(rawDt, 0.05);
    const speed = liveTelemetry.speed;
    const t = state.clock.elapsedTime;

    // 1. Spawn new procedural wave when distance reaches threshold
    if (liveTelemetry.distance >= nextWaveDistRef.current) {
      spawnWaveAt(-112, liveTelemetry.distance);

      // Spacing tightens slightly with speed while keeping fair reaction time (>= 0.85s)
      const spacing = Math.max(19, 26 - (speed - 14.5) * 0.25);
      nextWaveDistRef.current = liveTelemetry.distance + spacing;
    }

    // 2. Player AABB for this frame
    const playerBox = getPlayerAABB(
      liveTelemetry.playerX,
      liveTelemetry.playerY,
      liveTelemetry.isSliding
    );

    // 3. Advance & collide active obstacles
    const obsList = activeObstaclesRef.current;
    const { curveX, curveY } = liveTelemetry;
    for (let i = obsList.length - 1; i >= 0; i--) {
      const obs = obsList[i];
      obs.z += speed * dt;

      const poolArr =
        obs.type === 'LOW_BARRIER'
          ? lowRefs.current
          : obs.type === 'HIGH_BEAM'
            ? highRefs.current
            : towerRefs.current;
      const grp = poolArr[obs.poolIdx];
      if (grp) {
        const offset = getCurveOffset(obs.z, curveX, curveY);
        grp.position.set(obs.laneX + offset.x, offset.y, obs.z);
      }

      // Check AABB collision only near z = 0
      if (
        !obs.hit &&
        liveTelemetry.invulnTimer <= 0 &&
        obs.z > -1.6 &&
        obs.z < 1.6
      ) {
        const obsBox = getObstacleAABB(obs);
        if (checkAABBOverlap(playerBox, obsBox)) {
          obs.hit = true;
          emitParticleBurst(obs.laneX, 0.9, 0, 0xd4a46a, 18, 6.0);
          applyObstacleHit();
        }
      }

      // Recycle off-screen obstacles behind camera
      if (obs.z > 14) {
        if (grp) grp.visible = false;
        obsList.splice(i, 1);
      }
    }

    // 4. Advance, animate & collect collectibles
    const colList = activeCollectiblesRef.current;
    for (let i = colList.length - 1; i >= 0; i--) {
      const col = colList[i];
      col.z += speed * dt;

      const poolArr =
        col.type === 'SCROLL' ? scrollRefs.current : coinRefs.current;
      const grp = poolArr[col.poolIdx];

      if (grp && !col.collected) {
        const bobY = col.y + Math.sin(t * 4.2 + col.poolIdx) * 0.14;
        const offset = getCurveOffset(col.z, curveX, curveY);
        grp.position.set(col.laneX + offset.x, bobY + offset.y, col.z);
        grp.rotation.y = t * 2.6 + col.poolIdx;
      }

      if (!col.collected && col.z > -1.3 && col.z < 1.3) {
        const colBox = getCollectibleAABB(col);
        if (checkAABBOverlap(playerBox, colBox)) {
          col.collected = true;
          if (grp) grp.visible = false;

          const isScroll = col.type === 'SCROLL';
          liveTelemetry.bonusPoints += isScroll ? SCROLL_BONUS : COIN_BONUS;
          liveTelemetry.collectiblesCount += 1;
          liveTelemetry.collectFlashTimer = 0.22;

          gameAudio.playCollect(isScroll);
          emitParticleBurst(
            col.laneX,
            col.y,
            0,
            isScroll ? 0xffd859 : 0xf4c542,
            isScroll ? 12 : 7,
            4.2
          );
        }
      }

      if (col.z > 14 || col.collected) {
        if (grp) grp.visible = false;
        colList.splice(i, 1);
      }
    }
  });

  const obsPoolIndices = useMemo(
    () => Array.from({ length: SUB_POOL_SIZE }, (_, i) => i),
    []
  );
  const scrollPoolIndices = useMemo(
    () => Array.from({ length: SCROLL_POOL_SIZE }, (_, i) => i),
    []
  );
  const coinPoolIndices = useMemo(
    () => Array.from({ length: COIN_POOL_SIZE }, (_, i) => i),
    []
  );

  return (
    <group name="ObstacleManager">
      {/* Pool 1: LOW_BARRIER (Carved Limestone Blocks + Mason's Sawhorse — JUMP OVER) */}
      {obsPoolIndices.map((idx) => (
        <group
          key={`low-${idx}`}
          ref={(el) => {
            lowRefs.current[idx] = el;
          }}
          visible={false}
        >
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.02, 0]}
            material={materials.shadow}
          >
            <planeGeometry args={[2.1, 1.3]} />
          </mesh>
          {/* Base Dressed Stone Blocks */}
          <mesh position={[-0.48, 0.28, 0]} castShadow receiveShadow material={materials.stone}>
            <boxGeometry args={[0.85, 0.56, 0.9]} />
          </mesh>
          <mesh position={[0.48, 0.28, 0]} castShadow receiveShadow material={materials.stone}>
            <boxGeometry args={[0.85, 0.56, 0.9]} />
          </mesh>
          {/* Top Limestone Lintel & Timber Warning Beam */}
          <mesh position={[0, 0.72, 0]} castShadow receiveShadow material={materials.lightStone}>
            <boxGeometry args={[1.65, 0.34, 0.68]} />
          </mesh>
          <mesh position={[0, 0.94, 0]} castShadow material={materials.cedar}>
            <boxGeometry args={[1.92, 0.14, 0.22]} />
          </mesh>
          {/* Crimson & Bronze Construction Warning Strip */}
          <mesh position={[0, 0.94, 0.12]} material={materials.crimsonCloth}>
            <boxGeometry args={[1.55, 0.11, 0.04]} />
          </mesh>
          <mesh position={[-0.78, 0.94, 0]} material={materials.bronze}>
            <boxGeometry args={[0.12, 0.18, 0.26]} />
          </mesh>
          <mesh position={[0.78, 0.94, 0]} material={materials.bronze}>
            <boxGeometry args={[0.12, 0.18, 0.26]} />
          </mesh>
        </group>
      ))}

      {/* Pool 2: HIGH_BEAM (Suspended Scaffolding Archway — SLIDE UNDER) */}
      {obsPoolIndices.map((idx) => (
        <group
          key={`high-${idx}`}
          ref={(el) => {
            highRefs.current[idx] = el;
          }}
          visible={false}
        >
          {/* Left & Right Upright Scaffolding Poles */}
          <mesh position={[-0.95, 1.4, 0]} castShadow material={materials.cedar}>
            <cylinderGeometry args={[0.09, 0.11, 2.8, 8]} />
          </mesh>
          <mesh position={[0.95, 1.4, 0]} castShadow material={materials.cedar}>
            <cylinderGeometry args={[0.09, 0.11, 2.8, 8]} />
          </mesh>
          {/* Stone Footing Plinths */}
          <mesh position={[-0.95, 0.18, 0]} castShadow material={materials.lightStone}>
            <boxGeometry args={[0.36, 0.36, 0.36]} />
          </mesh>
          <mesh position={[0.95, 0.18, 0]} castShadow material={materials.lightStone}>
            <boxGeometry args={[0.36, 0.36, 0.36]} />
          </mesh>
          {/* Heavy Suspended Overhead Cedar Beam (Bottom = 0.98m, clearly open beneath!) */}
          <mesh position={[0, 1.42, 0]} castShadow receiveShadow material={materials.cedar}>
            <boxGeometry args={[2.18, 0.86, 0.72]} />
          </mesh>
          <mesh position={[0, 2.35, 0]} castShadow material={materials.stone}>
            <boxGeometry args={[2.0, 0.75, 0.56]} />
          </mesh>
          {/* Crimson Builder Pennant & Bronze Clamps signaling Slide */}
          <mesh position={[0, 1.38, 0.38]} material={materials.crimsonCloth}>
            <boxGeometry args={[1.65, 0.54, 0.04]} />
          </mesh>
          <mesh position={[-0.95, 1.42, 0]} material={materials.bronze}>
            <cylinderGeometry args={[0.13, 0.13, 0.25, 10]} />
          </mesh>
          <mesh position={[0.95, 1.42, 0]} material={materials.bronze}>
            <cylinderGeometry args={[0.13, 0.13, 0.25, 10]} />
          </mesh>
        </group>
      ))}

      {/* Pool 3: TALL_TOWER (Impassable Siege / Hoist Tower — SWITCH LANE) */}
      {obsPoolIndices.map((idx) => (
        <group
          key={`tower-${idx}`}
          ref={(el) => {
            towerRefs.current[idx] = el;
          }}
          visible={false}
        >
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.02, 0]}
            material={materials.shadow}
          >
            <planeGeometry args={[2.2, 1.8]} />
          </mesh>
          {/* Solid Stone Base Plinth */}
          <mesh position={[0, 0.55, 0]} castShadow receiveShadow material={materials.stone}>
            <boxGeometry args={[1.82, 1.1, 1.36]} />
          </mesh>
          {/* Timber Frame Hoist Body */}
          <mesh position={[0, 1.85, 0]} castShadow receiveShadow material={materials.cedar}>
            <boxGeometry args={[1.56, 1.5, 1.18]} />
          </mesh>
          {/* Upper Stone Cargo & Cap */}
          <mesh position={[0, 2.85, 0]} castShadow material={materials.lightStone}>
            <boxGeometry args={[1.72, 0.55, 1.28]} />
          </mesh>
          {/* Crimson Shield Banner + Bronze Reinforcement Bands */}
          <mesh position={[0, 1.85, 0.61]} material={materials.crimsonCloth}>
            <boxGeometry args={[1.05, 1.1, 0.05]} />
          </mesh>
          <mesh position={[0, 1.12, 0]} material={materials.bronze}>
            <boxGeometry args={[1.88, 0.12, 1.42]} />
          </mesh>
          <mesh position={[0, 2.58, 0]} material={materials.bronze}>
            <boxGeometry args={[1.76, 0.12, 1.32]} />
          </mesh>
        </group>
      ))}

      {/* Collectible Pool 1: Golden Scrolls (Pergaminhos Dourados) */}
      {scrollPoolIndices.map((idx) => (
        <group
          key={`scroll-${idx}`}
          ref={(el) => {
            scrollRefs.current[idx] = el;
          }}
          visible={false}
        >
          {/* Parchment Roll */}
          <mesh rotation={[0, 0, Math.PI / 6]} castShadow material={materials.parchment}>
            <cylinderGeometry args={[0.16, 0.16, 0.68, 12]} />
          </mesh>
          {/* Golden End Knobs */}
          <mesh position={[0.19, 0.32, 0]} rotation={[0, 0, Math.PI / 6]} material={materials.goldAura}>
            <cylinderGeometry args={[0.06, 0.06, 0.14, 10]} />
          </mesh>
          <mesh position={[-0.19, -0.32, 0]} rotation={[0, 0, Math.PI / 6]} material={materials.goldAura}>
            <cylinderGeometry args={[0.06, 0.06, 0.14, 10]} />
          </mesh>
          {/* Crimson Ribbon Tie */}
          <mesh rotation={[0, 0, Math.PI / 6]} material={materials.crimsonCloth}>
            <cylinderGeometry args={[0.175, 0.175, 0.12, 12]} />
          </mesh>
          {/* Floating Halo Ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.goldAura}>
            <torusGeometry args={[0.42, 0.025, 8, 20]} />
          </mesh>
        </group>
      ))}

      {/* Collectible Pool 2: Ancient Judean Gold/Bronze Shekel Coins */}
      {coinPoolIndices.map((idx) => (
        <group
          key={`coin-${idx}`}
          ref={(el) => {
            coinRefs.current[idx] = el;
          }}
          visible={false}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow material={materials.goldAura}>
            <cylinderGeometry args={[0.3, 0.3, 0.07, 16]} />
          </mesh>
          <mesh material={materials.bronze}>
            <torusGeometry args={[0.25, 0.035, 8, 16]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
