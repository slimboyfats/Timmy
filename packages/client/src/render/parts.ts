/**
 * The parts kit (REQUIREMENTS §5): code-drawn vector parts a manifest
 * assembles a gadget from. Each part draws over one collider's shape, in that
 * collider's local pixel space (origin at the collider centre, y down).
 * Better art later is a change here, not in the gadgets.
 */
import type { ShapeSpec } from '@timmy/sim';
import { swatch, type Swatch } from './palette.ts';

export type PartContext = {
  ctx: CanvasRenderingContext2D;
  shape: ShapeSpec;
  /** Pixels per metre. */
  s: number;
  color: string;
  /** Seconds of display time, for idle motion. */
  time: number;
  /** 0..1 squash, for parts that react (trampoline bed). */
  squash: number;
};

type PartDraw = (p: PartContext) => void;

const line = (s: number) => Math.max(2, s * 0.07);

/**
 * Rounded rectangle path. Built from arcTo rather than ctx.roundRect, which
 * Safari only has from 16.0 and older iPads lack.
 */
export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function verticalFill(ctx: CanvasRenderingContext2D, top: number, bottom: number, sw: Swatch) {
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, sw.light);
  g.addColorStop(0.45, sw.base);
  g.addColorStop(1, sw.dark);
  ctx.fillStyle = g;
}

function outline(ctx: CanvasRenderingContext2D, sw: Swatch, s: number) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = line(s);
  ctx.strokeStyle = sw.outline;
  ctx.stroke();
}

function boxSize(shape: ShapeSpec, s: number): { w: number; h: number } {
  if (shape.type === 'box') return { w: shape.halfWidth * 2 * s, h: shape.halfHeight * 2 * s };
  if (shape.type === 'ball') return { w: shape.radius * 2 * s, h: shape.radius * 2 * s };
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of shape.points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return { w: (maxX - minX) * s, h: (maxY - minY) * s };
}

/** A convex polygon path with rounded corners (pixel points). */
export function roundedPolygon(ctx: CanvasRenderingContext2D, pts: readonly { x: number; y: number }[], r: number) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    const c = pts[(i + 2) % pts.length]!;
    if (i === 0) ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.arcTo(b.x, b.y, (b.x + c.x) / 2, (b.y + c.y) / 2, r);
  }
  ctx.closePath();
}

/** A glossy ball with a highlight and a stripe so its spin is visible. */
const ball: PartDraw = ({ ctx, shape, s, color }) => {
  if (shape.type !== 'ball') return;
  const r = shape.radius * s;
  const sw = swatch(color);
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, sw.light);
  g.addColorStop(0.55, sw.base);
  g.addColorStop(1, sw.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // stripe
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-r, -r * 0.16, r * 2, r * 0.32);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  outline(ctx, sw, s);
  // shine
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.38, -r * 0.42, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2);
  ctx.fill();
};

/** A rounded plank or post with wood grain, or rivets when it is metal. */
const plate: PartDraw = ({ ctx, shape, s, color }) => {
  const { w, h } = boxSize(shape, s);
  const sw = swatch(color);
  const r = Math.min(w, h) * 0.45;
  roundRect(ctx, -w / 2, -h / 2, w, h, r);
  verticalFill(ctx, -h / 2, h / 2, sw);
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (color === 'wood') {
    ctx.strokeStyle = 'rgba(120, 70, 30, 0.35)';
    ctx.lineWidth = Math.max(1, s * 0.025);
    const long = w >= h;
    const n = 3;
    for (let i = 1; i <= n; i++) {
      const t = -0.5 + i / (n + 1);
      ctx.beginPath();
      if (long) {
        ctx.moveTo(-w / 2 + h * 0.4, t * h);
        ctx.bezierCurveTo(-w / 6, t * h + h * 0.12, w / 6, t * h - h * 0.12, w / 2 - h * 0.4, t * h);
      } else {
        ctx.moveTo(t * w, -h / 2 + w * 0.4);
        ctx.bezierCurveTo(t * w + w * 0.12, -h / 6, t * w - w * 0.12, h / 6, t * w, h / 2 - w * 0.4);
      }
      ctx.stroke();
    }
  }
  // top highlight
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  roundRect(ctx, -w / 2 + line(s), -h / 2 + line(s) * 0.6, Math.max(0, w - line(s) * 2), Math.max(2, h * 0.22), r);
  ctx.fill();
  ctx.restore();
  roundRect(ctx, -w / 2, -h / 2, w, h, r);
  outline(ctx, sw, s);
  if (color === 'metal') {
    ctx.fillStyle = sw.outline;
    const d = Math.min(w, h) * 0.12;
    const long = w >= h;
    for (const t of [-0.4, 0.4]) {
      ctx.beginPath();
      ctx.arc(long ? t * w : 0, long ? 0 : t * h, d, 0, Math.PI * 2);
      ctx.fill();
    }
  }
};

