'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

export type NeemiasMotion = 'Idle' | 'Run' | 'Jump' | 'Fall' | 'Land' | 'Slide';

interface NeemiasGLBProps {
  url: string;
  motionRef: React.MutableRefObject<NeemiasMotion>;
}

/**
 * GLB character adapter. Animation clips are resolved by semantic name, so
 * exporters may use names such as "mixamo|Run" or "Armature|Idle".
 */
export function NeemiasGLB({ url, motionRef }: NeemiasGLBProps) {
  const gltf = useGLTF(url);
  const scene = useMemo(() => cloneSkinned(gltf.scene), [gltf.scene]);
  const { actions, names, mixer } = useAnimations(gltf.animations, scene);
  const activeAction = useRef<THREE.AnimationAction | null>(null);
  const activeName = useRef<string | null>(null);

  useEffect(() => {
    const bounds = new THREE.Box3().setFromObject(scene);
    const size = bounds.getSize(new THREE.Vector3());
    const height = Math.max(size.y, 0.001);
    const scale = 1.9 / height;
    scene.scale.setScalar(scale);
    scene.position.y -= bounds.min.y * scale;
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => {
            if ('roughness' in material && material.roughness < 0.18) {
              material.roughness = 0.18;
            }
          });
        }
      }
    });
  }, [scene]);

  useEffect(() => {
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer]);

  useFrame(() => {
    const requested = motionRef.current;
    const normalized = requested.toLowerCase();
    const candidates = {
      Idle: ['idle', 'stand', 'breath'],
      Run: ['run', 'running', 'jog', 'sprint', 'walk'],
      Jump: ['jump', 'takeoff'],
      Fall: ['fall', 'airborne', 'inair'],
      Land: ['land', 'landing'],
      Slide: ['slide', 'sliding', 'crouch'],
    }[requested];

    const clipName =
      names.find((name) => name.toLowerCase() === normalized) ??
      names.find((name) => candidates.some((candidate) => name.toLowerCase().includes(candidate))) ??
      names.find((name) => name.toLowerCase().includes('run')) ??
      names[0];

    if (clipName && clipName !== activeName.current) {
      const nextAction = actions[clipName];
      if (nextAction) {
        nextAction.reset();
        nextAction.enabled = true;
        nextAction.setLoop(
          requested === 'Land' ? THREE.LoopOnce : THREE.LoopRepeat,
          requested === 'Land' ? 1 : Infinity
        );
        nextAction.clampWhenFinished = requested === 'Land';
        nextAction.fadeIn(0.18).play();
        activeAction.current?.fadeOut(0.18);
        activeAction.current = nextAction;
        activeName.current = clipName;
      }
    }
  });

  return <primitive object={scene} />;
}
