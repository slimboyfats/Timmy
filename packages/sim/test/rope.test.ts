import { beforeAll, expect, it } from 'vitest';
import { initPhysics, m0RopeScene, Run, type Vec2 } from '../src/index.ts';

beforeAll(async () => {
  await initPhysics();
});

function rotate(angle: number, p: Vec2): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

it('chain rope stays connected: no joint opens more than 5 cm in ten seconds', () => {
  const scene = m0RopeScene('chain');
  const run = new Run(scene, 1);
  let maxGap = 0;
  for (let t = 0; t < 600; t++) {
    run.step();
    for (const j of scene.joints) {
      const a = run.bodyState(j.a);
      const b = run.bodyState(j.b);
      const pa = rotate(a.angle, j.anchorA);
      const pb = rotate(b.angle, j.anchorB);
      maxGap = Math.max(maxGap, Math.hypot(a.x + pa.x - b.x - pb.x, a.y + pa.y - b.y - pb.y));
    }
  }
  run.free();
  expect(maxGap).toBeLessThan(0.05);
});
