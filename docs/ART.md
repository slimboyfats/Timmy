# Art

The Sandbox uses painted art in `packages/client/src/art/`. The parts kit in
`packages/client/src/render/parts.ts` draws from it when it has loaded, and
falls back to the code-drawn vector parts when it has not. Where things sit
inside each image (plank end caps, trampoline bed, springs and legs, the
ground line) is recorded in `FRAMES` in `packages/client/src/render/art.ts`;
change those numbers when an image changes.

All images were generated for this project on 2026-12-20 with the owner's
ElevenLabs image tool (model `gpt-image-2.5-sunburst`), then cut, trimmed,
made seamless where they tile, and reduced to 256-colour PNG (JPEG for the
opaque backdrop and shelf). The style brief was "hand-painted, polished
casual mobile game style: chunky toy-like objects, thick dark outlines, soft
painterly shading, glossy highlights, light from the top left". No existing
game's characters or art were referenced.

| File(s) | Source image (generation id) | Notes |
|---|---|---|
| `backdrop.jpg` | landscape, 21:9 (`lUTC97Lh8KGgv83xW8Cd`) | meadow meets the play ground at 87% of its height |
| `ball-red.png`, `ball-green.png`, `plank.png`, `ramp.png`, `trampoline.png` | gadget sheet (`8hhCN84ZEXYjDmK90Rzn`) | cut by transparency |
| `domino.png` | tall domino, 1:3 (`oRk5YJHD9hV5spP9cZTx`) | drawn slightly wider than the collider |
| `ground.png` | ground strip, 3:1 (`J6I8RqPQGWvQO63w0egd`) | ends cross-faded so it tiles |
| `btn-*.png` | button sheet (`1odYsuO0f67ukdrWDx9P`) | used by CSS |
| `shelf.jpg` | wooden shelf, 3:1 (`7NSLdvDMSb9lqk3zsKhG`) | tray background, tiles |
| `deco-*.png` | foreground decoration sheet (`t6bUp7nUf0w8ZcGNfjMU`) | frame both ends of the world |

To add a gadget's art: generate it in the same style on a transparent
background, cut it to its alpha bounds, add it to `art.ts`, and add a painted
drawer for its part in `parts.ts`. A gadget without art still draws with the
code-drawn kit.
