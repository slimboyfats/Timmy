/**
 * Draws the Sandbox: a backdrop rendered once per size, then every gadget
 * from its manifest's look, posed from the layout or from a running sim.
 * The renderer only reads state; it never writes to the sim.
 */
import type { Gadget } from '@timmy/shared';
import { WORLD } from '@timmy/shared';
import type { BodySpec, ShapeSpec } from '@timmy/sim';
import { drawPart, roundRect, roundedPolygon } from './parts.ts';
import { SCENE } from './palette.ts';
import { toScreen, type View } from './view.ts';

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
};

function shapePath(ctx: CanvasRenderingContext2D, shape: ShapeSpec, s: number) {
  if (shape.type === 'ball') {
    ctx.beginPath();
    ctx.arc(0, 0, shape.radius * s, 0, Math.PI * 2);
  } else if (shape.type === 'box') {
    const w = shape.halfWidth * 2 * s, h = shape.halfHeight * 2 * s;
    roundRect(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) * 0.45);
  } else {
    roundedPolygon(ctx, shape.points.map((p) => ({ x: p.x * s, y: -p.y * s })), s * 0.12);
  }
}

function eachCollider(
  ctx: CanvasRenderingContext2D,
  body: BodySpec,
  s: number,
  only: number | undefined,
  fn: (shape: ShapeSpec) => void,
) {
  body.colliders.forEach((c, i) => {
    if (only !== undefined && only !== i) return;
    ctx.save();
    if (c.offset) ctx.translate(c.offset.x * s, -c.offset.y * s);
    if (c.angle) ctx.rotate(-c.angle);
    fn(c.shape);
    ctx.restore();
  });
}

export function drawGadget(ctx: CanvasRenderingContext2D, view: View, item: DrawItem, time: number) {
  const s = view.scale;
  const p = toScreen(view, item.pose.x, item.pose.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-item.pose.angle);
  if (item.ghost) ctx.globalAlpha = 0.75;

  // Flat offset shadow: cheap, crisp, and reads well on a tablet.
  ctx.save();
  ctx.rotate(item.pose.angle);
  ctx.translate(s * 0.07, s * 0.1);
  ctx.rotate(-item.pose.angle);
  ctx.fillStyle = SCENE.shadow;
  eachCollider(ctx, item.body, s, undefined, (shape) => {
    shapePath(ctx, shape, s);
    ctx.fill();
  });
  ctx.restore();

  if (item.selected) {
    ctx.save();
    ctx.strokeStyle = SCENE.select;
    ctx.lineWidth = Math.max(6, s * 0.22);
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.8 + 0.2 * Math.sin(time * 5);
    eachCollider(ctx, item.body, s, undefined, (shape) => {
      shapePath(ctx, shape, s);
      ctx.stroke();
    });
    ctx.restore();
  }

  for (const part of item.gadget.look.parts) {
    eachCollider(ctx, item.body, s, part.collider, (shape) =>
      drawPart(part.part, { ctx, shape, s, color: part.color, time, squash: 0 }),
    );
  }

  if (item.invalid) {
    ctx.fillStyle = 'rgba(255, 80, 80, 0.35)';
    eachCollider(ctx, item.body, s, undefined, (shape) => {
      shapePath(ctx, shape, s);
      ctx.fill();
    });
  }
  ctx.restore();
}

/** The backdrop: sky, hills, clouds and the grassy ground. Drawn once per size. */
export function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, view: View) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, SCENE.skyTop);
  sky.addColorStop(1, SCENE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const ground = view.originY;
  const hills = (color: string, amp: number, base: number, freq: number, phase: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) {
      ctx.lineTo(x, ground - base - amp * (0.5 + 0.5 * Math.sin(x * freq + phase)));
    }
    ctx.lineTo(w, h);
    ctx.fill();
  };
  hills(SCENE.hillFar, view.scale * 1.6, view.scale * 1.8, 0.004, 1);
  hills(SCENE.hill, view.scale * 1.0, view.scale * 0.6, 0.007, 3);

  // Soft clouds
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const cloud = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.9, cy + r * 0.15, r * 0.75, 0, Math.PI * 2);
    ctx.arc(cx - r * 0.9, cy + r * 0.2, r * 0.65, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.2, cy - r * 0.45, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
  };
  const top = toScreen(view, 0, WORLD.height);
  cloud(w * 0.18, top.y + view.scale * 1.0, view.scale * 0.55);
  cloud(w * 0.62, top.y + view.scale * 0.6, view.scale * 0.7);
  cloud(w * 0.88, top.y + view.scale * 2.0, view.scale * 0.45);

  // Ground: soil with a grass lip
  ctx.fillStyle = SCENE.soil;
  ctx.fillRect(0, ground, w, h - ground);
  ctx.fillStyle = SCENE.soilDark;
  for (let i = 0; i < w; i += view.scale * 0.9) {
    ctx.beginPath();
    ctx.arc(i + view.scale * 0.3, ground + view.scale * 0.55, view.scale * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  const grassH = view.scale * 0.22;
  ctx.fillStyle = SCENE.ground;
  ctx.beginPath();
  ctx.moveTo(0, ground + grassH);
  for (let x = 0; x <= w + 12; x += 12) {
    ctx.quadraticCurveTo(x + 6, ground + grassH * 1.7, x + 12, ground + grassH);
  }
  ctx.lineTo(w, ground - 2);
  ctx.lineTo(0, ground - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = SCENE.groundDark;
  ctx.lineWidth = Math.max(2, view.scale * 0.06);
  ctx.beginPath();
  ctx.moveTo(0, ground);
  ctx.lineTo(w, ground);
  ctx.stroke();
}
