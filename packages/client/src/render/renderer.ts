/**
 * Draws gadgets from their manifest's look, posed from the layout or from a
 * running sim, with a soft drop shadow, selection glow and the display-only
 * deformation from the effects layer. The renderer only reads state; it
 * never writes to the sim.
 */
import type { Gadget } from '@timmy/shared';
import type { BodySpec, ShapeSpec } from '@timmy/sim';
import type { Deform } from './fx.ts';
import { drawPart, roundRect, roundedPolygon } from './parts.ts';
import { SCENE } from './palette.ts';
import { toScreen, type View } from './view.ts';

export { drawBackdrop } from './backdrop.ts';

export type Pose = { x: number; y: number; angle: number };

export type DrawItem = {
  gadget: Gadget;
  /** Colliders after flipping, from gadgetBody(). */
  body: BodySpec;
  pose: Pose;
  selected?: boolean;
  ghost?: boolean;
  /** Placement can't go here (outside the world): drawn faded red. */
  invalid?: boolean;
  /** Squash, stretch and wobble from the effects layer. */
  deform?: Deform;
};

function shapePath(ctx: CanvasRenderingContext2D, shape: ShapeSpec, s: number) {
  if (shape.type === 'ball') {
    ctx.beginPath();
    ctx.arc(0, 0, shape.radius * s, 0, Math.PI * 2);
  } else if (shape.type === 'box') {
    const w = shape.halfWidth * 2 * s, h = shape.halfHeight * 2 * s;
    roundRect(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) * 0.42);
  } else {
    roundedPolygon(ctx, shape.points.map((p) => ({ x: p.x * s, y: -p.y * s })), s * 0.14);
  }
}

function eachCollider(
  ctx: CanvasRenderingContext2D,
  body: BodySpec,
  s: number,
  only: number | undefined,
  fn: (shape: ShapeSpec, angle: number) => void,
) {
  body.colliders.forEach((c, i) => {
    if (only !== undefined && only !== i) return;
    ctx.save();
    if (c.offset) ctx.translate(c.offset.x * s, -c.offset.y * s);
    if (c.angle) ctx.rotate(-c.angle);
    fn(c.shape, c.angle ?? 0);
    ctx.restore();
  });
}

/** Scale by (along, across) an axis given as a screen angle. */
function axisScale(ctx: CanvasRenderingContext2D, axis: number, along: number, across: number) {
  ctx.rotate(axis);
  ctx.scale(along, across);
  ctx.rotate(-axis);
}

/** Rough radius of a body around its origin, in metres. */
export function bodyRadius(body: BodySpec): number {
  let r = 0;
  for (const c of body.colliders) {
    const o = c.offset ? Math.hypot(c.offset.x, c.offset.y) : 0;
    const sh = c.shape;
    const e = sh.type === 'ball' ? sh.radius : sh.type === 'box' ? Math.hypot(sh.halfWidth, sh.halfHeight) : Math.max(...sh.points.map((q) => Math.hypot(q.x, q.y)));
    r = Math.max(r, o + e);
  }
  return r;
}

const isRound = (body: BodySpec) => body.colliders.length === 1 && body.colliders[0]!.shape.type === 'ball';

/** The blurred silhouette, drawn in the body's frame (already rotated). */
function silhouette(ctx: CanvasRenderingContext2D, body: BodySpec, s: number, dpr: number) {
  ctx.fillStyle = SCENE.shadow;
  ctx.shadowColor = SCENE.shadow;
  ctx.shadowBlur = s * 0.12 * dpr;
  eachCollider(ctx, body, s, undefined, (shape) => {
    shapePath(ctx, shape, s);
    ctx.fill();
  });
  ctx.shadowBlur = 0;
}

/** Selection glow, parts and the invalid tint, drawn in the body's frame (already rotated). */
function paint(ctx: CanvasRenderingContext2D, item: DrawItem, s: number, dpr: number, time: number, angle: number, squash: number) {
  if (item.selected || item.ghost) {
    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(time * 5);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = item.invalid ? 'rgba(255, 90, 80, 0.9)' : SCENE.selectGlow;
    ctx.shadowColor = item.invalid ? 'rgba(255, 60, 60, 0.9)' : SCENE.selectGlow;
    ctx.shadowBlur = s * (0.25 + 0.1 * pulse) * dpr;
    ctx.lineWidth = s * (item.selected ? 0.26 + 0.05 * pulse : 0.2);
    eachCollider(ctx, item.body, s, undefined, (shape) => {
      shapePath(ctx, shape, s);
      ctx.stroke();
    });
    ctx.shadowBlur = 0;
    ctx.strokeStyle = SCENE.select;
    ctx.lineWidth = s * 0.12;
    eachCollider(ctx, item.body, s, undefined, (shape) => {
      shapePath(ctx, shape, s);
      ctx.stroke();
    });
    ctx.restore();
  }
  for (const part of item.gadget.look.parts) {
    eachCollider(ctx, item.body, s, part.collider, (shape, local) =>
      drawPart(part.part, { ctx, shape, s, color: part.color, time, squash, angle: angle + local }),
    );
  }
  if (item.invalid) {
    ctx.fillStyle = 'rgba(255, 70, 70, 0.4)';
    eachCollider(ctx, item.body, s, undefined, (shape) => {
      shapePath(ctx, shape, s);
      ctx.fill();
    });
  }
}

