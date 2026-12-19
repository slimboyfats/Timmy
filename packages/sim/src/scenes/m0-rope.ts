/**
 * M0 determinism scene: a rope hanging from a fixed anchor, a heavy ball on
 * its end released sideways, swinging into a stack of boxes on the floor.
 * Not content: a fixed fixture for the determinism and capture checks.
 */
import type { BodySpec, JointSpec, SceneSpec } from '../types.ts';

export type RopeStyle = 'chain' | 'rope-joint';

const SEGMENTS = 12;
const SEG_HALF = 0.25; // half length of one chain link, metres
const ANCHOR = { x: 0, y: 8 };

const wood = { density: 1, friction: 0.6, restitution: 0.1 };
const link = { density: 1, friction: 0.3, restitution: 0 };
const heavy = { density: 3, friction: 0.4, restitution: 0.2 };

export function m0RopeScene(style: RopeStyle = 'chain'): SceneSpec {
  const bodies: BodySpec[] = [];
  const joints: JointSpec[] = [];

  // 0: ground
  bodies.push({
    kind: 'fixed',
    position: { x: 0, y: -0.5 },
    colliders: [{ shape: { type: 'box', halfWidth: 20, halfHeight: 0.5 } }],
    material: wood,
  });
  // 1: anchor
  bodies.push({
    kind: 'fixed',
    position: ANCHOR,
    colliders: [{ shape: { type: 'ball', radius: 0.1 } }],
    material: wood,
  });

  // The rope starts horizontal to the left of the anchor so it swings right.
  const ropeLength = SEGMENTS * SEG_HALF * 2;
  let ballIndex: number;
  if (style === 'chain') {
    let prev = 1;
    for (let i = 0; i < SEGMENTS; i++) {
      bodies.push({
        kind: 'dynamic',
        position: { x: ANCHOR.x - SEG_HALF - i * SEG_HALF * 2, y: ANCHOR.y },
        colliders: [{ shape: { type: 'box', halfWidth: SEG_HALF, halfHeight: 0.05 } }],
        material: link,
      });
      const cur = bodies.length - 1;
      joints.push({
        type: 'revolute',
        a: prev,
        b: cur,
        anchorA: prev === 1 ? { x: 0, y: 0 } : { x: -SEG_HALF, y: 0 },
        anchorB: { x: SEG_HALF, y: 0 },
      });
      prev = cur;
    }
    bodies.push({
      kind: 'dynamic',
      position: { x: ANCHOR.x - ropeLength - 0.5, y: ANCHOR.y },
      colliders: [{ shape: { type: 'ball', radius: 0.5 } }],
      material: heavy,
    });
    ballIndex = bodies.length - 1;
    joints.push({
      type: 'revolute',
      a: prev,
      b: ballIndex,
      anchorA: { x: -SEG_HALF, y: 0 },
      anchorB: { x: 0.5, y: 0 },
    });
  } else {
    bodies.push({
      kind: 'dynamic',
      position: { x: ANCHOR.x - ropeLength - 0.5, y: ANCHOR.y },
      colliders: [{ shape: { type: 'ball', radius: 0.5 } }],
      material: heavy,
    });
    ballIndex = bodies.length - 1;
    joints.push({
      type: 'rope',
      a: 1,
      b: ballIndex,
      anchorA: { x: 0, y: 0 },
      anchorB: { x: 0, y: 0 },
      length: ropeLength + 0.5,
    });
  }

  // A stack of boxes the ball hits near the bottom of its swing.
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3 - (row % 2); col++) {
      bodies.push({
        kind: 'dynamic',
        position: { x: 3 + col * 0.82 + (row % 2) * 0.41, y: 0.4 + row * 0.8 },
        colliders: [{ shape: { type: 'box', halfWidth: 0.4, halfHeight: 0.4 } }],
        material: wood,
      });
    }
  }

  return { gravity: { x: 0, y: -9.81 }, bodies, joints };
}
