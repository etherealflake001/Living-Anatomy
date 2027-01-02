'use client';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export default function Explorer() {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ load(f: File): void; hide(): void; isolate(): void; reset(): void }>(null);
  const [picked, setPicked] = useState('');
  const [msg, setMsg] = useState('Open a .glb anatomy model to begin.');

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    const key = new THREE.DirectionalLight(0xffffff, 2);
    key.position.set(2, 3, 4);
    scene.add(key, new THREE.HemisphereLight(0xcfeaf0, 0x202428, 1.5));
    const model = new THREE.Group();
    scene.add(model);
    let sel: THREE.Mesh | null = null;
    const meshes = () => { const m: THREE.Mesh[] = []; model.traverse(o => { if ((o as THREE.Mesh).isMesh) m.push(o as THREE.Mesh); }); return m; };
    const glow = (m: THREE.Mesh | null, c: number) => (m?.material as THREE.MeshStandardMaterial | undefined)?.emissive?.setHex(c);
    const reset = () => { camera.position.set(0, 0, 3.5); controls.target.set(0, 0, 0); meshes().forEach(m => (m.visible = true)); };
    reset();

    api.current = {
      reset,
      hide: () => { if (sel) sel.visible = false; },
      isolate: () => { if (sel) meshes().forEach(m => (m.visible = m === sel)); },
      load: async (file) => {
        try {
          setMsg('Loading…');
          const gltf = await new GLTFLoader().parseAsync(await file.arrayBuffer(), '');
          const box = new THREE.Box3().setFromObject(gltf.scene);
          const s = 2 / Math.max(...box.getSize(new THREE.Vector3()).toArray());
          gltf.scene.scale.multiplyScalar(s);
          gltf.scene.position.sub(box.getCenter(new THREE.Vector3()).multiplyScalar(s));
          model.clear(); model.add(gltf.scene);
          meshes().forEach(m => (m.material = (m.material as THREE.Material).clone()));
          sel = null; setPicked(''); reset(); setMsg('');
        } catch { setMsg('That file could not be read. Use a self-contained .glb without Draco compression.'); }
      },
    };

    let down = [0, 0];
    renderer.domElement.onpointerdown = e => (down = [e.clientX, e.clientY]);
    renderer.domElement.onpointerup = e => {
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      const r = renderer.domElement.getBoundingClientRect();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      glow(sel, 0);
      sel = (ray.intersectObjects(meshes().filter(m => m.visible))[0]?.object as THREE.Mesh) ?? null;
      glow(sel, 0x174a52); setPicked(sel?.name ?? '');
    };
    const ro = new ResizeObserver(() => {
      renderer.setSize(el.clientWidth, el.clientHeight);
      camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix();
    });
    ro.observe(el);
    renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
    return () => { ro.disconnect(); renderer.setAnimationLoop(null); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); };
  }, []);

  return (
    <section className="relative flex-1 min-h-0">
      <div ref={host} className="absolute inset-0 overflow-hidden touch-none" />
      <div className="absolute bottom-3 left-3 right-3 sm:right-auto flex flex-wrap items-center gap-2 bg-[#08141f]/90 border border-[#294354] rounded-xl p-3 shadow-2xl backdrop-blur-xl">
        <label className="btn">Open model<input type="file" accept=".glb" hidden onChange={e => e.target.files?.[0] && api.current?.load(e.target.files[0])} /></label>
        <button onClick={() => api.current?.hide()}>Hide</button>
        <button onClick={() => api.current?.isolate()}>Isolate</button>
        <button onClick={() => api.current?.reset()}>Reset view</button>
        <span className="text-sm w-full" role="status">{msg || picked || 'Tap a structure to select it.'}</span>
      </div>
    </section>
  );
}
