/**
 * The parts kit (REQUIREMENTS §5): code-drawn vector parts a manifest
 * assembles a gadget from. Each part draws over one collider's shape, in that
 * collider's local pixel space (origin at the collider centre, y down).
 * Better art later is a change here, not in the gadgets.
 *
 * Every part follows the same recipe so the kit reads as one family: a
 * gradient body, a texture clipped inside it (grain, stripes, a band), a
 * bevel highlight on top and bounced light near the bottom, a thick deep
 * outline, then a crisp specular glint. Light always comes from the top left
 * of the screen, so round parts undo their own rotation for shading.
 */
import type { ShapeSpec } from '@timmy/sim';
import { swatch, type Swatch } from './palette.ts';
import { FRAMES, getArt } from './art.ts';

export type PartContext = {
  ctx: CanvasRenderingContext2D;
  shape: ShapeSpec;
  /** Pixels per metre. */
  s: number;
  color: string;
  /** Seconds of display time, for idle motion. */
  time: number;
  /** 0..1 squash, for parts that react (trampoline bed, springs). */
  squash: number;
  /** The body's world angle in radians (counter-clockwise), so shading can stay screen-up. */
  angle: number;
};

type PartDraw = (p: PartContext) => void;

export const line = (s: number) => Math.max(2.5, s * 0.075);

/** `#rrggbb` with an alpha, as an rgba() string. */
export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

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

function bodyGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, sw: Swatch) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, sw.light);
  g.addColorStop(0.42, sw.base);
  g.addColorStop(0.85, sw.dark);
  g.addColorStop(1, sw.dark);
  return g;
}

function outline(ctx: CanvasRenderingContext2D, sw: Swatch, s: number, scale = 1) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = line(s) * scale;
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

/** A small glossy dome: rivets, nail heads, domino pips. */
function stud(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, sw: Swatch, sunk = false) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  if (sunk) {
    g.addColorStop(0, sw.outline);
    g.addColorStop(0.7, sw.outline);
    g.addColorStop(1, alpha(sw.outline, 0.6));
  } else {
    g.addColorStop(0, sw.shine);
    g.addColorStop(0.5, sw.light);
    g.addColorStop(1, sw.dark);
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.35);
  ctx.strokeStyle = sw.outline;
  ctx.stroke();
  ctx.fillStyle = sunk ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  if (sunk) ctx.ellipse(x + r * 0.15, y + r * 0.45, r * 0.5, r * 0.22, 0, 0, Math.PI * 2);
  else ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

const METAL = () => swatch('metal');

// ---- painted parts ------------------------------------------------------------------

/**
 * Painted versions of the parts, drawn from the art when it has loaded.
 * Each returns false when it has no art for this case, and the code-drawn
 * part draws instead.
 */
