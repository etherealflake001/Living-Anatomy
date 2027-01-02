'use client';
import { useState } from 'react';
import Explorer from '@/components/Explorer';
import Studio from '@/components/Studio';
export default function Home() {
 const [mode,setMode]=useState<'explorer'|'studio'>('studio');
 return <main className="app-shell">
  <header className="topbar"><a className="brand" href="#" aria-label="Living Anatomy home"><span className="brand-mark"><span /></span><span className="brand-copy"><strong>Living Anatomy</strong><small>INTERACTIVE HUMAN ATLAS</small></span></a>
   <div className="topbar-right"><span className="live-indicator"><i/> Learning environment</span><nav className="mode-switch" aria-label="Workspace">
    <button className="mode-button" aria-pressed={mode==='explorer'} onClick={()=>setMode('explorer')}><span className="mode-icon">◈</span>3D Explorer</button>
    <button className="mode-button" aria-pressed={mode==='studio'} onClick={()=>setMode('studio')}><span className="mode-icon">◎</span>Camera Studio</button>
   </nav></div>
  </header>
  <div className="workspace-heading"><div><div className="eyebrow">ANATOMY LEARNING / DIGITAL LAB</div><h1>{mode==='explorer'?'Explore the human form.':'See anatomy in a new dimension.'}</h1><p>{mode==='explorer'?'Inspect, isolate and interact with 3D anatomical structures.':'Bring anatomical structures into your space with your camera.'}</p></div><div className="workspace-tag"><span className="tag-dot"/> INTERACTIVE WORKSPACE</div></div>
  <div className="workspace-frame">{mode==='explorer'?<Explorer/>:<Studio/>}</div>
  <footer className="app-footer"><span><b>Living Anatomy</b> <i>·</i> Built for curious minds</span><span>Educational tool. It does not show your own internal anatomy. Models: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan (simplified).</span></footer>
 </main>;
}
