'use client';
import { useState } from 'react';
import Explorer from '@/components/Explorer';
import Studio from '@/components/Studio';

export default function Home() {
  const [mode, setMode] = useState<'explorer' | 'studio'>('studio');
  return (
    <main className="h-dvh flex flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b border-[#26333a] p-3">
        <h1 className="mr-auto text-lg font-semibold tracking-tight">Living Anatomy</h1>
        <button aria-pressed={mode === 'explorer'} onClick={() => setMode('explorer')}>3D explorer</button>
        <button aria-pressed={mode === 'studio'} onClick={() => setMode('studio')}>Camera studio</button>
      </header>
      {mode === 'explorer' ? <Explorer /> : <Studio />}
      <p className="p-2 text-xs opacity-60">Educational tool. It does not show your own internal anatomy. Models: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan (simplified).</p>
    </main>
  );
}
