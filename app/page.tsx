'use client';

import React, { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useGameStore } from '@/src/store/useGameStore';
import { GameHUD } from '@/src/components/ui/GameHUD';

const GameCanvas = dynamic(
  () => import('@/src/components/game/GameCanvas').then((mod) => mod.GameCanvas),
  { ssr: false }
);

export default function HomePage() {
  const hydrateHighScore = useGameStore((s) => s.hydrateHighScore);
  const startGame = useGameStore((s) => s.startGame);

  useEffect(() => {
    hydrateHighScore();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        startGame();
      }
    }
  }, [hydrateHighScore, startGame]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#1a130d]">
      <GameCanvas />
      <GameHUD />
    </main>
  );
}
