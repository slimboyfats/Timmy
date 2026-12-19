# Timmy — Architecture

How the requirements in [REQUIREMENTS.md](REQUIREMENTS.md) map onto code. When the two disagree, the requirements win and this file is updated.

## Packages

```
packages/
  shared/   @timmy/shared   Zod schemas, ids, schema migrations, shared types
  sim/      @timmy/sim      deterministic kernel: tick, PRNG, physics adapter, channels, behaviours, state hash
  content/  @timmy/content  manifests (gadgets, parts, puzzles), loader, resolver, ids lock
  client/   @timmy/client   Vite + React app: Canvas 2D renderer, parts kit, Sandbox, Puzzle mode
  capture/  @timmy/capture  headless rig runner, GIF and contact-sheet capture, cross-browser checks
tools/      offline generators (gadget, machine, puzzle checks), scaffold, speech build
```

Dependency direction (no cycles):

```
shared  <-  sim  <-  content  <-  client
                          ^           ^
                          +-- capture-+
```

- `shared` depends on nothing in the repo.
- `sim` depends on `shared` for types only. It never imports `content`, so it cannot name a gadget.
- `content` registers behaviour modules with `sim` and supplies resolved manifests.
- `client` and `capture` both drive the same `sim` run, so a scene plays identically in the browser and headless.
- Generators in `tools/` run offline. The device never loads them.

## Simulation kernel (`@timmy/sim`)

- **Run.** A run owns a fixed tick counter, one seeded PRNG and the physics world. Time is the tick number; there is no wall clock.
- **Physics adapter.** The only module that imports `@dimforge/rapier2d-deterministic`. It exposes bodies, shapes, joints and contacts through kernel types, so Rapier can be swapped out.
- **Order.** Bodies, colliders and joints live in arrays and are created and removed in a fixed order. Contact events are sorted before behaviours see them.
- **Math.** No transcendental `Math.*`. Angles come from a fixed table; rotations use table lookups. A lint rule enforces this in `sim` and behaviour modules.
- **State hash.** After every tick the kernel hashes body positions, rotations, velocities, tags and channel state into a stable 32-bit (FNV-1a over a fixed-layout buffer) hash. Golden tests compare hash sequences; replays store the seed, layout and expected hashes.
- **Extension point.** The world steps a list of layers. Rigid bodies are the only layer now; fluids or particles can be added beside it later without changing behaviours.

### Channels

| Channel | Kernel concept | Sensors read | Effects write |
|---|---|---|---|
| Physics | contacts, forces, joints | contact, proximity | push, impulse, attract |
| Signal | on/off per colour, latched per tick | powered colour | emit colour |
| State | tag sets per body, reaction rules | tag gained/lost | add/remove tag |

Signal and state changes made during tick *n* are visible to sensors in tick *n + 1*, so evaluation order inside a tick cannot change the result.

### Behaviours

A behaviour module is `{ id, version, schema, create(params, api) }`. `api` is a `SimApi`: bodies, shapes, tags, PRNG and `emit`. Nothing else is reachable. The module version is part of a golden hash's key, so a behaviour change forces a deliberate golden update.

## Content (`@timmy/content`, schemas in `@timmy/shared`)

- Items live in `packages/content/items/<kind>/<name>/manifest.json` (`gadgets`, `materials`); the folder name must match the id. Adding a folder registers the item: Vite and Vitest find it with `import.meta.glob`, plain Node scripts with `@timmy/content/disk`.
- One folder per item; adding a folder registers it. Each folder has a manifest, a test and a rig scenario (created by the scaffold command).
- Manifests carry `schemaVersion`; migrations upgrade old ones on load.
- **Resolver** runs at startup: `extends` (inherit whole item) and `use` (reference a building block, override what differs) are flattened into plain manifests. Missing or cyclic references fail the load.
- **Modifiers** (big, sticky, flipped) are applied by the resolver, not by behaviours.
- **Ids lock.** `packages/content/ids.lock.json` lists every id ever issued. Tests fail if an id disappears, or if a new id is not in the lock yet (`UPDATE_IDS_LOCK=1 pnpm test` appends it).
- **Layouts** (`@timmy/shared` `LayoutSchema`): a seed and a list of placements (gadget id, x, y, angle step, flipped) in a 16 × 10 m world. `buildScene` turns a layout into a kernel scene: ground and two walls first, then one body per placement in order. This is the only place gadget data meets the kernel.
- **Materials** are items too (`material.wood`); a gadget writes `{ "use": "material.wood", "friction": 0.3 }` to take one and change what differs. A `springy` material bounces whatever lands on it at its own bounce.

