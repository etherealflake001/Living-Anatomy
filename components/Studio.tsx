'use client';
import { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker, FaceLandmarker } from '@mediapipe/tasks-vision';
import { createXray } from './xray';

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MODELS = 'https://storage.googleapis.com/mediapipe-models';

export default function Studio() {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bone = useRef<HTMLCanvasElement>(null);
  const dots = useRef(false);
  const lines = useRef<{ x: number; y: number }[][]>([]);
  const [on, setOn] = useState(false);
  const [front, setFront] = useState(true);
  const [status, setStatus] = useState('Video stays on your device and is never recorded.');

  useEffect(() => {
    if (!on) return;
    let stop = false, raf = 0, last = -1;
    const pen: ({ x: number; y: number }[] | null)[] = [null, null];
    lines.current = [];
    let stream: MediaStream | undefined, hand: HandLandmarker | undefined, face: FaceLandmarker | undefined;
    let xray: Awaited<ReturnType<typeof createXray>> | undefined;
    const clean = () => { xray?.dispose(); xray = undefined; stream?.getTracks().forEach(t => t.stop()); hand?.close(); face?.close(); hand = face = undefined; };
    (async () => {
      try {
        setStatus('Starting camera and loading tracking…');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: front ? 'user' : 'environment' } });
        if (stop) return clean();
        const v = video.current!;
        v.srcObject = stream; await v.play();
        xray = await createXray(bone.current!);
        const files = await FilesetResolver.forVisionTasks(WASM);
        hand = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${MODELS}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task` }, runningMode: 'VIDEO', numHands: 2 });
        face = await FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${MODELS}/face_landmarker/face_landmarker/float16/1/face_landmarker.task` }, runningMode: 'VIDEO' });
        if (stop) return clean();
        const tick = () => {
          const c = canvas.current!;
          if (v.currentTime !== last && v.videoWidth) {
            last = v.currentTime; c.width = v.videoWidth; c.height = v.videoHeight;
            const now = performance.now();
            const found = hand!.detectForVideo(v, now);
            const hands = found.landmarks;
            const faces = face!.detectForVideo(v, now).faceLandmarks;
            const g = c.getContext('2d')!; g.strokeStyle = g.fillStyle = '#cfe0ff'; g.lineWidth = 2;
            // X-ray windows: dim each tracked region and mark its corners
            [...faces, ...hands].forEach(m => {
              const xs = m.map(p => p.x * c.width), ys = m.map(p => p.y * c.height);
              const pad = (Math.max(...xs) - Math.min(...xs)) * 0.18;
              const l = Math.min(...xs) - pad, r = Math.max(...xs) + pad, t = Math.min(...ys) - pad * (m.length > 21 ? 3 : 1), b = Math.max(...ys) + pad;
              g.fillStyle = 'rgba(8,10,24,.55)'; g.fillRect(l, t, r - l, b - t);
              ([[l, t, 1, 1], [r, t, -1, 1], [l, b, 1, -1], [r, b, -1, -1]]).forEach(([x, y, dx, dy]) => { g.beginPath(); g.moveTo(x + dx * 16, y); g.lineTo(x, y); g.lineTo(x, y + dy * 16); g.stroke(); });
            });
            xray!.draw(c.width, c.height, faces, hands, found.handedness.map(h => h[0].categoryName));
            // Pinch to draw: thumb tip (4) touching index tip (8)
            for (let k = 0; k < 2; k++) {
              const m = hands[k];
              if (!m) { pen[k] = null; continue; }
              const d = (a: number, b: number) => Math.hypot((m[a].x - m[b].x) * c.width, (m[a].y - m[b].y) * c.height);
              if (d(4, 8) < d(0, 5) * (pen[k] ? 0.4 : 0.25)) {
                const pt = { x: (m[4].x + m[8].x) / 2 * c.width, y: (m[4].y + m[8].y) / 2 * c.height };
                if (!pen[k] || !lines.current.includes(pen[k]!)) lines.current.push((pen[k] = []));
                pen[k]!.push(pt);
              } else pen[k] = null;
            }
            g.save(); g.strokeStyle = '#a9e8ff'; g.shadowColor = '#6fd3e0'; g.shadowBlur = 12; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round';
            lines.current.forEach(l => { g.beginPath(); g.moveTo(l[0].x, l[0].y); l.forEach(p => g.lineTo(p.x, p.y)); g.stroke(); });
            g.restore();
            g.fillStyle = '#6fd3e0';
            if (dots.current) [...hands, ...faces].flat().forEach(p => { g.beginPath(); g.arc(p.x * c.width, p.y * c.height, 2, 0, 7); g.fill(); });
            setStatus(`Tracking: ${hands.length} hand(s), ${faces.length} face(s)`);
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch (e) {
        clean();
        setStatus((e as Error).name === 'NotAllowedError' ? 'Camera blocked. Allow it in your browser settings, then start again.' : `Could not start: ${(e as Error).message}`);
        setOn(false);
      }
    })();
    return () => { stop = true; cancelAnimationFrame(raf); clean(); };
  }, [on, front]);

  return (
    <section className="relative flex-1 min-h-0 bg-black">
      <div className="absolute inset-0" style={{ transform: front ? 'scaleX(-1)' : undefined }}>
        <video ref={video} playsInline muted className="absolute inset-0 w-full h-full object-contain" />
        <canvas ref={canvas} className="absolute inset-0 w-full h-full object-contain" />
        <canvas key={String(on) + front} ref={bone} className="absolute inset-0 w-full h-full object-contain" />
      </div>
      <div className="absolute bottom-3 left-3 right-3 sm:right-auto flex flex-wrap gap-2 items-center bg-[#11181ce6] border border-[#26333a] rounded-lg p-2">
        <button onClick={() => { if (on) setStatus('Camera stopped.'); setOn(!on); }}>{on ? 'Stop camera' : 'Start camera'}</button>
        <button onClick={() => setFront(!front)}>Switch camera</button>
        <button onClick={() => (dots.current = !dots.current)}>Tracking dots</button>
        <button onClick={() => lines.current.pop()}>Undo line</button>
        <button onClick={() => (lines.current = [])}>Clear lines</button>
        <span role="status" className="text-sm w-full">{status}</span>
      </div>
    </section>
  );
}
