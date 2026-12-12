# Development handoff

## Local 3D prototype

- Project-local Node 24.24.0 and Blender 4.5.17 LTS. See README for setup, export and play commands. The Blender script creates the 8 × 8 terrace and twelve static champion models. Babylon loads the GLB, instances the armies and maps clicks to the shared Match. Distant scenery is a painted backdrop.
- Verified type checking, lint, 11 unit tests, a production build and Chrome play through Fool’s Mate, restart and flipped opening. Inspected both camera angles at 1152 × 720. Vite reports a large Babylon entry chunk. Hardware frame timings remain unmeasured.
- Next visual work: monumental Sovereigns, stronger character silhouettes (especially horses and royalty), animated formations and a repeatable skippable capture. The current flat materials and static poses are early studies. The renderer currently redraws on interaction and loading only.
- Still needed: local recovery, claim and resignation actions, accessible input, presentation settings, sound, online rooms, deployment, performance work and full verification. Follow ARCHITECTURE.md and VISION.md.

## Sovereigns

Dawn and Veil are now separate 3D figures in Throne view. Their independent mask pivots react to committed orders and captures. They are still busts with distant architectural silhouettes. Hands, expressive posture changes, promotion intervention and the final surrender remain to be built. Keep the fast tactical view clear. Next, tackle animated champions, combat and presentation speed.
