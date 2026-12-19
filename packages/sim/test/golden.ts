import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { hashToHex } from '../src/index.ts';

/** Keep every Nth tick's hash in the golden file; the full sequence is compared via a digest. */
export const GOLDEN_STRIDE = 60;

export type Golden = { ticks: number; seed: number; every60: string[]; final: string };

export function toGolden(seq: number[], seed: number): Golden {
  return {
    ticks: seq.length,
    seed,
    every60: seq.filter((_, i) => (i + 1) % GOLDEN_STRIDE === 0).map(hashToHex),
    final: hashToHex(seq[seq.length - 1]!),
  };
}

/**
 * Compare against the committed golden file. Only UPDATE_GOLDEN=1 rewrites it;
 * a missing file is an error, never silently created.
 */
export function checkGolden(path: string, actual: Golden): Golden {
  if (process.env['UPDATE_GOLDEN'] === '1') {
    writeFileSync(path, JSON.stringify(actual, null, 2) + '\n');
    return actual;
  }
  if (!existsSync(path)) throw new Error(`missing golden ${path}; run with UPDATE_GOLDEN=1`);
  return JSON.parse(readFileSync(path, 'utf8')) as Golden;
}
