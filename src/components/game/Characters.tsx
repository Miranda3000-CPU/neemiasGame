'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGameStore } from '@/src/store/useGameStore';
import { liveTelemetry } from '@/src/game/liveState';
import { getProceduralTextures } from '@/src/game/textures';

interface BuilderProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  variant?: 0 | 1 | 2;
  phaseOffset?: number;
}

const BUILDER_TUNIC_COLORS = ['#c2a882', '#a6634b', '#b8894c'] as const;

/**
 * Construtor Judeu (NPC Trabalhando nas Laterais do Muro)
 * Túnica curta sem mangas em tons de terracota/ocre/bege, corda na cintura,
 * faixa na cabeça e braço direito com martelo/trolha batendo no ritmo de uma senoide.
 */
export function JewishBuilder({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  variant = 0,
  phaseOffset = 0,
}: BuilderProps) {
  const rightArmRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const gameState = useGameStore((s) => s.gameState);

  const materials = useMemo(() => {
    return {
      skin: new THREE.MeshStandardMaterial({
        color: '#b87b56',
        roughness: 0.76,
        metalness: 0.02,
      }),
      hair: new THREE.MeshStandardMaterial({
        color: '#2a1b12',
        roughness: 0.9,
      }),
      tunic: new THREE.MeshStandardMaterial({
        color: BUILDER_TUNIC_COLORS[variant],
        roughness: 0.88,
        metalness: 0.01,
      }),
      rope: new THREE.MeshStandardMaterial({
        color: '#8e734c',
        roughness: 0.92,
      }),
      headband: new THREE.MeshStandardMaterial({
        color: '#d4c2a3',
        roughness: 0.85,
      }),
      wood: new THREE.MeshStandardMaterial({
        color: '#6b4226',
        roughness: 0.78,
      }),
      iron: new THREE.MeshStandardMaterial({
        color: '#6c7075',
        roughness: 0.38,
        metalness: 0.75,
      }),
      leather: new THREE.MeshStandardMaterial({
        color: '#4a2c18',
        roughness: 0.65,
      }),
    };
  }, [variant]);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  useFrame((state) => {
    if (gameState === 'PAUSED' || gameState === 'GAME_OVER') return;
    const t = state.clock.elapsedTime;
    const swing = Math.sin(t * 5.2 + phaseOffset);
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = -0.85 + swing * 0.65;
    }
    if (torsoRef.current) {
      torsoRef.current.rotation.x = 0.14 + Math.max(0, swing) * 0.08;
    }
  });

  return (
    <group position={position} rotation={rotation}>
      {/* Legs + Sandals */}
      <group position={[-0.11, 0.42, 0]}>
        <mesh position={[0, -0.18, 0]} castShadow receiveShadow material={materials.skin}>
          <capsuleGeometry args={[0.068, 0.34, 5, 8]} />
        </mesh>
        <mesh position={[0, -0.39, 0.03]} castShadow receiveShadow material={materials.leather}>
          <boxGeometry args={[0.12, 0.05, 0.2]} />
        </mesh>
      </group>
      <group position={[0.11, 0.42, 0]}>
        <mesh position={[0, -0.18, 0]} castShadow receiveShadow material={materials.skin}>
          <capsuleGeometry args={[0.068, 0.34, 5, 8]} />
        </mesh>
        <mesh position={[0, -0.39, 0.03]} castShadow receiveShadow material={materials.leather}>
          <boxGeometry args={[0.12, 0.05, 0.2]} />
        </mesh>
      </group>

      {/* Lower Tunic Skirt */}
      <mesh position={[0, 0.68, 0]} castShadow receiveShadow material={materials.tunic}>
        <cylinderGeometry args={[0.2, 0.24, 0.34, 10]} />
      </mesh>

      {/* Torso */}
      <group ref={torsoRef} position={[0, 0.98, 0]}>
        <mesh castShadow receiveShadow material={materials.tunic}>
          <cylinderGeometry args={[0.22, 0.19, 0.48, 10]} />
        </mesh>
        {/* Rope Belt */}
        <mesh
          position={[0, -0.16, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
          material={materials.rope}
        >
          <torusGeometry args={[0.205, 0.032, 6, 14]} />
        </mesh>

        {/* Left Arm (steadying stone) */}
        <group position={[-0.27, 0.14, 0.06]} rotation={[-0.55, 0, 0.14]}>
          <mesh position={[0, -0.18, 0]} castShadow receiveShadow material={materials.skin}>
            <capsuleGeometry args={[0.055, 0.32, 5, 8]} />
          </mesh>
        </group>

        {/* Right Arm + Hammer / Trowel */}
        <group ref={rightArmRef} position={[0.27, 0.16, 0.04]}>
          <mesh position={[0, -0.18, 0]} castShadow receiveShadow material={materials.skin}>
            <capsuleGeometry args={[0.058, 0.32, 5, 8]} />
          </mesh>
          <group position={[0, -0.36, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh castShadow material={materials.wood}>
              <cylinderGeometry args={[0.018, 0.02, 0.28, 6]} />
            </mesh>
            <mesh position={[0, 0.14, 0]} rotation={[0, 0, Math.PI / 2]} castShadow material={materials.iron}>
              <boxGeometry args={[0.07, 0.15, 0.06]} />
            </mesh>
          </group>
        </group>

        {/* Head + Simple Headband */}
        <group position={[0, 0.38, 0]}>
          <mesh castShadow receiveShadow material={materials.skin}>
            <dodecahedronGeometry args={[0.155, 1]} />
          </mesh>
          <mesh position={[0, -0.06, 0.07]} castShadow material={materials.hair}>
            <sphereGeometry args={[0.115, 8, 8]} />
          </mesh>
          <mesh
            position={[0, 0.07, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
            material={materials.headband}
          >
            <torusGeometry args={[0.152, 0.028, 6, 14]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

interface SentinelProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
}

/**
 * Guarda Sentinela Hebreu (NPCs de Vigia nos Portões e Torres)
 * Túnica marrom-escura (#4f3b2b), peitoral de couro rígido com ombreiras,
 * elmo cônico de bronze (#7d6340), braçadeiras metálicas, escudo redondo e lança longa.
 */
export function HebrewSentinel({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}: SentinelProps) {
  const headRef = useRef<THREE.Group>(null);
  const gameState = useGameStore((s) => s.gameState);

  const materials = useMemo(() => {
    return {
      skin: new THREE.MeshStandardMaterial({
        color: '#b87b56',
        roughness: 0.75,
        metalness: 0.02,
      }),
      beard: new THREE.MeshStandardMaterial({
        color: '#2a1b12',
        roughness: 0.9,
      }),
      tunic: new THREE.MeshStandardMaterial({
        color: '#4f3b2b',
        roughness: 0.86,
      }),
      leatherArmor: new THREE.MeshStandardMaterial({
        color: '#3a2718',
        roughness: 0.56,
        metalness: 0.08,
      }),
      bronze: new THREE.MeshStandardMaterial({
        color: '#7d6340',
        roughness: 0.34,
        metalness: 0.78,
      }),
      steel: new THREE.MeshStandardMaterial({
        color: '#8c9298',
        roughness: 0.28,
        metalness: 0.82,
      }),
      wood: new THREE.MeshStandardMaterial({
        color: '#5c3a1e',
        roughness: 0.76,
      }),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  useFrame((state) => {
    if (gameState === 'PAUSED') return;
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.9 + position[0]) * 0.22;
    }
  });

  return (
    <group position={position} rotation={rotation}>
      {/* Legs + Greaves */}
      <group position={[-0.12, 0.46, 0]}>
        <mesh position={[0, -0.2, 0]} castShadow receiveShadow material={materials.tunic}>
          <capsuleGeometry args={[0.078, 0.38, 5, 8]} />
        </mesh>
        <mesh position={[0, -0.42, 0.04]} castShadow material={materials.leatherArmor}>
          <boxGeometry args={[0.13, 0.06, 0.22]} />
        </mesh>
      </group>
      <group position={[0.12, 0.46, 0]}>
        <mesh position={[0, -0.2, 0]} castShadow receiveShadow material={materials.tunic}>
          <capsuleGeometry args={[0.078, 0.38, 5, 8]} />
        </mesh>
        <mesh position={[0, -0.42, 0.04]} castShadow material={materials.leatherArmor}>
          <boxGeometry args={[0.13, 0.06, 0.22]} />
        </mesh>
      </group>

      {/* Tunic Skirt */}
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow material={materials.tunic}>
        <cylinderGeometry args={[0.22, 0.26, 0.36, 10]} />
      </mesh>

      {/* Torso + Rigid Leather Cuirass & Pauldrons */}
      <group position={[0, 1.08, 0]}>
        <mesh castShadow receiveShadow material={materials.tunic}>
          <cylinderGeometry args={[0.24, 0.21, 0.52, 10]} />
        </mesh>
        <mesh position={[0, 0.02, 0]} castShadow receiveShadow material={materials.leatherArmor}>
          <cylinderGeometry args={[0.255, 0.225, 0.42, 10]} />
        </mesh>
        {/* Shoulder Pauldrons */}
        <mesh position={[-0.27, 0.2, 0]} rotation={[0, 0, 0.35]} castShadow material={materials.leatherArmor}>
          <sphereGeometry args={[0.125, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
        </mesh>
        <mesh position={[0.27, 0.2, 0]} rotation={[0, 0, -0.35]} castShadow material={materials.leatherArmor}>
          <sphereGeometry args={[0.125, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
        </mesh>

        {/* Left Arm + Metal Bracer + Round Shield */}
        <group position={[-0.31, 0.14, 0.06]} rotation={[-0.3, 0, 0.15]}>
          <mesh position={[0, -0.16, 0]} castShadow material={materials.skin}>
            <capsuleGeometry args={[0.06, 0.28, 5, 8]} />
          </mesh>
          <mesh position={[0, -0.22, 0]} castShadow material={materials.bronze}>
            <cylinderGeometry args={[0.068, 0.062, 0.16, 8]} />
          </mesh>
          {/* Round Bronze-rimmed Shield */}
          <group position={[-0.08, -0.18, 0.14]} rotation={[0, -0.35, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow material={materials.leatherArmor}>
              <cylinderGeometry args={[0.34, 0.34, 0.05, 16]} />
            </mesh>
            <mesh rotation={[0, Math.PI / 2, 0]} castShadow material={materials.bronze}>
              <torusGeometry args={[0.33, 0.028, 6, 16]} />
            </mesh>
            <mesh position={[-0.03, 0, 0]} castShadow material={materials.bronze}>
              <sphereGeometry args={[0.08, 8, 8]} />
            </mesh>
          </group>
        </group>

        {/* Right Arm + Metal Bracer + Long Vertical Spear */}
        <group position={[0.31, 0.14, 0.08]} rotation={[-0.45, 0, -0.1]}>
          <mesh position={[0, -0.16, 0]} castShadow material={materials.skin}>
            <capsuleGeometry args={[0.06, 0.28, 5, 8]} />
          </mesh>
          <mesh position={[0, -0.22, 0]} castShadow material={materials.bronze}>
            <cylinderGeometry args={[0.068, 0.062, 0.16, 8]} />
          </mesh>
          {/* Long Vertical Spear */}
          <group position={[0.04, -0.1, 0.16]} rotation={[0.45, 0, 0]}>
            <mesh position={[0, 0.35, 0]} castShadow material={materials.wood}>
              <cylinderGeometry args={[0.024, 0.026, 2.35, 8]} />
            </mesh>
            <mesh position={[0, 1.62, 0]} castShadow material={materials.steel}>
              <coneGeometry args={[0.058, 0.26, 6]} />
            </mesh>
          </group>
        </group>

        {/* Head + Conical Bronze Helmet */}
        <group ref={headRef} position={[0, 0.42, 0]}>
          <mesh castShadow receiveShadow material={materials.skin}>
            <dodecahedronGeometry args={[0.16, 1]} />
          </mesh>
          <mesh position={[0, -0.06, 0.08]} castShadow material={materials.beard}>
            <sphereGeometry args={[0.12, 8, 8]} />
          </mesh>
          {/* Conical Bronze Helmet */}
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow material={materials.bronze}>
            <coneGeometry args={[0.185, 0.28, 12]} />
          </mesh>
          <mesh
            position={[0, 0.03, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
            material={materials.bronze}
          >
            <torusGeometry args={[0.175, 0.025, 6, 14]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * Sabotador / Soldado de Sambalate (Inimigo Perseguidor)
 * Altura 2.05m, manto longo vermelho-carmesim escuro (#6e1e24) sobre túnica preta (#1f1c1c),
 * turbante escuro com detalhes dourados, cinto ornamentado, espada curva na mão,
 * tronco inclinado para frente (rotation.x = 0.28) e passadas largas e rápidas.
 */
export function SaboteurRunner() {
  const gameState = useGameStore((s) => s.gameState);
  const runId = useGameStore((s) => s.runId);

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftShinRef = useRef<THREE.Group>(null);
  const rightShinRef = useRef<THREE.Group>(null);

  const posXRef = useRef(0);
  const posZRef = useRef(2.2);
  const strideRef = useRef(0);
  const textures = useMemo(() => getProceduralTextures(4), []);

  const materials = useMemo(() => {
    return {
      skin: new THREE.MeshStandardMaterial({
        color: '#a86b48',
        roughness: 0.74,
        metalness: 0.02,
      }),
      beard: new THREE.MeshStandardMaterial({
        color: '#18110c',
        roughness: 0.92,
      }),
      blackTunic: new THREE.MeshStandardMaterial({
        color: '#1f1c1c',
        roughness: 0.85,
        metalness: 0.04,
      }),
      crimsonMantle: new THREE.MeshStandardMaterial({
        color: '#6e1e24',
        roughness: 0.8,
        metalness: 0.04,
      }),
      darkTurban: new THREE.MeshStandardMaterial({
        color: '#231c1e',
        roughness: 0.82,
      }),
      gold: new THREE.MeshStandardMaterial({
        color: '#c99b3b',
        roughness: 0.26,
        metalness: 0.86,
      }),
      leather: new THREE.MeshStandardMaterial({
        color: '#321e12',
        roughness: 0.52,
        metalness: 0.1,
      }),
      blade: new THREE.MeshStandardMaterial({
        color: '#b4bac2',
        roughness: 0.22,
        metalness: 0.9,
      }),
      shadow: new THREE.MeshBasicMaterial({
        map: textures.contactShadowMap,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    };
  }, [textures]);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  useEffect(() => {
    posXRef.current = 0;
    posZRef.current = 2.2;
    strideRef.current = 0;
    if (rootRef.current) {
      rootRef.current.position.set(0, 0, 2.2);
      rootRef.current.visible = false;
    }
  }, [runId]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;

    if (gameState === 'MENU') {
      root.visible = false;
      return;
    }

    if (gameState === 'PAUSED') return;

    if (gameState === 'GAME_OVER') {
      // Lunge close to Neemias when caught
      posZRef.current = THREE.MathUtils.damp(posZRef.current, 0.78, 12, dt);
      posXRef.current = THREE.MathUtils.lerp(posXRef.current, liveTelemetry.playerX, 1 - Math.exp(-12 * dt));
      root.position.set(posXRef.current, 0, posZRef.current);
      root.visible = true;
      return;
    }

    if (liveTelemetry.hitstopTimer > 0) return;

    // Determine pursuit target Z
    let targetZ = 9.5;
    if (liveTelemetry.isPursued) {
      targetZ = 1.8;
    } else if (liveTelemetry.introPursuitTimer > 0) {
      targetZ = 2.2;
    }

    const zDamp = liveTelemetry.isPursued || liveTelemetry.introPursuitTimer > 0 ? 5.5 : 3.2;
    posZRef.current = THREE.MathUtils.damp(posZRef.current, targetZ, zDamp, dt);

    // Follow player's lane with a slight lerp delay
    posXRef.current = THREE.MathUtils.lerp(
      posXRef.current,
      liveTelemetry.playerX,
      1 - Math.exp(-5.8 * dt)
    );

    if (posZRef.current > 8.6 && !liveTelemetry.isPursued && liveTelemetry.introPursuitTimer <= 0) {
      root.visible = false;
      return;
    }

    root.visible = true;
    root.position.set(posXRef.current, 0, posZRef.current);

    // Fast, wide pursuit stride
    const speed = Math.max(14.5, liveTelemetry.speed);
    strideRef.current += speed * dt * 0.78;
    const p = strideRef.current;

    body.position.y = Math.abs(Math.sin(p)) * 0.13;
    if (torsoRef.current) {
      torsoRef.current.rotation.set(0.28, Math.sin(p) * 0.1, 0);
    }

    const legSwing = Math.sin(p) * 1.12;
    const armSwing = Math.sin(p) * 0.95;

    if (leftArmRef.current) leftArmRef.current.rotation.set(-armSwing, 0, 0.16);
    if (rightArmRef.current) rightArmRef.current.rotation.set(armSwing - 0.35, 0, -0.18);
    if (leftLegRef.current) leftLegRef.current.rotation.set(legSwing, 0, 0);
    if (rightLegRef.current) rightLegRef.current.rotation.set(-legSwing, 0, 0);
    if (leftShinRef.current) {
      leftShinRef.current.rotation.set(Math.max(0.08, -Math.cos(p) * 0.9 + 0.35), 0, 0);
    }
    if (rightShinRef.current) {
      rightShinRef.current.rotation.set(Math.max(0.08, Math.cos(p) * 0.9 + 0.35), 0, 0);
    }
  });

  return (
    <group ref={rootRef} name="SaboteurRunner" visible={false}>
      {/* Contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} material={materials.shadow}>
        <circleGeometry args={[0.76, 20]} />
      </mesh>

      {/* Scaled to 2.05m total height (1.9m base * 1.08 = 2.052m), facing -Z */}
      <group ref={bodyRef} rotation={[0, Math.PI, 0]} scale={[1.06, 1.08, 1.06]}>
        {/* Pelvis & Black Tunic Skirt */}
        <group position={[0, 0.84, 0]}>
          <mesh castShadow receiveShadow material={materials.blackTunic}>
            <cylinderGeometry args={[0.24, 0.3, 0.36, 12]} />
          </mesh>

          {/* Left Leg */}
          <group ref={leftLegRef} position={[-0.13, -0.04, 0]}>
            <mesh position={[0, -0.2, 0]} castShadow material={materials.blackTunic}>
              <capsuleGeometry args={[0.095, 0.24, 6, 10]} />
            </mesh>
            <group ref={leftShinRef} position={[0, -0.38, 0]}>
              <mesh position={[0, -0.18, 0]} castShadow material={materials.skin}>
                <capsuleGeometry args={[0.075, 0.24, 6, 10]} />
              </mesh>
              <mesh position={[0, -0.38, 0.04]} castShadow material={materials.leather}>
                <boxGeometry args={[0.14, 0.07, 0.24]} />
              </mesh>
            </group>
          </group>

          {/* Right Leg */}
          <group ref={rightLegRef} position={[0.13, -0.04, 0]}>
            <mesh position={[0, -0.2, 0]} castShadow material={materials.blackTunic}>
              <capsuleGeometry args={[0.095, 0.24, 6, 10]} />
            </mesh>
            <group ref={rightShinRef} position={[0, -0.38, 0]}>
              <mesh position={[0, -0.18, 0]} castShadow material={materials.skin}>
                <capsuleGeometry args={[0.075, 0.24, 6, 10]} />
              </mesh>
              <mesh position={[0, -0.38, 0.04]} castShadow material={materials.leather}>
                <boxGeometry args={[0.14, 0.07, 0.24]} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Torso + Long Dark Crimson Mantle + Ornate Belt */}
        <group ref={torsoRef} position={[0, 1.18, 0]} rotation={[0.28, 0, 0]}>
          {/* Black Tunic */}
          <mesh castShadow receiveShadow material={materials.blackTunic}>
            <cylinderGeometry args={[0.26, 0.23, 0.58, 12]} />
          </mesh>

          {/* Long Dark Crimson Mantle Draped over Shoulders & Back */}
          <mesh position={[0, 0.08, -0.18]} rotation={[0.18, 0, 0]} castShadow receiveShadow material={materials.crimsonMantle}>
            <boxGeometry args={[0.56, 0.96, 0.08]} />
          </mesh>
          <mesh position={[0, 0.24, 0]} rotation={[0.1, 0, 0]} castShadow material={materials.crimsonMantle}>
            <cylinderGeometry args={[0.29, 0.31, 0.18, 12]} />
          </mesh>

          {/* Ornate Belt + Gold Medallions */}
          <mesh position={[0, -0.22, 0]} castShadow material={materials.leather}>
            <cylinderGeometry args={[0.245, 0.245, 0.11, 12]} />
          </mesh>
          <mesh position={[0, -0.22, 0.24]} castShadow material={materials.gold}>
            <boxGeometry args={[0.13, 0.09, 0.04]} />
          </mesh>
          <mesh position={[-0.16, -0.22, 0.18]} material={materials.gold}>
            <sphereGeometry args={[0.032, 8, 8]} />
          </mesh>
          <mesh position={[0.16, -0.22, 0.18]} material={materials.gold}>
            <sphereGeometry args={[0.032, 8, 8]} />
          </mesh>

          {/* Left Arm */}
          <group ref={leftArmRef} position={[-0.31, 0.2, 0]}>
            <mesh position={[0, -0.18, 0]} castShadow material={materials.blackTunic}>
              <capsuleGeometry args={[0.075, 0.26, 6, 10]} />
            </mesh>
            <mesh position={[0, -0.4, 0.05]} castShadow material={materials.skin}>
              <capsuleGeometry args={[0.058, 0.22, 6, 10]} />
            </mesh>
          </group>

          {/* Right Arm + Curved Sword / Dagger */}
          <group ref={rightArmRef} position={[0.31, 0.2, 0]}>
            <mesh position={[0, -0.18, 0]} castShadow material={materials.blackTunic}>
              <capsuleGeometry args={[0.075, 0.26, 6, 10]} />
            </mesh>
            <mesh position={[0, -0.4, 0.06]} castShadow material={materials.skin}>
              <capsuleGeometry args={[0.058, 0.22, 6, 10]} />
            </mesh>
            {/* Curved Sword / Dagger */}
            <group position={[0, -0.54, 0.14]} rotation={[1.15, 0, 0]}>
              <mesh castShadow material={materials.gold}>
                <cylinderGeometry args={[0.022, 0.022, 0.16, 6]} />
              </mesh>
              <mesh position={[0, 0.07, 0]} material={materials.gold}>
                <boxGeometry args={[0.12, 0.025, 0.035]} />
              </mesh>
              <mesh position={[0, 0.28, 0.02]} rotation={[0.16, 0, 0]} castShadow material={materials.blade}>
                <boxGeometry args={[0.025, 0.42, 0.065]} />
              </mesh>
            </group>
          </group>

          {/* Head + Dark Turban with Gold Accents */}
          <group position={[0, 0.44, 0]}>
            <mesh position={[0, 0.06, 0]} castShadow receiveShadow material={materials.skin}>
              <dodecahedronGeometry args={[0.175, 1]} />
            </mesh>
            <mesh position={[0, -0.04, 0.09]} castShadow material={materials.beard}>
              <coneGeometry args={[0.12, 0.18, 8]} />
            </mesh>
            {/* Dark Turban */}
            <mesh position={[0, 0.14, 0]} castShadow material={materials.darkTurban}>
              <cylinderGeometry args={[0.19, 0.18, 0.18, 12]} />
            </mesh>
            <mesh
              position={[0, 0.15, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
              material={materials.darkTurban}
            >
              <torusGeometry args={[0.18, 0.05, 8, 16]} />
            </mesh>
            <mesh
              position={[0, 0.12, 0]}
              rotation={[Math.PI / 2 - 0.12, 0, 0]}
              castShadow
              material={materials.gold}
            >
              <torusGeometry args={[0.195, 0.02, 6, 16]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