/** A wedge with rounded corners and grain following the slope. */
const wedge: PartDraw = ({ ctx, shape, s, color }) => {
  if (shape.type !== 'polygon') return plate({ ctx, shape, s, color, time: 0, squash: 0 });
  const sw = swatch(color);
  const pts = shape.points.map((p) => ({ x: p.x * s, y: -p.y * s }));
  const path = () => roundedPolygon(ctx, pts, s * 0.12);
  const ys = pts.map((p) => p.y);
  path();
  verticalFill(ctx, Math.min(...ys), Math.max(...ys), sw);
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  ctx.strokeStyle = 'rgba(120, 70, 30, 0.3)';
  ctx.lineWidth = Math.max(1, s * 0.025);
  // grain parallel to the longest edge
  let best = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!, A = pts[best]!, B = pts[(best + 1) % pts.length]!;
    if (Math.hypot(b.x - a.x, b.y - a.y) > Math.hypot(B.x - A.x, B.y - A.y)) best = i;
  }
  const a = pts[best]!, b = pts[(best + 1) % pts.length]!;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
  for (let k = 1; k <= 4; k++) {
    const off = k * s * 0.22;
    ctx.beginPath();
    ctx.moveTo(a.x + nx * off, a.y + ny * off);
    ctx.lineTo(b.x + nx * off, b.y + ny * off);
    ctx.stroke();
  }
  ctx.restore();
  path();
  outline(ctx, sw, s);
};

/** A domino tile with pips. */
const tile: PartDraw = ({ ctx, shape, s, color }) => {
  const { w, h } = boxSize(shape, s);
  const sw = swatch(color);
  roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.3);
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, sw.light);
  g.addColorStop(0.6, sw.base);
  g.addColorStop(1, sw.dark);
  ctx.fillStyle = g;
  ctx.fill();
  outline(ctx, sw, s);
  ctx.strokeStyle = sw.outline;
  ctx.lineWidth = Math.max(1.5, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(-w * 0.28, 0);
  ctx.lineTo(w * 0.28, 0);
  ctx.stroke();
  ctx.fillStyle = sw.outline;
  for (const y of [-h * 0.3, -h * 0.18, h * 0.24]) {
    ctx.beginPath();
    ctx.arc(0, y, w * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
};

/** A trampoline bed: striped, sagging when squashed. */
const bed: PartDraw = ({ ctx, shape, s, color, squash }) => {
  const { w, h } = boxSize(shape, s);
  const sw = swatch(color);
  const sag = squash * h * 2.2;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2);
    ctx.quadraticCurveTo(0, -h / 2 + sag * 2, w / 2, -h / 2);
    ctx.lineTo(w / 2, h / 2);
    ctx.quadraticCurveTo(0, h / 2 + sag * 2, -w / 2, h / 2);
    ctx.closePath();
  };
  path();
  verticalFill(ctx, -h / 2, h / 2 + sag, sw);
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  const stripe = w / 7;
  for (let x = -w / 2; x < w / 2; x += stripe * 2) ctx.fillRect(x, -h, stripe, h * 3);
  ctx.restore();
  path();
  outline(ctx, sw, s);
};

/** Coil springs hanging under a bed, compressing with it. */
const spring: PartDraw = ({ ctx, shape, s, color, squash }) => {
  const { w, h } = boxSize(shape, s);
  const sw = swatch(color);
  const depth = s * 0.45 * (1 - squash * 0.5);
  const coils = 4;
  const amp = s * 0.07;
  for (const x of [-w * 0.3, 0, w * 0.3]) {
    ctx.beginPath();
    ctx.moveTo(x, h / 2);
    for (let i = 1; i <= coils * 2; i++) {
      ctx.lineTo(x + (i % 2 ? amp : -amp), h / 2 + (depth * i) / (coils * 2));
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = sw.outline;
    ctx.lineWidth = Math.max(3, s * 0.07);
    ctx.stroke();
    ctx.strokeStyle = sw.light;
    ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.stroke();
  }
};

export const PARTS: Record<string, PartDraw> = {
  'part.ball': ball,
  'part.plate': plate,
  'part.wedge': wedge,
  'part.tile': tile,
  'part.bed': bed,
  'part.spring': spring,
};

export function drawPart(id: string, p: PartContext): void {
  (PARTS[id] ?? plate)(p);
}
