# Phase 1 report

**Architecture:** browser only, no backend. Next.js, TypeScript, Tailwind, plain Three.js, MediaPipe Tasks (hand, face, later pose).

**Assets (verify each licence before bundling):** Z-Anatomy (CC BY-SA, derived from BodyParts3D) first, BodyParts3D for gaps. Attribution and share-alike apply. Convert to per-system GLB with named meshes.

**Alignment:** face transform matrix drives a skull; hand landmarks drive a rigged hand; pose drives torso and arms. All are surface-based approximations.

**Interface:** 3D explorer, camera studio, floating controls, information panel, settings.

**Limitations:** no true internal positioning; weak depth from one camera; phone frame rate; speech recognition varies by browser (iOS is patchy); large assets need splitting.

**Status**
- Built: camera start/stop/switch, hand and face landmarks, local GLB loading, rotate/zoom/pan, select, hide, isolate, reset.
- Not built: anatomy assets, overlays, layers, information panel, body pose, calibration, gestures, voice, shortcuts, asset inventory.
- Not tested: camera and model loading on a real device.
