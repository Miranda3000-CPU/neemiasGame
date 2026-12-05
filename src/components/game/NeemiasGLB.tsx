'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

export type NeemiasMotion = 'Idle' | 'Run' | 'Jump' | 'Fall' | 'Land' | 'Slide';

interface NeemiasGLBProps {
  url: string;
  motionRef: React.MutableRefObject<NeemiasMotion>;
  onReady?: () => void;
}

function NeemiasScene({ gltf, motionRef }: { gltf: GLTF; motionRef: React.MutableRefObject<NeemiasMotion> }) {
  const scene = useMemo(() => cloneSkinned(gltf.scene), [gltf.scene]);
  const { actions, names } = useAnimations(gltf.animations, scene);
  const activeAction = useRef<THREE.AnimationAction | null>(null);
  const activeName = useRef<string | null>(null);

  useEffect(() => {
    const bounds = new THREE.Box3().setFromObject(scene);
    const size = bounds.getSize(new THREE.Vector3());
    const scale = 1.9 / Math.max(size.y, 0.001);
    scene.scale.setScalar(scale);
    scene.position.y -= bounds.min.y * scale;
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  }, [scene]);

  useEffect(() => () => {
    Object.values(actions).forEach((action) => action?.stop());
  }, [actions]);

  useFrame(() => {
    const requested = motionRef.current;
    const candidates = {
      Idle: ['idle', 'stand', 'breath'],
      Run: ['run', 'running', 'jog', 'sprint', 'walk'],
      Jump: ['jump', 'takeoff'],
      Fall: ['fall', 'airborne', 'inair'],
      Land: ['land', 'landing'],
      Slide: ['slide', 'sliding', 'crouch'],
    }[requested];
    const clipName =
      names.find((name) => name.toLowerCase() === requested.toLowerCase()) ??
      names.find((name) => candidates.some((candidate) => name.toLowerCase().includes(candidate))) ??
      names.find((name) => name.toLowerCase().includes('run')) ??
      names[0];

    if (clipName && clipName !== activeName.current) {
      const nextAction = actions[clipName];
      if (nextAction) {
        nextAction.reset();
        nextAction.enabled = true;
        nextAction.setLoop(requested === 'Land' ? THREE.LoopOnce : THREE.LoopRepeat, requested === 'Land' ? 1 : Infinity);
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

export function NeemiasGLB({ url, motionRef, onReady }: NeemiasGLBProps) {
  const [gltf, setGltf] = useState<GLTF | null>(null);
  const onReadyRef = useRef(onReady);
  useEffect(() => { onReadyRef.current = onReady; }, [onReady]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Neemias asset request failed: ${response.status}`);
      const compressed = await response.arrayBuffer();
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('This browser does not support gzip decompression for the character asset.');
      }
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
      const binary = await new Response(stream).arrayBuffer();
      const loader = new GLTFLoader();
      const parsed = await loader.parseAsync(binary, '/models/');
      if (!cancelled) {
        setGltf(parsed);
        onReadyRef.current?.();
      }
    };
    load().catch((error) => console.error('[NeemiasGLB] Failed to load model; using procedural fallback.', error));
    return () => { cancelled = true; };
  }, [url]);

  return gltf ? <NeemiasScene gltf={gltf} motionRef={motionRef} /> : null;
}
