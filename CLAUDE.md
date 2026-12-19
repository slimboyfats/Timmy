# CLAUDE.md

Working rules for Claude Code sessions in this repo. The spec is [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md); the design is [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Read both before changing code.

## What this is

Timmy is a data-driven engine for chain-reaction contraption games. Mackapär (working title) is the first game on it: a Swedish puzzle game for children aged 6 to 8, tablet first. The engine is the priority; the game is content.

## Hard rules

- **The kernel never names a gadget.** `@timmy/sim` knows bodies, shapes, joints, channels and the tick. Gadget names appear only in content.
- **Content is data.** Add a manifest before you add code. Write a behaviour module only when data cannot express it.
- **Determinism.** In `@timmy/sim` and behaviour modules: no `Math.random`, `Date`, DOM, or transcendental `Math.*` (use the angle table). Iterate arrays, not objects, sets or maps. Create and remove bodies, colliders and joints in a fixed order. The run's seeded PRNG is the only randomness. Lint enforces this; do not disable the rule.
- **Rapier stays behind the kernel API.** Nothing outside `@timmy/sim`'s physics adapter imports Rapier.
- **Ids are permanent** (`gadget.fan`, `part.spring`, `sensor.contact`, `effect.push`). Never rename or reuse one.
- **Rules target tags** (`#hot`, `#wet`), not ids.
- **No ads, accounts, analytics, external links or data collection**, and nothing that would block a public release later.

## Working rules

- Small pull requests, one milestone step each.
- No new dependency without a stated reason in the PR description.
- A behaviour change bumps that module's version and updates golden hashes on purpose with `UPDATE_GOLDEN=1`. Golden hashes never update by default.
- `pnpm verify` must pass before a PR is opened: lint, types, tests, golden hashes, cross-browser determinism.
- The owner reviews from a tablet or phone and cannot run the build. Every milestone PR includes captures (GIF, contact sheet) committed or attached, and says what to look at.
- Tasks that need a real device (iPad Safari, touch feel, tablet audio, child tests) are labelled `needs-device`, with a preview URL and a list of what to check by hand.

## Environment

- Cloud container, no GPU, no display. Everything must work after `pnpm install`.
- Playwright is pinned to the version preinstalled in the container; use its Chromium. Firefox and WebKitGTK come from the Ubuntu archive via `pnpm setup:browsers`.
- Speech generation needs an ElevenLabs key as an environment secret. Without it, the build uses cached clips and never fails.

## Commands

- `pnpm verify`: lint, types, tests, golden hashes, cross-browser determinism.
- `UPDATE_GOLDEN=1 pnpm test`: rewrite golden hashes after a deliberate behaviour change.
- `UPDATE_IDS_LOCK=1 pnpm test`: add new ids to `packages/content/ids.lock.json` (it only grows).
- `pnpm determinism [--allow-missing]`: compare per-tick hashes in Node, Chromium, WebKitGTK and Firefox.
- `pnpm capture:m0`: write the M0 rope GIFs and contact sheets to `captures/m0/`.
- `pnpm dev` / `pnpm build`: run or build the game (`packages/client`).
- `pnpm capture:sandbox`: screenshots at iPad size, a drag-from-tray smoke check, and a GIF and contact sheet of the sample machine running, in `captures/m1/`.
- Preview: the `Preview` GitHub Actions workflow builds the game and publishes it to GitHub Pages. It runs only when started by hand with a branch name; the owner decides when. Never trigger it, or make it run on push, unless the owner asks.
- `pnpm setup:browsers`: install WebKitGTK, Xvfb, Firefox (Ubuntu archive) and geckodriver; run once per container.

## Layout

pnpm monorepo, TypeScript, Vite, Vitest, Zod, React. Packages under `packages/`: `sim`, `shared`, `content`, `client`, `capture`. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for what each owns and how they depend on each other.