const painted: Record<string, (p: PartContext) => boolean> = {
  'part.ball': ({ ctx, shape, s, color }) => {
    const img = getArt()?.balls[color];
    if (!img || shape.type !== 'ball') return false;
    const r = shape.radius * s;
    ctx.drawImage(img, -r, -r, r * 2, r * 2);
    return true;
  },
  'part.plate': ({ ctx, shape, s, color }) => {
    const art = getArt();
    if (!art) return false;
    const { w, h } = boxSize(shape, s);
    if (color === 'wood') {
      // Three-slice: the nailed end caps keep their shape, the middle stretches.
      const long = w >= h;
      const L = long ? w : h, T = long ? h : w;
      const img = art.plank;
      const k = T / img.height;
      const cap = Math.min(FRAMES.plankCap * k, L / 2);
      const src = Math.round(FRAMES.plankCap * (cap / (FRAMES.plankCap * k)));
      ctx.save();
      if (!long) ctx.rotate(Math.PI / 2);
      const pad = T * 0.06;
      const y = -T / 2 - pad, hh = T + pad * 2;
      ctx.drawImage(img, 0, 0, src, img.height, -L / 2 - pad, y, cap + pad, hh);
      ctx.drawImage(img, src, 0, img.width - src * 2, img.height, -L / 2 + cap, y, L - cap * 2, hh);
      ctx.drawImage(img, img.width - src, 0, src, img.height, L / 2 - cap, y, cap + pad, hh);
      ctx.restore();
      return true;
    }
    if (color === 'metal' && h > w * 2) {
      // A trampoline leg with its foot.
      const f = FRAMES.trampolineLeg, m = FRAMES.trampolineMetres;
      const dw = f.w * m.x * s, top = h / 2 - f.h * m.y * s;
      ctx.drawImage(art.trampoline, f.x, f.y, f.w, f.h, -dw / 2, top, dw, h / 2 - top);
      return true;
    }
    return false;
  },
  'part.wedge': ({ ctx, shape, s, color }) => {
    const art = getArt();
    if (!art || color !== 'wood' || shape.type !== 'polygon') return false;
    const pts = shape.points.map((q) => ({ x: q.x * s, y: -q.y * s }));
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    // The art has its tall side on the left; mirror when the shape's is on the right.
    const top = pts.reduce((a, b) => (b.y < a.y ? b : a));
    const mirror = top.x > (x0 + x1) / 2;
    const pad = s * 0.05;
    ctx.save();
    if (mirror) ctx.scale(-1, 1);
    const l = mirror ? -x1 : x0;
    ctx.drawImage(art.ramp, l - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2);
    ctx.restore();
    return true;
  },
  'part.tile': ({ ctx, shape, s }) => {
    const art = getArt();
    if (!art) return false;
    const { w, h } = boxSize(shape, s);
    const dw = w * 1.18, dh = h * 1.02;
    ctx.drawImage(art.domino, -dw / 2, -dh / 2, dw, dh);
    return true;
  },
  'part.bed': ({ ctx, s, squash }) => {
    const art = getArt();
    if (!art) return false;
    const f = FRAMES.trampolineBed, m = FRAMES.trampolineMetres;
    const dw = f.w * m.x * s, dh = f.h * m.y * s;
    const top = -(f.centerY - f.y) * m.y * s;
    const sag = squash * s * 0.32;
    // Sixteen strips, each dropped along a parabola, so the bed sags in the middle.
    const n = sag > 0.5 ? 16 : 1;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n * 2 - 1;
      const dy = sag * (1 - t * t);
      const sx = f.x + (f.w * i) / n, sw = f.w / n;
      ctx.drawImage(art.trampoline, sx, f.y, sw, f.h, -dw / 2 + (dw * i) / n - 0.5, top + dy, dw / n + 1, dh);
    }
    return true;
  },
  'part.spring': ({ ctx, s, squash }) => {
    const art = getArt();
    if (!art) return false;
    const f = FRAMES.trampolineSprings, m = FRAMES.trampolineMetres;
    const bed = FRAMES.trampolineBed;
    const dw = f.w * m.x * s, dh = f.h * m.y * s * (1 - squash * 0.35);
    const top = (f.y - bed.centerY) * m.y * s + squash * s * 0.2;
    ctx.drawImage(art.trampoline, f.x, f.y, f.w, f.h, -dw / 2, top, dw, dh);
    return true;
  },
};

// ---- ball -----------------------------------------------------------------------

/**
 * A glossy toy ball. The band and dots spin with the body so rolling reads;
 * the shading, glints and rim light stay screen-up.
 */
