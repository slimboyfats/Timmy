/**
 * Cross-engine determinism check (M0): the M0 rope scene must give the same
 * per-tick hash sequence in Node and in every browser.
 *   --allow-missing   report browsers that are not installed instead of failing
 */
import { hashSequence, hashToHex, initPhysics, m0RopeScene, type RopeStyle } from '@timmy/sim';
import { BROWSERS } from './browsers.ts';
import { startPageServer } from './page-server.ts';

const STYLES: RopeStyle[] = ['chain', 'rope-joint'];
const SEED = 1;
const TICKS = 600;
const allowMissing = process.argv.includes('--allow-missing');

function firstDiff(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return i;
  return -1;
}

await initPhysics();
const expected = new Map<RopeStyle, number[]>();
for (const style of STYLES) expected.set(style, hashSequence(m0RopeScene(style), SEED, TICKS));

const server = await startPageServer();
let failed = false;
const rows: string[] = [];
for (const style of STYLES) rows.push(`node       ${style.padEnd(10)} ${hashToHex(expected.get(style)!.at(-1)!)}  reference`);

for (const browser of BROWSERS) {
  const why = browser.missing();
  if (why) {
    rows.push(`${browser.name.padEnd(10)} -          -         MISSING: ${why}`);
    if (!allowMissing) failed = true;
    continue;
  }
  const page = await browser.open(server.url);
  try {
    for (const style of STYLES) {
      const got = await page.run<number[]>('hashes', [style, SEED, TICKS]);
      const want = expected.get(style)!;
      const diff = Array.isArray(got) ? firstDiff(got, want) : 0;
      const last = Array.isArray(got) && got.length ? hashToHex(got.at(-1)!) : '--------';
      if (diff === -1) rows.push(`${browser.name.padEnd(10)} ${style.padEnd(10)} ${last}  match (${TICKS} ticks)`);
      else {
        failed = true;
        rows.push(`${browser.name.padEnd(10)} ${style.padEnd(10)} ${last}  DIFFERS from tick ${diff + 1} ${JSON.stringify(got).slice(0, 80)}`);
      }
    }
  } finally {
    await page.close();
  }
}
await server.close();
console.log(rows.join('\n'));
if (failed) {
  console.error('\ndeterminism check failed');
  process.exit(1);
}
