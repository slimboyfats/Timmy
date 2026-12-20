# Timmy — Requirements

Timmy is a data-driven engine for chain-reaction contraption games, and the first game built on it: a Swedish puzzle game for children, working title **Mackapär**, with a robot mascot called Timmy. The engine is the priority; the game is content on top of it.

Package scope `@timmy/*`. Ids are permanent: `gadget.fan`, `part.spring`, `sensor.contact`, `effect.push`.

## 1. Who it is for

- Home use first, possible public release later. No ads, accounts, analytics, links or data collection. Nothing in the code may block a later release.
- Tuned for ages 6 to 8. Older children (up to 12) get depth from optional goals and the Sandbox, not a second difficulty track.
- Tablet first. Phone in landscape is the minimum that must still work. Touch and mouse.

## 2. Principles

1. **The kernel never names a gadget.** It knows bodies, shapes, joints, channels and a fixed tick. Everything else is content.
2. **Content is data.** A gadget is a validated manifest. Code is written only when data cannot express a behaviour.
3. **Reference and override, never copy.** `extends` inherits a whole item; `use` points at a building block and changes only what differs. All references are resolved into flat manifests at startup; missing or cyclic ones are errors.
4. **Rules target tags, not ids.** `#metal`, `#light`, `#hot`, `#wet`. A new gadget joins existing interactions without new code.
5. **Looks follow function.** Anything that behaves differently must look different.
6. **Same layout, same run, on every device.** Tests in Node and play on a tablet must agree.
7. **Everything generated is tested, then reviewed by a person, before a child sees it.**

## 3. Simulation kernel (`@timmy/sim`)

- Physics: Rapier 2D, the `rapier2d-deterministic` build, wrapped behind the kernel's own API. No gadget or behaviour touches Rapier directly, so the library can be replaced.
- Fixed tick. Time is the tick counter. One seeded PRNG owned by the run is the only source of randomness.
- No `Math.random`, `Date`, DOM or transcendental `Math.*` in the kernel or behaviours (lint-enforced). Angles come from a table. Bodies, colliders and joints are created and removed in a fixed order. Iterate arrays only.
- State hash per tick for golden tests and replays.
- Leave room for a second simulation layer (fluids, particles) beside rigid bodies. Do not build it.

### 3.1 Channels

Gadgets affect each other only through these:

| Channel | Carries | Examples |
|---|---|---|
| Physics | Contact, force, joints | Ramp, trampoline, fan, magnet, rope, seesaw |
| Signal | On or off on a colour | Button, pressure plate → gate, fan, conveyor, launcher |
| State | Tags gained and lost, with reaction rules | Candle makes `#hot`; `#hot` lights a fuse; a lit fuse pops a balloon; `#wet` puts a candle out |

### 3.2 Behaviours

A behaviour is a sensor (listens on a channel), an effect (emits on a channel), or both, with numeric parameters validated by a schema. Behaviour modules have an id and a version, receive a small `SimApi` (bodies, shapes, tags, PRNG, `emit`) and nothing else.

## 4. Content (`@timmy/content`, schemas in `@timmy/shared`)

- A gadget manifest has: `id`, `schemaVersion`, `meta` (Swedish name built from the recorded vocabulary), `shape`, `material` (bounce, friction, density), `tags`, up to three `behaviours`, optional `powered` colour, and `look` (which parts from the kit).
- Zod schemas with `schemaVersion` and migrations. Discovery by folder: adding a folder registers the item.
- A scaffold command creates a manifest, a test and a rig scenario for a new item.
- **Modifiers** apply to most gadgets and multiply the set: big, sticky, flipped.

### 4.1 First pack (about twenty gadgets)

Mechanical: balls (heavy, bouncy, metal), plank, ramp, trampoline, conveyor, fan, launcher, seesaw, pipe, magnet, basket, domino, crate.
Signal: button, pressure plate, gate.
State: candle, fuse, balloon, pin, rope, scissors.

### 4.2 Later packs

Pack two: creatures with simple goals (a mouse that flees a cat). Pack three: fluids.

## 5. Looks (`@timmy/client` renderer)

