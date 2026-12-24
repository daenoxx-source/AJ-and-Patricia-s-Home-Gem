import React from 'react';
import { getWorldTimeState } from './utils/worldClocks';

export default function App() {
  const time = getWorldTimeState();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-amber-950 text-amber-50 p-4">
      <h1 className="text-2xl font-bold mb-2">Cozy Beach House Sim</h1>
      <p className="text-sm text-amber-200 mb-4">
        Sydney: {time.sydneyTime} | Dumaguete: {time.dumagueteTime} ({time.isDaytime ? 'Sun' : 'Moon'})
      </p>
      <div id="game-container" className="w-full max-w-4xl aspect-video bg-stone-900 rounded-lg border-2 border-amber-700 flex items-center justify-center">
        <span className="text-stone-400 text-sm">Starter template ready for Phaser scenes!</span>
      </div>
    </div>
  );
}
