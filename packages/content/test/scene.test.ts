import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { angleOfStep, hashSequence, initPhysics, Run } from '@timmy/sim';
import { FRAME_BODIES, SAMPLE_MACHINE, buildScene, bundledContent } from '../src/index.ts';
import { checkGolden, toGolden } from '../../sim/test/golden.ts';

beforeAll(async () => {
  await initPhysics();
});

describe('buildScene', () => {
  const content = bundledContent();

  it('puts the frame first, then one body per placement in order', () => {
    const scene = buildScene(SAMPLE_MACHINE, content);
    expect(scene.bodies).toHaveLength(FRAME_BODIES + SAMPLE_MACHINE.placements.length);
    expect(scene.bodies[FRAME_BODIES]!.position).toEqual({ x: 1.2, y: 8.6 });
  });

  it('takes angles from the angle table', () => {
    const scene = buildScene(SAMPLE_MACHINE, content);
    expect(scene.bodies[FRAME_BODIES + 2]!.angle).toBe(angleOfStep(-2));
  });

  it('mirrors a flipped ramp and keeps its points counter-clockwise', () => {
    const layout = { ...SAMPLE_MACHINE, placements: [{ gadget: 'gadget.ramp', x: 5, y: 1, angleStep: 0, flipped: true }] };
    const shape = buildScene(layout, content).bodies[FRAME_BODIES]!.colliders[0]!.shape;
    expect(shape).toEqual({
      type: 'polygon',
      points: [{ x: 1.2, y: 0.7 }, { x: -1.2, y: -0.5 }, { x: 1.2, y: -0.5 }],
    });
  });
});

describe('sample machine', () => {
  const content = bundledContent();

  it('runs the chain reaction: the ball bounces on the trampoline and every domino falls', () => {
    const run = new Run(buildScene(SAMPLE_MACHINE, content), SAMPLE_MACHINE.seed);
    let peakAfterBounce = 0;
    for (let t = 0; t < 600; t++) {
      run.step();
      const ball = run.bodyState(FRAME_BODIES);
      if (t > 180) peakAfterBounce = Math.max(peakAfterBounce, ball.y);
    }
    expect(peakAfterBounce).toBeGreaterThan(4);
    for (let i = 4; i < 9; i++) expect(Math.abs(run.bodyState(FRAME_BODIES + i).angle)).toBeGreaterThan(1);
    run.free();
  });

  it('matches the golden hashes', () => {
    const actual = toGolden(hashSequence(buildScene(SAMPLE_MACHINE, content), SAMPLE_MACHINE.seed, 600), SAMPLE_MACHINE.seed);
    const path = fileURLToPath(new URL('./golden/sample-machine.json', import.meta.url));
    expect(actual).toEqual(checkGolden(path, actual));
  });
});