## Rendering (`@timmy/client`)

- Canvas 2D. A gadget's look is assembled from code-drawn parts in the parts kit, as named in its manifest's `look`.
- Parts kit (`packages/client/src/render/parts.ts`): `part.ball`, `part.plate`, `part.wedge`, `part.tile`, `part.bed`, `part.spring`. Each part draws over one collider (or all) in a palette colour (`wood`, `metal`, `rubber`, `red`, `blue`, `green`, `yellow`, `purple`). Every part shares the same finish: gradient fill, thick dark outline, highlight, flat offset shadow.
- Sandbox (`packages/client/src/sandbox/`): the layout is the state. Go builds a `Run` from it; Stop throws the run away, so the layout is never changed by playing. Real time only decides how many fixed ticks to run per frame (at most 4). The layout and an undo stack live on the device (`localStorage`).
- `?capture` in the URL turns off the real-time loop and exposes `window.__sandbox` (`go`, `stop`, `step`, `layout`, `select`) so headless capture can step the clock.
- The renderer reads sim state; it never writes it. Rendering runs at display rate and interpolates between fixed ticks.
- PixiJS only when effects need it.
- Art direction (REQUIREMENTS §5): modern and polished, with rounded shapes, outlines, gradients, squash and stretch. The M0 capture drawing in `@timmy/capture` is a debug view only, not the game look.

## Test rig and capture (`@timmy/capture`)

- Each gadget and modifier has a rig scenario: a ball, the gadget, a fixed number of ticks. Pass criteria: the ball's path changes, the ball is free within five seconds, speeds stay under a limit, and the look differs from every gadget with different behaviour.
- Golden hashes live beside the scenario. `UPDATE_GOLDEN=1` rewrites them; nothing else does.
- Capture renders the scenario headless in Chromium (Playwright) to a GIF and a contact sheet per item.
- The determinism check runs one scene in Node, Chromium, Firefox and WebKitGTK and compares the hash sequences.

## Verification

`pnpm verify` = lint + typecheck + unit tests + golden hashes + cross-browser determinism. CI and every session run the same command.

## Generation (offline, `tools/`)

Gadget generator, machine generator and puzzle checks run in Node against `@timmy/sim`. Their output is ordinary manifests and puzzles that a person approves before they are committed. See REQUIREMENTS §7.

## Decisions

| Decision | Status |
|---|---|
| Ropes: Rapier rope joint vs. chain of bodies | **Chain of bodies** joined by revolute joints (M0). A rope joint is only a maximum distance: it has no shape, cannot drape or wrap, and draws as a straight line. The chain bends, collides along its length and looks like a rope. See `captures/m0/`. |
| Solver iterations | 16 per tick (M0). Rapier's default of 4 let the chain stretch 64 cm under a heavy ball; 16 keeps it under 4 cm, which a test checks. |
| Hash function | FNV-1a 32-bit over the raw bits of a Float64 buffer: tick, PRNG state, then each body's position, rotation and velocity in creation order (M0) |
| Rapier build | `@dimforge/rapier2d-deterministic-compat`: the deterministic build with the WASM embedded, so the same import works in Node, Vite and every browser without a WASM loader |
| Cross-browser check | Chromium through Playwright; WebKitGTK through WebKitWebDriver + MiniBrowser under Xvfb; Firefox (the Ubuntu 20.04 build from the Ubuntu archive) through geckodriver. Each compares all 600 per-tick hashes with Node |
| Preview host | GitHub Pages through the manual `Preview` workflow (`.github/workflows/preview.yml`): one preview site, built from whichever branch is chosen when the workflow is started by hand. Never built on push. |
