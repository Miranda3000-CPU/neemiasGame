# Neemias GLB asset

The runner loads the rigged character from `public/models/neemias.glb.gz` (gzip-compressed GLB). The client decompresses it with the browser's `DecompressionStream` API before parsing it with Three.js.
When that file is present, the GLB is loaded and scaled to approximately 1.9 m.
If it is absent or the HEAD request fails, the existing procedural character is
kept as a safe fallback; gameplay, collision and vertical physics do not depend
on the asset.

## Export contract

- Format: binary glTF 2.0 (`.glb`), preferably Draco/meshopt only if the web
  decoder is bundled with the app.
- One humanoid skeleton with skin weights; origin at the soles; character facing
  the game's forward direction (-Z after the runner's parent rotation).
- Include PBR materials and embedded textures. Keep texture atlases at 1K or 2K
  for mobile.
- Animation clips should use recognizable names: `Idle`, `Run`, `Jump`,
  `Fall`, `Land`, `Slide`. The adapter also recognizes common synonyms
  (for example `Running`, `Landing`, `Crouch`); missing clips fall back to
  the closest available clip.
- Keep the rig and mesh near 1.9 m tall. The runtime normalizes height and
  places the feet on the ground.

No generated model is committed by this change. Add the approved GLB at the
path above when the asset is ready; no paid generation is triggered by the app.
