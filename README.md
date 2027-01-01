# Living Anatomy

Next.js + Three.js + MediaPipe prototype for a live camera anatomy overlay.

## Run locally

```bash
npm install
npm run dev
```

Open the app in a browser that supports WebGL and camera access. Camera access requires localhost or HTTPS.

## Included models

- `public/models/rigged-hand.glb` — supplied rigged hand asset
- `public/models/hand-bones.glb` — supplied hand-bones asset
- `public/models/skull.glb` — supplied skull asset

The Camera Studio loads these local GLB files and uses MediaPipe face/hand landmarks to position the 3D overlays. This is a prototype alignment: the overlays follow detected hand/face position and scale, but the supplied hand rig is not yet driven bone-by-bone by each live finger landmark, and the skull is a 2D-aligned 3D overlay rather than a fully calibrated face-occlusion reconstruction.
