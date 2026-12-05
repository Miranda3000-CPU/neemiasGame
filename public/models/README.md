# Neemias 3D character

The generated character is stored at `public/models/neemias.glb.gz`: a gzip-compressed binary glTF 2.0 file. The client decompresses it with the browser's `DecompressionStream` API and parses it with Three.js.

## Included asset

- Stylized low-poly character with PBR materials and embedded geometry.
- Articulated node hierarchy for torso, head, arms, forearms, legs and shins.
- Six animation clips: `Idle`, `Run`, `Jump`, `Fall`, `Land` and `Slide`.
- Runtime height normalization to approximately 1.9 m and ground alignment.
- Procedural character remains visible until the asset has loaded; on failure it remains the fallback.

The current model uses rigid articulated mesh segments parented to the skeleton nodes. It is a lightweight game-ready first asset, not a continuous skinned-mesh deformation rig. Physics, collision and movement remain controlled by the game code.