- **Art direction: modern, polished mobile puzzle look** (the owner's reference is the Cut the Rope style). That means soft rounded shapes, thick clean outlines, gentle gradients and shading, bright saturated colours on a calm backdrop, squash and stretch, and lively idle motion. Physics objects should feel tactile: ropes that look like rope, wobbly springs, shiny metal. This is a quality bar, not a template: no characters, art or layouts copied from that game; Timmy and the gadgets are our own designs.

- A parts kit: a small library of drawn parts (plate, wheel, spring, nozzle, bulb, plug, funnel). The manifest assembles a gadget from parts.
- Code-drawn vector parts first, so better art is later a content change. Painted art now lives in `packages/client/src/art/` (see docs/ART.md); the code-drawn parts remain the fallback.
- Canvas 2D first. Move to PixiJS only when effects need it.

## 6. Test rig and review (`@timmy/capture`)

- Every gadget and modifier has a rig scenario and a golden state hash.
- A gadget passes the rig when it changes a ball's path, frees the ball within five seconds, keeps all speeds under a limit, and its look differs from every gadget with different behaviour.
- Capture renders a GIF and a contact sheet per item, headless, for review without playing.

## 7. Generation (offline, in the repo)

1. **Gadget generator.** Recombines shapes, sensors, effects and parameters within safe ranges → rig → GIF sheet → a person approves → saved as an ordinary manifest with a permanent id.
2. **Machine generator.** Chains gadgets so one's output channel feeds the next one's sensor, simulates until a goal is reached, then moves some gadgets to the tray.
3. **Puzzle checks**, added in this order:
   1. The stored solution wins; the empty tray fails.
   2. Tolerance: the solution still wins when each gadget is nudged a few units and degrees.
   3. Shortcut search: a bot finds no win with fewer gadgets on a coarse grid.
   4. Difficulty score from tray size, channels involved and size of the winning region.

The device only loads approved manifests and puzzles. It never runs a generator. Live generation behind a marked button is a later option.

## 8. The game (Mackapär)

- **Sandbox**: every gadget, free placement, Go and Stop. Built first; later unlocked as a reward.
- **Puzzle mode**: a part-built machine, one to five gadgets in a tray, one goal (ball in basket, pop the balloon, press the star). One new gadget introduced at a time.
- No fail screen, timer or penalty. A miss is a funny result. Three stars: goal, bonus star, a gadget left unused.
- Hints in two steps: ghost one correct gadget, then its rotation. Nudge after three misses.
- Core gadgets stay stable in puzzles. Generated gadgets appear as rewards in the Sandbox.
- **Text**: Swedish, CAPITAL LETTERS, bold rounded font, large, four words or fewer per line, pictures before words.
- **Speech**: pre-recorded Swedish clips from ElevenLabs, generated at build time from manifest strings, cached in the repo, regenerated only when text changes. Gadget names are assembled from a fixed recorded vocabulary. No browser-voice fallback. Goals, new gadget names, praise and miss lines are spoken; tapping text speaks it.
- Sound effects synthesized; separate toggles for effects and speech. Progress stored on the device.

## 9. Stack

pnpm monorepo, TypeScript, Vite, Vitest, Zod, React for UI. Packages: `sim`, `content`, `shared`, `client`, `capture`. Conventions follow the Mudders repo (content loader, ids lock, golden hashes, capture previews); no code dependency on it.

## 10. Built in a Claude Code cloud environment

The project is developed by Claude Code in cloud sessions, with the owner reviewing from a tablet or phone. Everything must work in a GPU-less, display-less container after `pnpm install`.

- **Review is visual and asynchronous.** Every milestone ends with captures (GIF, contact sheet) committed or attached to the pull request, since the owner cannot run the build in the session.
- **One command proves the repo:** `pnpm verify` runs lint, types, tests, golden hashes and the cross-browser determinism check.
- **Browsers:** pin Playwright to the version preinstalled in cloud sessions. Its Firefox and WebKit downloads are blocked there, so a `setup:browsers` script installs headless Firefox and WebKitGTK from the Ubuntu archive, as Mudders does. Canvas 2D needs no GPU; if PixiJS arrives, shaders must run on SwiftShader.
- **Real-device checks:** Safari on iPad is a different WebKit build from WebKitGTK and cannot be verified in the cloud. Mark such tasks `needs-device`, give a preview URL and list what to check by hand. Touch feel, audio on the tablet and the M5 child test are always `needs-device`.
- **Preview deploys:** a static host with per-branch previews, so every pull request has a URL to open on the tablet.
- **Network and secrets:** the environment needs the npm registry allowed for `pnpm install`. Speech generation needs an ElevenLabs API key as an environment secret and its API host allowed; without them the build must skip speech generation and use the cached clips, never fail.
- **First session:** read this file, write `CLAUDE.md` and `docs/ARCHITECTURE.md` from it, then start M0. M0 proves determinism and the capture loop before any game code.
- **Working rules for `CLAUDE.md`:** small pull requests per milestone step, no new dependency without a stated reason, behaviour changes bump a version and update golden hashes on purpose (`UPDATE_GOLDEN=1`), never by default.

## 11. Milestones

| | Deliverable | Check |
|---|---|---|
| M0 | Determinism and capture | One Rapier scene with a rope from joints gives the same hash in Node, Chromium, Firefox and WebKitGTK in the cloud, and on iPad Safari (`needs-device`); a GIF of it is captured headless |
| M1 | Kernel, manifest loader, five mechanical gadgets, bare Sandbox | Children can build and run a machine on a tablet |
| M2 | Signal and State channels, full first pack, parts kit, rig, capture | Every gadget has a golden hash and a GIF |
| M3 | Gadget generator and review loop | Ten approved generated gadgets saved as manifests |
| M4 | Machine generator and the four puzzle checks | Thirty validated puzzles ordered by difficulty |
| M5 | Puzzle mode, level map, hints, Swedish text, speech, mascot | A six-year-old completes the first five puzzles unaided |
| M6 | Creature pack | Deterministic creature behaviours pass the rig |

## 12. Open

- Game title for a public release (Mackapär is the working title).
- Whether Rapier's rope joint is good enough or ropes are chains of bodies; decided in M0.
- ElevenLabs voice choice.
