'use client';
import { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker, FaceLandmarker } from '@mediapipe/tasks-vision';

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MODELS = 'https://storage.googleapis.com/mediapipe-models';

export default function Studio() {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  const [front, setFront] = useState(true);
  const [status, setStatus] = useState('Video stays on your device and is never recorded.');

  useEffect(() => {
    if (!on) return;
    let stop = false, raf = 0, last = -1;
    let stream: MediaStream | undefined, hand: HandLandmarker | undefined, face: FaceLandmarker | undefined;
    const clean = () => { stream?.getTracks().forEach(t => t.stop()); hand?.close(); face?.close(); hand = face = undefined; };
    (async () => {
      try {
        setStatus('Starting camera and loading tracking…');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: front ? 'user' : 'environment' } });
        if (stop) return clean();
        const v = video.current!;
        v.srcObject = stream; await v.play();
        const files = await FilesetResolver.forVisionTasks(WASM);
        hand = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${MODELS}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task` }, runningMode: 'VIDEO', numHands: 2 });
        face = await FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${MODELS}/face_landmarker/face_landmarker/float16/1/face_landmarker.task` }, runningMode: 'VIDEO' });
        if (stop) return clean();
        const tick = () => {
          const c = canvas.current!;
          if (v.currentTime !== last && v.videoWidth) {
            last = v.currentTime; c.width = v.videoWidth; c.height = v.videoHeight;
            const now = performance.now();
            const hands = hand!.detectForVideo(v, now).landmarks;
            const faces = face!.detectForVideo(v, now).faceLandmarks;
            const g = c.getContext('2d')!; g.fillStyle = '#6fd3e0';
            [...hands, ...faces].flat().forEach(p => { g.beginPath(); g.arc(p.x * c.width, p.y * c.height, 2, 0, 7); g.fill(); });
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
      </div>
      <div className="absolute bottom-3 left-3 right-3 sm:right-auto flex flex-wrap gap-2 items-center bg-[#11181ce6] border border-[#26333a] rounded-lg p-2">
        <button onClick={() => { if (on) setStatus('Camera stopped.'); setOn(!on); }}>{on ? 'Stop camera' : 'Start camera'}</button>
        <button onClick={() => setFront(!front)}>Switch camera</button>
        <span role="status" className="text-sm w-full">{status}</span>
      </div>
    </section>
  );
}
