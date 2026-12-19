/** Hit testing and bounds for placed gadgets, in world metres. */
import type { BodySpec, ShapeSpec } from '@timmy/sim';

type P = { x: number; y: number };

function rotate(p: P, a: number): P {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

function inShape(shape: ShapeSpec, p: P, slop: number): boolean {
  switch (shape.type) {
    case 'ball':
      return Math.hypot(p.x, p.y) <= shape.radius + slop;
    case 'box':
      return Math.abs(p.x) <= shape.halfWidth + slop && Math.abs(p.y) <= shape.halfHeight + slop;
    case 'polygon': {
      const pts = shape.points;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
        const ex = b.x - a.x, ey = b.y - a.y;
        const len = Math.hypot(ex, ey);
        // signed distance outside this edge (CCW polygon: outside is to the right)
        if ((ex * (p.y - a.y) - ey * (p.x - a.x)) / len < -slop) return false;
      }
      return true;
    }
  }
}

/** Is world point `p` on the body placed at `at` with rotation `angle`? `slop` widens thin parts for fingers. */
export function hitBody(body: BodySpec, at: P, angle: number, p: P, slop: number): boolean {
  const local = rotate({ x: p.x - at.x, y: p.y - at.y }, -angle);
  return body.colliders.some((c) => {
    let q = { x: local.x - (c.offset?.x ?? 0), y: local.y - (c.offset?.y ?? 0) };
    if (c.angle) q = rotate(q, -c.angle);
    return inShape(c.shape, q, slop);
  });
}

/** Axis-aligned bounds of a placed body. */
export function bodyBounds(body: BodySpec, at: P, angle: number): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const add = (q: P) => {
    const w = rotate(q, angle);
    minX = Math.min(minX, at.x + w.x); maxX = Math.max(maxX, at.x + w.x);
    minY = Math.min(minY, at.y + w.y); maxY = Math.max(maxY, at.y + w.y);
  };
  for (const c of body.colliders) {
    const o = c.offset ?? { x: 0, y: 0 };
    const corners: P[] =
      c.shape.type === 'ball'
        ? [{ x: -c.shape.radius, y: -c.shape.radius }, { x: c.shape.radius, y: -c.shape.radius }, { x: c.shape.radius, y: c.shape.radius }, { x: -c.shape.radius, y: c.shape.radius }]
        : c.shape.type === 'box'
          ? [{ x: -c.shape.halfWidth, y: -c.shape.halfHeight }, { x: c.shape.halfWidth, y: -c.shape.halfHeight }, { x: c.shape.halfWidth, y: c.shape.halfHeight }, { x: -c.shape.halfWidth, y: c.shape.halfHeight }]
          : [...c.shape.points];
    for (const k of corners) {
      const r = c.angle ? rotate(k, c.angle) : k;
      add({ x: o.x + r.x, y: o.y + r.y });
    }
  }
  return { minX, maxX, minY, maxY };
}
