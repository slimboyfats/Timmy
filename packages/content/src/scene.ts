/**
 * Turn a layout of placed gadgets into a kernel scene. This is where gadget
 * data meets the kernel; the kernel itself never sees a gadget id.
 */
import { WORLD, type Collider, type Gadget, type Layout, type Shape } from '@timmy/shared';
import {
  angleOfStep,
  type BodySpec,
  type ColliderSpec,
  type MaterialSpec,
  type SceneSpec,
  type ShapeSpec,
} from '@timmy/sim';
import type { Content } from './load.ts';

const GRAVITY = { x: 0, y: -9.81 };
const WALL = 0.5;

const frame: MaterialSpec = { density: 1, friction: 0.6, restitution: 0.1 };

/** Ground and side walls, always bodies 0, 1 and 2. */
export const FRAME_BODIES = 3;

function frameBodies(): BodySpec[] {
  const box = (x: number, y: number, hw: number, hh: number): BodySpec => ({
    kind: 'fixed',
    position: { x, y },
    colliders: [{ shape: { type: 'box', halfWidth: hw, halfHeight: hh } }],
    material: frame,
  });
  return [
    box(WORLD.width / 2, -WALL, WORLD.width / 2 + WALL * 2, WALL),
    box(-WALL, WORLD.height / 2, WALL, WORLD.height),
    box(WORLD.width + WALL, WORLD.height / 2, WALL, WORLD.height),
  ];
}

function shapeSpec(shape: Shape, flipped: boolean): ShapeSpec {
  switch (shape.type) {
    case 'ball':
      return shape;
    case 'box':
      return { type: 'box', halfWidth: shape.width / 2, halfHeight: shape.height / 2 };
    case 'polygon': {
      const points = shape.points.map((p) => ({ x: flipped ? -p.x : p.x, y: p.y }));
      // Mirroring reverses the winding; restore counter-clockwise order.
      return { type: 'polygon', points: flipped ? points.reverse() : points };
    }
  }
}

function colliderSpec(c: Collider, flipped: boolean): ColliderSpec {
  const step = c.angleStep ?? 0;
  return {
    shape: shapeSpec(c.shape, flipped),
    ...(c.offset ? { offset: { x: flipped ? -c.offset.x : c.offset.x, y: c.offset.y } } : {}),
    ...(step ? { angle: angleOfStep(flipped ? -step : step) } : {}),
  };
}

export function gadgetBody(g: Gadget, x: number, y: number, angleStep: number, flipped: boolean): BodySpec {
  return {
    kind: g.body,
    position: { x, y },
    ...(angleStep ? { angle: angleOfStep(angleStep) } : {}),
    colliders: g.colliders.map((c) => colliderSpec(c, flipped)),
    material: {
      density: g.material.density,
      friction: g.material.friction,
      restitution: g.material.bounce,
      ...(g.material.springy ? { restitutionCombine: 'max' as const } : {}),
    },
  };
}

/** Body i + FRAME_BODIES is placement i. */
export function buildScene(layout: Layout, content: Content): SceneSpec {
  const bodies = frameBodies();
  for (const p of layout.placements) {
    bodies.push(gadgetBody(content.gadget(p.gadget), p.x, p.y, p.angleStep, p.flipped));
  }
  return { gravity: GRAVITY, bodies, joints: [] };
}
