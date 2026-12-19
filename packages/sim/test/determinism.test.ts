import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { hashSequence, initPhysics, m0RopeScene, Prng } from '../src/index.ts';
import { checkGolden, toGolden } from './golden.ts';

const TICKS = 600; // ten simulated seconds
const SEED = 1;

beforeAll(async () => {
  await initPhysics();
});

describe('prng', () => {
  it('is reproducible from its seed', () => {
    const a = new Prng(42);
    const b = new Prng(42);
    for (let i = 0; i < 1000; i++) expect(a.nextU32()).toBe(b.nextU32());
  });
});

describe.each(['chain', 'rope-joint'] as const)('m0 rope scene (%s)', (style) => {
  it('gives the same hash sequence twice in one process', () => {
    expect(hashSequence(m0RopeScene(style), SEED, TICKS)).toEqual(
      hashSequence(m0RopeScene(style), SEED, TICKS),
    );
  });

  it('matches the golden hashes', () => {
    const actual = toGolden(hashSequence(m0RopeScene(style), SEED, TICKS), SEED);
    const path = fileURLToPath(new URL(`./golden/m0-rope-${style}.json`, import.meta.url));
    expect(actual).toEqual(checkGolden(path, actual));
  });
});