const ball: PartDraw = ({ ctx, shape, s, color, angle }) => {
  if (shape.type !== 'ball') return;
  const r = shape.radius * s;
  const sw = swatch(color);
  const circle = () => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  };

  ctx.save();
  ctx.rotate(angle); // back to screen-up for the light
  const g = ctx.createRadialGradient(-r * 0.32, -r * 0.38, r * 0.05, 0, 0, r * 1.05);
  g.addColorStop(0, sw.shine);
  g.addColorStop(0.22, sw.light);
  g.addColorStop(0.62, sw.base);
  g.addColorStop(1, sw.dark);
  ctx.fillStyle = g;
  circle();
  ctx.fill();
  ctx.save();
  circle();
  ctx.clip();

  // Spinning pattern: a band with two pinstripes, and a dot on each side.
  ctx.save();
  ctx.rotate(-angle);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.fillRect(-r * 1.2, -r * 0.2, r * 2.4, r * 0.4);
  ctx.fillStyle = alpha(sw.dark, 0.55);
  ctx.fillRect(-r * 1.2, -r * 0.27, r * 2.4, r * 0.07);
  ctx.fillRect(-r * 1.2, r * 0.2, r * 2.4, r * 0.07);
  ctx.fillStyle = sw.light;
  for (const y of [-0.6, 0.6]) {
    ctx.beginPath();
    ctx.arc(0, y * r, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Re-shade over the pattern so it wraps round the sphere.
  const shade = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.2, 0, 0, r * 1.02);
  shade.addColorStop(0, 'rgba(255,255,255,0.18)');
  shade.addColorStop(0.55, alpha(sw.dark, 0));
  shade.addColorStop(1, alpha(sw.dark, 0.75));
  ctx.fillStyle = shade;
  circle();
  ctx.fill();

  // Bounced light along the bottom edge.
  ctx.strokeStyle = alpha(sw.rim, 0.75);
  ctx.lineWidth = r * 0.12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
  ctx.restore();

  circle();
  outline(ctx, sw, s);

  // Glints: a soft window highlight and a sharp dot.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.36, -r * 0.44, r * 0.3, r * 0.16, -0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.05, -r * 0.62, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

// ---- plate ------------------------------------------------------------------------

/** Wavy grain lines and a knot along the long axis of a w × h board. */
function woodGrain(ctx: CanvasRenderingContext2D, w: number, h: number, s: number, sw: Swatch) {
  const long = w >= h;
  const L = long ? w : h, T = long ? h : w;
  ctx.save();
  if (!long) ctx.rotate(Math.PI / 2);
  ctx.strokeStyle = alpha(sw.outline, 0.28);
  ctx.lineWidth = Math.max(1, s * 0.022);
  ctx.lineCap = 'round';
  const n = Math.max(2, Math.min(5, Math.round(T / (s * 0.08))));
  for (let i = 1; i <= n; i++) {
    const t = (-0.5 + i / (n + 1)) * T;
    const wob = T * 0.12 * (i % 2 ? 1 : -1);
    ctx.beginPath();
    ctx.moveTo(-L / 2 + T * 0.3, t);
    ctx.bezierCurveTo(-L / 6, t + wob, L / 6, t - wob, L / 2 - T * 0.3, t + wob * 0.3);
    ctx.stroke();
  }
  // A knot a third of the way along.
  if (L > T * 3) {
    const kx = -L * 0.18, ky = T * 0.08;
    ctx.fillStyle = alpha(sw.dark, 0.55);
    ctx.beginPath();
    ctx.ellipse(kx, ky, T * 0.22, T * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(kx, ky, T * 0.36, T * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Brushed lines and a diagonal sheen across a w × h metal bar. */
function brushedMetal(ctx: CanvasRenderingContext2D, w: number, h: number, s: number) {
  const long = w >= h;
  ctx.save();
  if (!long) ctx.rotate(Math.PI / 2);
  const L = long ? w : h, T = long ? h : w;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(0.8, s * 0.012);
  for (let i = 1; i < 4; i++) {
    const y = (-0.5 + i / 4) * T;
    ctx.beginPath();
    ctx.moveTo(-L / 2, y);
    ctx.lineTo(L / 2, y);
    ctx.stroke();
  }
  ctx.restore();
  const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  g.addColorStop(0.3, 'rgba(255,255,255,0)');
  g.addColorStop(0.42, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.3)');
  g.addColorStop(0.68, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-w / 2, -h / 2, w, h);
}

/** A rounded plank or post: wood with grain and nails, or brushed metal with rivets. */
const plate: PartDraw = ({ ctx, shape, s, color }) => {
  const { w, h } = boxSize(shape, s);
  const sw = swatch(color);
  const long = w >= h;
  const T = long ? h : w;
  const r = T * 0.42;
  const path = () => roundRect(ctx, -w / 2, -h / 2, w, h, r);

  path();
  ctx.fillStyle = long ? bodyGradient(ctx, 0, -h / 2, 0, h / 2, sw) : bodyGradient(ctx, -w / 2, 0, w / 2, 0, sw);
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  if (color === 'metal') brushedMetal(ctx, w, h, s);
  else if (color === 'wood') woodGrain(ctx, w, h, s, sw);
  // Bevel: a bright lip on the lit side and a shade on the other.
  const lw = line(s);
  ctx.fillStyle = alpha(sw.shine, 0.55);
  if (long) roundRect(ctx, -w / 2 + lw * 0.8, -h / 2 + lw * 0.45, w - lw * 1.6, Math.max(2, T * 0.2), r);
  else roundRect(ctx, -w / 2 + lw * 0.45, -h / 2 + lw * 0.8, Math.max(2, T * 0.2), h - lw * 1.6, r);
  ctx.fill();
  ctx.fillStyle = alpha(sw.outline, 0.22);
  if (long) ctx.fillRect(-w / 2, h / 2 - T * 0.22, w, T * 0.22);
  else ctx.fillRect(w / 2 - T * 0.22, -h / 2, T * 0.22, h);
  ctx.restore();
  path();
  outline(ctx, sw, s);

  // Fixings at both ends.
  const L = long ? w : h;
  if (L > T * 2.5) {
    const d = Math.max(2, T * 0.17);
    for (const t of [-1, 1]) {
      const at = t * (L / 2 - T * 0.55);
      const x = long ? at : 0, y = long ? 0 : at;
      stud(ctx, x, y, d, color === 'metal' ? sw : METAL());
    }
  }
};

// ---- wedge ------------------------------------------------------------------------

/** A wooden ramp: grain along the slope, a polished lip on the slope, nails in the corners. */
const wedge: PartDraw = (p) => {
  const { ctx, shape, s, color } = p;
  if (shape.type !== 'polygon') return plate(p);
  const sw = swatch(color);
  const pts = shape.points.map((q) => ({ x: q.x * s, y: -q.y * s }));
  const path = () => roundedPolygon(ctx, pts, s * 0.14);
  const ys = pts.map((q) => q.y);
  const xs = pts.map((q) => q.x);
  const top = Math.min(...ys), bottom = Math.max(...ys);

  // The longest edge is the slope.
  let best = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!, A = pts[best]!, B = pts[(best + 1) % pts.length]!;
    if (Math.hypot(b.x - a.x, b.y - a.y) > Math.hypot(B.x - A.x, B.y - A.y)) best = i;
  }
  const a = pts[best]!, b = pts[(best + 1) % pts.length]!;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  // Inward normal: towards the polygon's centroid.
  const cx = xs.reduce((m, v) => m + v, 0) / xs.length, cy = ys.reduce((m, v) => m + v, 0) / ys.length;
  let nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
  if ((cx - a.x) * nx + (cy - a.y) * ny < 0) { nx = -nx; ny = -ny; }

  path();
  ctx.fillStyle = bodyGradient(ctx, 0, top, 0, bottom, sw);
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  // Planks along the slope, alternately tinted.
  const step = s * 0.26;
  for (let k = 0; k < 12; k++) {
    const off = k * step;
    ctx.fillStyle = k % 2 ? alpha(sw.dark, 0.12) : 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(a.x + nx * off - (b.x - a.x), a.y + ny * off - (b.y - a.y));
    ctx.lineTo(b.x + nx * off + (b.x - a.x), b.y + ny * off + (b.y - a.y));
    ctx.lineTo(b.x + nx * (off + step) + (b.x - a.x), b.y + ny * (off + step) + (b.y - a.y));
    ctx.lineTo(a.x + nx * (off + step) - (b.x - a.x), a.y + ny * (off + step) - (b.y - a.y));
    ctx.fill();
    ctx.strokeStyle = alpha(sw.outline, 0.25);
    ctx.lineWidth = Math.max(1, s * 0.02);
    ctx.beginPath();
    ctx.moveTo(a.x + nx * off - (b.x - a.x), a.y + ny * off - (b.y - a.y));
    ctx.lineTo(b.x + nx * off + (b.x - a.x), b.y + ny * off + (b.y - a.y));
    ctx.stroke();
  }
  // Polished lip on the slope.
  ctx.strokeStyle = alpha(sw.shine, 0.8);
  ctx.lineWidth = s * 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x + nx * s * 0.09, a.y + ny * s * 0.09);
  ctx.lineTo(b.x + nx * s * 0.09, b.y + ny * s * 0.09);
  ctx.stroke();
  // Shade along the base.
  const shade = ctx.createLinearGradient(0, bottom - s * 0.3, 0, bottom);
  shade.addColorStop(0, alpha(sw.outline, 0));
  shade.addColorStop(1, alpha(sw.outline, 0.3));
  ctx.fillStyle = shade;
  ctx.fillRect(Math.min(...xs), bottom - s * 0.3, Math.max(...xs) - Math.min(...xs), s * 0.3);
  ctx.restore();
  path();
  outline(ctx, sw, s);

  // A nail in every corner, set in towards the middle.
  const d = Math.max(2, s * 0.055);
  for (const q of pts) stud(ctx, q.x + (cx - q.x) * 0.38, q.y + (cy - q.y) * 0.38, d, METAL());
};

// ---- domino -----------------------------------------------------------------------

/** A chunky candy-coloured domino: bevelled face, a groove, and sunken pips. */
const tile: PartDraw = ({ ctx, shape, s, color }) => {
  const { w, h } = boxSize(shape, s);
  const sw = swatch(color);
  const r = w * 0.34;
  roundRect(ctx, -w / 2, -h / 2, w, h, r);
  const side = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  side.addColorStop(0, sw.light);
  side.addColorStop(0.5, sw.base);
  side.addColorStop(1, sw.dark);
  ctx.fillStyle = side;
  ctx.fill();
  // Raised face.
  const inset = w * 0.16;
  roundRect(ctx, -w / 2 + inset, -h / 2 + inset, w - inset * 2, h - inset * 2, r * 0.6);
  const face = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  face.addColorStop(0, sw.shine);
  face.addColorStop(0.25, sw.light);
  face.addColorStop(1, sw.base);
  ctx.fillStyle = face;
  ctx.fill();
  roundRect(ctx, -w / 2, -h / 2, w, h, r);
  outline(ctx, sw, s, 0.9);
  // Groove.
  ctx.lineCap = 'round';
  ctx.strokeStyle = alpha(sw.outline, 0.7);
  ctx.lineWidth = Math.max(1.5, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(-w * 0.22, 0);
  ctx.lineTo(w * 0.22, 0);
  ctx.stroke();
  ctx.strokeStyle = alpha(sw.shine, 0.9);
  ctx.lineWidth = Math.max(1, s * 0.018);
  ctx.beginPath();
  ctx.moveTo(-w * 0.2, s * 0.03);
  ctx.lineTo(w * 0.2, s * 0.03);
  ctx.stroke();
  // Pips: two on top, three below.
  const pr = w * 0.12;
  for (const y of [-h * 0.34, -h * 0.17, h * 0.15, h * 0.27, h * 0.39]) stud(ctx, 0, y, pr, sw, true);
  // Glint down the lit edge.
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = Math.max(1.5, w * 0.1);
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, -h * 0.4);
  ctx.lineTo(-w * 0.3, -h * 0.25);
  ctx.stroke();
};

// ---- trampoline -------------------------------------------------------------------

/** A trampoline bed: striped stretch fabric with a stitched hem, sagging when squashed. */
const bed: PartDraw = ({ ctx, shape, s, color, squash }) => {
  const { w, h } = boxSize(shape, s);
  const sw = swatch(color);
  const sag = squash * s * 0.35;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2);
    ctx.quadraticCurveTo(0, -h / 2 + sag * 2, w / 2, -h / 2);
    ctx.lineTo(w / 2, h / 2);
    ctx.quadraticCurveTo(0, h / 2 + sag * 2, -w / 2, h / 2);
    ctx.closePath();
  };
  path();
  ctx.fillStyle = bodyGradient(ctx, 0, -h / 2, 0, h / 2 + sag, sw);
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  const stripe = w / 9;
  for (let i = 0; i < 9; i += 2) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(-w / 2 + i * stripe, -h - sag, stripe, h * 3 + sag * 2);
  }
  // Sheen along the top.
  ctx.strokeStyle = alpha(sw.shine, 0.9);
  ctx.lineWidth = Math.max(1.5, h * 0.22);
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2 + h * 0.18);
  ctx.quadraticCurveTo(0, -h / 2 + h * 0.18 + sag * 2, w / 2, -h / 2 + h * 0.18);
  ctx.stroke();
  ctx.restore();
  path();
  outline(ctx, sw, s, 0.9);
};

