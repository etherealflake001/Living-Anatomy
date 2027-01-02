# Phase 1 report

**Architecture:** browser only, no backend. Next.js, TypeScript, Tailwind, plain Three.js, MediaPipe Tasks (hand, face, later pose).

**Assets (verify each licence before bundling):** Z-Anatomy (CC BY-SA, derived from BodyParts3D) first, BodyParts3D for gaps. Attribution and share-alike apply. Convert to per-system GLB with named meshes.

**Alignment:** face transform matrix drives a skull; hand landmarks drive a rigged hand; pose drives torso and arms. All are surface-based approximations.

**Interface:** 3D explorer, camera studio, floating controls, information panel, settings.

**Limitations:** no true internal positioning; weak depth from one camera; phone frame rate; speech recognition varies by browser (iOS is patchy); large assets need splitting.

**Status:** X-ray skull (moving jaw) and hand bones follow tracking. public/anatomy.json is BodyParts3D geometry, simplified and re-posed, CC BY-SA 2.1 Japan; built by docs/build-anatomy.py. Alignment is approximate. Not tested on a real camera. Not built: other systems, body pose, gestures, voice.