type Sprite = { body: HTMLCanvasElement | null; shadow: HTMLCanvasElement; half: number; key: string };

/**
 * Gadgets at rest are drawn once into sprites (the body and its soft shadow)
 * and stamped every frame; only what squashes, glows or spins its shading is
 * painted live. Keyed by the body spec, which the Sandbox keeps per layout.
 */
export class SpriteCache {
  private map = new WeakMap<BodySpec, Sprite>();

  get(item: DrawItem, view: View): Sprite {
    const key = `${view.scale.toFixed(3)}|${view.dpr}`;
    const hit = this.map.get(item.body);
    if (hit && hit.key === key) return hit;
    const s = view.scale, dpr = view.dpr;
    const half = bodyRadius(item.body) * s + s * 0.35;
    const make = () => {
      const c = document.createElement('canvas');
      c.width = c.height = Math.ceil(half * 2 * dpr);
      const ctx = c.getContext('2d')!;
      ctx.setTransform(dpr, 0, 0, dpr, half * dpr, half * dpr);
      return { c, ctx };
    };
    const sh = make();
    silhouette(sh.ctx, item.body, s, dpr);
    let body: HTMLCanvasElement | null = null;
    if (!isRound(item.body)) {
      const b = make();
      paint(b.ctx, { gadget: item.gadget, body: item.body, pose: item.pose }, s, dpr, 0, 0, 0);
      body = b.c;
    }
    const sprite = { body, shadow: sh.c, half, key };
    this.map.set(item.body, sprite);
    return sprite;
  }
}

export function drawGadget(ctx: CanvasRenderingContext2D, view: View, item: DrawItem, time: number, cache?: SpriteCache) {
  const s = view.scale;
  const p = toScreen(view, item.pose.x, item.pose.y);
  const dynamic = item.gadget.body !== 'fixed';
  const round = isRound(item.body);
  const d = item.deform;
  const bedSquash = d && !dynamic ? Math.max(0, Math.min(1, -d.squash * 1.6)) : 0;
  const still = !d || (Math.abs(d.squash) < 0.004 && (!round || d.stretch <= 0));
  const sprite = cache && !item.ghost ? cache.get(item, view) : undefined;

  ctx.save();
  ctx.translate(p.x, p.y);
  if (d && !still) {
    if (round && d.stretch > 0) axisScale(ctx, d.stretchAxis, 1 + d.stretch, 1 - d.stretch * 0.6);
    const k = round ? 0.36 : dynamic ? 0.15 : 0.22;
    axisScale(ctx, d.axis, 1 + d.squash * k, 1 - d.squash * k * 0.7);
  }
  if (item.ghost) ctx.globalAlpha = 0.85;

  // Soft drop shadow, offset down-right in screen space.
  ctx.save();
  ctx.translate(s * 0.08, s * 0.13);
  ctx.rotate(-item.pose.angle);
  if (sprite) ctx.drawImage(sprite.shadow, -sprite.half, -sprite.half, sprite.half * 2, sprite.half * 2);
  else silhouette(ctx, item.body, s, view.dpr);
  ctx.restore();

  ctx.rotate(-item.pose.angle);
  if (sprite?.body && still && !item.selected && !item.invalid) {
    ctx.drawImage(sprite.body, -sprite.half, -sprite.half, sprite.half * 2, sprite.half * 2);
  } else {
    paint(ctx, item, s, view.dpr, time, item.pose.angle, bedSquash);
  }
  ctx.restore();
}

/** A soft contact shadow on the ground under a moving body, fading with height. */
export function drawGroundShadow(ctx: CanvasRenderingContext2D, view: View, x: number, y: number, radius: number) {
  const h = Math.max(0, y - radius);
  const f = Math.max(0, 1 - h / 6);
  if (f <= 0) return;
  const p = toScreen(view, x, 0);
  const rx = radius * view.scale * (1.1 + h * 0.15);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, 0.28);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(30, 50, 30, ${0.35 * f})`);
  g.addColorStop(1, 'rgba(30, 50, 30, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