/** Coil springs under a bed: a real helix, back turns in shade, front turns lit. */
const spring: PartDraw = ({ ctx, shape, s, squash }) => {
  const { w, h } = boxSize(shape, s);
  const sw = METAL();
  const depth = s * 0.42 * (1 - squash * 0.45);
  const turns = 4;
  const pitch = depth / turns;
  const rx = s * 0.085;
  const ry = Math.max(1.5, pitch * 0.32);
  const wire = Math.max(2, s * 0.04);
  for (const x of [-w * 0.3, 0, w * 0.3]) {
    const turn = (front: boolean) => {
      for (let i = 0; i < turns; i++) {
        const y = h / 2 + pitch * (i + 0.5);
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
        ctx.lineWidth = wire + line(s) * 0.7;
        ctx.strokeStyle = sw.outline;
        ctx.stroke();
        ctx.lineWidth = wire;
        ctx.strokeStyle = front ? sw.light : sw.dark;
        ctx.stroke();
        if (front) {
          ctx.lineWidth = wire * 0.35;
          ctx.strokeStyle = sw.shine;
          ctx.beginPath();
          ctx.ellipse(x, y, rx, ry, 0, Math.PI * 0.55, Math.PI * 0.85);
          ctx.stroke();
        }
      }
    };
    ctx.lineCap = 'round';
    turn(false);
    turn(true);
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
  if (painted[id]?.(p)) return;
  (PARTS[id] ?? plate)(p);
}
