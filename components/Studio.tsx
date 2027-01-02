
'use client';

import { useEffect, useRef, useState } from 'react';
import {
  FilesetResolver,
  HandLandmarker,
  FaceLandmarker,
} from '@mediapipe/tasks-vision';
import { createXray } from './xray';

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MODELS = 'https://storage.googleapis.com/mediapipe-models';

type Box = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export default function Studio() {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bone = useRef<HTMLCanvasElement>(null);
  const lines = useRef<Box[]>([]);

  const [on, setOn] = useState(false);
  const [front, setFront] = useState(true);
  const [status, setStatus] = useState(
    'Video stays on your device and is never recorded.'
  );

  useEffect(() => {
    if (!on) return;

    let stop = false;
    let raf = 0;
    let last = -1;

    const held = [false, false];

    let start: { x: number; y: number } | null = null;
    let draft: Box | null = null;

    lines.current = [];

    let stream: MediaStream | undefined;
    let hand: HandLandmarker | undefined;
    let face: FaceLandmarker | undefined;
    let xray: Awaited<ReturnType<typeof createXray>> | undefined;

    const clean = () => {
      xray?.dispose();
      xray = undefined;

      stream?.getTracks().forEach((track) => track.stop());

      hand?.close();
      face?.close();

      hand = undefined;
      face = undefined;
    };

    (async () => {
      try {
        setStatus('Starting camera and loading tracking…');

        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: front ? 'user' : 'environment',
          },
        });

        if (stop) return clean();

        const v = video.current!;

        v.srcObject = stream;
        await v.play();

        xray = await createXray(bone.current!);

        const files = await FilesetResolver.forVisionTasks(WASM);

        hand = await HandLandmarker.createFromOptions(files, {
          baseOptions: {
            modelAssetPath: `${MODELS}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
          },
          runningMode: 'VIDEO',
          numHands: 2,
        });

        face = await FaceLandmarker.createFromOptions(files, {
          baseOptions: {
            modelAssetPath: `${MODELS}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
          },
          runningMode: 'VIDEO',
        });

        if (stop) return clean();

        const tick = () => {
          const c = canvas.current!;

          if (v.currentTime !== last && v.videoWidth) {
            last = v.currentTime;

            c.width = v.videoWidth;
            c.height = v.videoHeight;

            const now = performance.now();

            const found = hand!.detectForVideo(v, now);
            const hands = found.landmarks;

            const faces = face!.detectForVideo(v, now).faceLandmarks;

            const g = c.getContext('2d')!;

            g.strokeStyle = g.fillStyle = '#cfe0ff';
            g.lineWidth = 2;

            const pins: { x: number; y: number }[] = [];

            for (let k = 0; k < 2; k++) {
              const m = hands[k];

              if (!m) {
                held[k] = false;
                continue;
              }

              const d = (a: number, b: number) =>
                Math.hypot(
                  (m[a].x - m[b].x) * c.width,
                  (m[a].y - m[b].y) * c.height
                );

              held[k] = d(4, 8) < d(0, 5) * (held[k] ? 0.45 : 0.28);

              if (held[k]) {
                pins.push({
                  x: ((m[4].x + m[8].x) / 2) * c.width,
                  y: ((m[4].y + m[8].y) / 2) * c.height,
                });
              }
            }

            if (pins.length) {
              start ??= pins[0];

              const a = pins.length > 1 ? pins[0] : start;
              const b = pins.length > 1 ? pins[1] : pins[0];

              draft = {
                x: Math.min(a.x, b.x),
                y: Math.min(a.y, b.y),
                w: Math.abs(a.x - b.x),
                h: Math.abs(a.y - b.y),
              };
            } else {
              if (draft && draft.w > 40 && draft.h > 40) {
                lines.current.push(draft);
              }

              start = draft = null;
            }

            const boxes = draft
              ? [...lines.current, draft]
              : lines.current;

            boxes.forEach(({ x, y, w, h }) => {
              g.fillStyle = 'rgba(8,10,24,.55)';
              g.fillRect(x, y, w, h);
              g.strokeRect(x, y, w, h);
            });

            xray!.draw(
              c.width,
              c.height,
              faces,
              hands,
              found.handedness.map((h) => h[0].categoryName),
              boxes
            );

            g.save();

            g.lineWidth = 1;
            g.strokeStyle = 'rgba(255,255,255,.9)';
            g.fillStyle = '#fff';

            hands.forEach((m) =>
              [0, 4, 8, 12, 16, 20].forEach((n) => {
                const x = m[n].x * c.width;
                const y = m[n].y * c.height;

                g.strokeRect(x - 4, y - 4, 8, 8);
                g.fillRect(x - 1, y - 1, 2, 2);
              })
            );

            g.restore();

            setStatus(
              `Tracking: ${hands.length} hand(s), ${faces.length} face(s). Pinch and drag to draw a square.`
            );
          }

          raf = requestAnimationFrame(tick);
        };

        tick();
      } catch (e) {
        clean();

        setStatus(
          (e as Error).name === 'NotAllowedError'
            ? 'Camera blocked. Allow it in your browser settings, then start again.'
            : `Could not start: ${(e as Error).message}`
        );

        setOn(false);
      }
    })();

    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      clean();
    };
  }, [on, front]);

  return (
    <section className="relative flex-1 min-h-0 bg-black overflow-hidden">
      {/* Live webcam feed */}
      <div
        className="absolute inset-0"
        style={{
          transform: front ? 'scaleX(-1)' : undefined,
        }}
      >
        <video
          ref={video}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 z-0 w-full h-full object-contain"
          style={{ background: 'transparent' }}
        />

        {/* Hand and face tracking overlay */}
        <canvas
          ref={canvas}
          className="absolute inset-0 z-10 w-full h-full object-contain pointer-events-none"
          style={{ background: 'transparent' }}
        />

        {/* X-ray anatomy overlay */}
        <canvas
          key={String(on) + front}
          ref={bone}
          className="absolute inset-0 z-20 w-full h-full object-contain pointer-events-none"
          style={{ background: 'transparent' }}
        />
      </div>

      {/* Camera controls */}
      <div className="absolute bottom-3 left-3 right-3 sm:right-auto z-30 flex flex-wrap gap-2 items-center bg-[#08141f]/90 border border-[#294354] rounded-xl p-3 shadow-2xl backdrop-blur-xl">
        <button
          onClick={() => {
            if (on) setStatus('Camera stopped.');
            setOn(!on);
          }}
        >
          {on ? 'Stop camera' : 'Start camera'}
        </button>

        <button onClick={() => setFront(!front)}>
          Switch camera
        </button>

        <button onClick={() => lines.current.pop()}>
          Undo square
        </button>

        <button onClick={() => (lines.current = [])}>
          Clear squares
        </button>

        <span role="status" className="text-sm w-full">
          {status}
        </span>
      </div>
    </section>
  );
}
