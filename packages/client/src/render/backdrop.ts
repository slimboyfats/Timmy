/**
 * The scene behind the machine: a layered, softly lit landscape drawn once
 * per size (sky, sun glow, far mountains, rolling hills with trees, a deep
 * grassy ground), plus a cheap ambient layer drawn every frame (drifting
 * clouds, floating pollen) so the screen is never still.
 * Decoration is placed by a fixed little generator, so it never jumps.
 */
import { WORLD } from '@timmy/shared';
import { SCENE } from './palette.ts';
import { toScreen, type View } from './view.ts';
import { FRAMES, getArt, type Art } from './art.ts';

/** A tiny fixed generator for decoration placement (display only, not the sim). */
function lcg(seed: number) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

/** A smooth ridge line: a sum of sines, sampled every few pixels. */
function ridge(w: number, base: number, amp: number, waves: readonly [number, number][], phase: number) {
  const pts: { x: number; y: number }[] = [];
  for (let x = -20; x <= w + 20; x += 6) {
    let y = 0;
    for (const [f, a] of waves) y += a * Math.sin(x * f + phase * (1 + a));
    pts.push({ x, y: base - amp * y });
  }
  return pts;
}

function fillRidge(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], bottom: number, fill: string | CanvasGradient) {
  ctx.beginPath();
  ctx.moveTo(pts[0]!.x, bottom);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.lineTo(pts[pts.length - 1]!.x, bottom);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function strokeRidge(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], style: string, width: number) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, pts[i]!.x, pts[i]!.y);
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function ridgeY(pts: { x: number; y: number }[], x: number): number {
  const i = Math.max(0, Math.min(pts.length - 1, Math.round((x + 20) / 6)));
  return pts[i]!.y;
}

/** A round, two-tone lollipop tree. */
function tree(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, tint: number) {
  ctx.fillStyle = SCENE.treeTrunk;
  ctx.strokeStyle = 'rgba(40, 60, 30, 0.45)';
  ctx.lineWidth = Math.max(1, size * 0.07);
  ctx.beginPath();
  ctx.moveTo(x - size * 0.13, y + size * 0.1);
  ctx.lineTo(x - size * 0.08, y - size * 0.9);
  ctx.lineTo(x + size * 0.08, y - size * 0.9);
  ctx.lineTo(x + size * 0.13, y + size * 0.1);
  ctx.closePath();
  ctx.fill();
  const cy = y - size * 1.15;
  const r = size * 0.62;
  const g = ctx.createRadialGradient(x - r * 0.35, cy - r * 0.4, r * 0.1, x, cy, r * 1.1);
  g.addColorStop(0, SCENE.treeLeafLight);
  g.addColorStop(1, SCENE.treeLeaf);
  ctx.fillStyle = g;
  ctx.globalAlpha = tint;
  ctx.beginPath();
  ctx.arc(x, cy, r, 0, Math.PI * 2);
  ctx.arc(x - r * 0.55, cy + r * 0.35, r * 0.6, 0, Math.PI * 2);
  ctx.arc(x + r * 0.55, cy + r * 0.3, r * 0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.3, cy - r * 0.45, r * 0.3, r * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** A soft round bush. */
function bush(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const g = ctx.createLinearGradient(0, y - size, 0, y);
  g.addColorStop(0, SCENE.treeLeafLight);
  g.addColorStop(1, SCENE.treeLeaf);
  ctx.fillStyle = g;
  ctx.strokeStyle = 'rgba(30, 80, 30, 0.4)';
  ctx.lineWidth = Math.max(1, size * 0.08);
  ctx.beginPath();
  ctx.arc(x - size * 0.5, y - size * 0.3, size * 0.45, Math.PI, 0);
  ctx.arc(x, y - size * 0.5, size * 0.55, Math.PI, 0);
  ctx.arc(x + size * 0.5, y - size * 0.3, size * 0.45, Math.PI, 0);
  ctx.lineTo(x + size * 0.95, y);
  ctx.lineTo(x - size * 0.95, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** A small five-petal flower. */
function flower(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, petal: string) {
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd23a';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.6, 0, Math.PI * 2);
  ctx.fill();
}

/** Where the sun sits, so the glow and the rays agree. */
function sunAt(w: number, view: View) {
  const top = toScreen(view, 0, WORLD.height).y;
  return { x: w * 0.36, y: Math.max(view.scale * 0.7, top + view.scale * 0.55), r: view.scale * 0.6 };
}

/**
 * The painted backdrop: the landscape scaled to cover the screen with its
 * meadow meeting the play ground, the ground strip tiled along y = 0, and
 * bushes and a rock framing both ends of the world.
 */
function drawPainted(ctx: CanvasRenderingContext2D, w: number, h: number, view: View, art: Art) {
  const s = view.scale;
  const ground = view.originY;
  const img = art.backdrop;
  const row = img.height * FRAMES.backdropGroundRow;
  const k = Math.max(w / img.width, ground / row);
  const iw = img.width * k;
  ctx.fillStyle = '#7cc0f0';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, (w - iw) / 2, ground - row * k, iw, img.height * k);

  // Framing decorations, standing on the ground at the edges of the world.
  const left = toScreen(view, 0, 0).x, right = toScreen(view, WORLD.width, 0).x;
  const deco = (im: HTMLImageElement, x: number, height: number, mirror = false) => {
    const dh = s * height, dw = (im.width / im.height) * dh;
    ctx.save();
    ctx.translate(x, ground + s * 0.12);
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(im, -dw / 2, -dh, dw, dh);
    ctx.restore();
  };
  deco(art.deco.bush, left - s * 0.6, 1.6);
  deco(art.deco.grass, left + s * 0.25, 1.1);
  deco(art.deco.rock, right + s * 0.55, 1.0, true);
  deco(art.deco.berries, right - s * 0.1, 0.95, true);

  // The ground strip, tiled.
  const g = art.ground;
  const gh = s * 1.6;
  const gw = (g.width / g.height) * gh;
  const gy = ground - (FRAMES.groundTopRow / g.height) * gh;
  for (let x = -((w / 2) % gw) - gw; x < w; x += gw) ctx.drawImage(g, Math.floor(x), gy, Math.ceil(gw) + 1, gh);
  ctx.fillStyle = '#4a2a14';
  ctx.fillRect(0, gy + gh - 1, w, h);

  // A soft vignette pulls the eye to the middle.
  const vig = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.5, w / 2, h * 0.45, Math.max(w, h) * 0.85);
  vig.addColorStop(0, 'rgba(10, 30, 60, 0)');
  vig.addColorStop(1, 'rgba(10, 30, 60, 0.18)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

/** The backdrop. Drawn once per size into an offscreen canvas. */
export function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, view: View) {
  const art = getArt();
  if (art) return drawPainted(ctx, w, h, view, art);
  const s = view.scale;
  const ground = view.originY;
  const rand = lcg(7);

  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, SCENE.skyTop);
  sky.addColorStop(0.55, SCENE.skyMid);
  sky.addColorStop(1, SCENE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Sun glow.
  const sun = sunAt(w, view);
  const glow = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, s * 6);
  glow.addColorStop(0, SCENE.sunGlow);
  glow.addColorStop(0.25, 'rgba(255, 244, 200, 0.35)');
  glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Far mountains: hazy blue, with snow caps cut by a lower wavy line.
  const mountains = ridge(w, ground - s * 2.7, s * 0.9, [[0.0105, 1], [0.0047, 0.6], [0.023, 0.18]], 0.7);
  const mFill = ctx.createLinearGradient(0, ground - s * 4.5, 0, ground);
  mFill.addColorStop(0, SCENE.mountain);
  mFill.addColorStop(1, SCENE.mountainShade);
  const sunRays = raysSprite(sun.r, view.dpr);
  ctx.save();
  ctx.translate(sun.x, sun.y);
  ctx.rotate(0.2);
  ctx.drawImage(sunRays, -sun.r * 5, -sun.r * 5, sun.r * 10, sun.r * 10);
  ctx.restore();

  fillRidge(ctx, mountains, h, mFill);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(mountains[0]!.x, h);
  for (const p of mountains) ctx.lineTo(p.x, p.y);
  ctx.lineTo(mountains[mountains.length - 1]!.x, h);
  ctx.clip();
  const peakTop = Math.min(...mountains.map((p) => p.y));
  const snowLine = peakTop + s * 0.55;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(w + 20, 0);
  for (let x = w + 20; x >= -20; x -= 6) ctx.lineTo(x, snowLine + Math.sin(x * 0.06) * s * 0.08 + Math.sin(x * 0.017) * s * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  strokeRidge(ctx, mountains, 'rgba(255,255,255,0.6)', Math.max(1.5, s * 0.035));

  // Far hills with small trees.
  const far = ridge(w, ground - s * 1.7, s * 0.9, [[0.0035, 1], [0.009, 0.35]], 2.1);
  const farFill = ctx.createLinearGradient(0, ground - s * 3, 0, ground);
  farFill.addColorStop(0, SCENE.hillFar);
  farFill.addColorStop(1, SCENE.hillFarShade);
  fillRidge(ctx, far, h, farFill);
  strokeRidge(ctx, far, 'rgba(255,255,255,0.5)', Math.max(1.5, s * 0.04));
  for (let i = 0; i < 7; i++) {
    const x = ((i + 0.2 + rand() * 0.6) / 7) * w;
    tree(ctx, x, ridgeY(far, x) + s * 0.1, s * (0.26 + rand() * 0.12), 0.7);
  }

  // Mid hills with trees and bushes.
  const mid = ridge(w, ground - s * 0.75, s * 0.55, [[0.005, 1], [0.012, 0.3]], 4.2);
  const midFill = ctx.createLinearGradient(0, ground - s * 1.6, 0, ground);
  midFill.addColorStop(0, SCENE.hillMid);
  midFill.addColorStop(1, SCENE.hillMidShade);
  fillRidge(ctx, mid, h, midFill);
  strokeRidge(ctx, mid, 'rgba(255,255,255,0.55)', Math.max(2, s * 0.05));
  for (let i = 0; i < 5; i++) {
    const x = ((i + 0.15 + rand() * 0.7) / 5) * w;
    if (i % 2) tree(ctx, x, ridgeY(mid, x) + s * 0.12, s * (0.36 + rand() * 0.12), 0.9);
    else bush(ctx, x, ridgeY(mid, x) + s * 0.15, s * (0.28 + rand() * 0.12));
  }

  // Haze over the scenery so the gadgets in front always read first.
  const fog = ctx.createLinearGradient(0, 0, 0, ground);
  fog.addColorStop(0, 'rgba(235, 248, 255, 0)');
  fog.addColorStop(0.6, 'rgba(235, 248, 255, 0.12)');
  fog.addColorStop(1, 'rgba(235, 248, 255, 0.28)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, w, ground);

  // Ground: layered soil.
  const soil = ctx.createLinearGradient(0, ground, 0, h);
  soil.addColorStop(0, SCENE.soil);
  soil.addColorStop(0.5, SCENE.soilMid);
  soil.addColorStop(1, SCENE.soilDark);
  ctx.fillStyle = soil;
  ctx.fillRect(0, ground, w, h - ground);
  ctx.strokeStyle = 'rgba(90, 50, 20, 0.25)';
  ctx.lineWidth = Math.max(1.5, s * 0.04);
  for (const d of [0.55, 0.95]) {
    const y = ground + s * d;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 10) ctx.lineTo(x, y + Math.sin(x * 0.02 + d * 9) * s * 0.05);
    ctx.stroke();
  }
  for (let i = 0; i < w / (s * 0.5); i++) {
    const x = rand() * w;
    const y = ground + s * (0.35 + rand() * 0.9);
    const r = s * (0.04 + rand() * 0.06);
    ctx.fillStyle = rand() < 0.5 ? SCENE.stone : 'rgba(110, 65, 30, 0.5)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.4, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grass: a thick band with a scalloped lip, a lit top edge and tufts.
  const grassH = s * 0.3;
  const grassFill = ctx.createLinearGradient(0, ground - s * 0.05, 0, ground + grassH);
  grassFill.addColorStop(0, SCENE.grassLight);
  grassFill.addColorStop(0.35, SCENE.grass);
  grassFill.addColorStop(1, SCENE.grassDark);
  ctx.fillStyle = grassFill;
  ctx.beginPath();
  ctx.moveTo(-10, ground - s * 0.02);
  ctx.lineTo(w + 10, ground - s * 0.02);
  const scallop = s * 0.28;
  for (let x = w + 10; x >= -10 - scallop; x -= scallop) {
    ctx.quadraticCurveTo(x - scallop / 2, ground + grassH * 1.45, x - scallop, ground + grassH);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = SCENE.grassDark;
  ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(0, ground, w, Math.max(1.5, s * 0.04));
  // Tufts poking up behind the play surface.
  ctx.fillStyle = SCENE.grass;
  for (let i = 0; i < w / (s * 0.35); i++) {
    const x = rand() * w;
    const th = s * (0.08 + rand() * 0.1);
    ctx.beginPath();
    ctx.moveTo(x - th * 0.5, ground + 1);
    ctx.quadraticCurveTo(x - th * 0.2, ground - th * 0.6, x - th * 0.5, ground - th);
    ctx.quadraticCurveTo(x + th * 0.1, ground - th * 0.5, x + th * 0.1, ground + 1);
    ctx.quadraticCurveTo(x + th * 0.2, ground - th * 0.6, x + th * 0.6, ground - th * 0.8);
    ctx.quadraticCurveTo(x + th * 0.3, ground - th * 0.3, x + th * 0.5, ground + 1);
    ctx.fill();
  }
  const petals = ['#ffffff', '#ff8fb8', '#ffe066', '#9fd0ff'];
  for (let i = 0; i < w / (s * 1.6); i++) {
    const x = rand() * w;
    flower(ctx, x, ground + grassH * (0.35 + rand() * 0.5), s * 0.045, petals[i % petals.length]!);
  }

  // Vignette: pulls the eye to the middle.
  const vig = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.45, w / 2, h * 0.45, Math.max(w, h) * 0.85);
  vig.addColorStop(0, 'rgba(10, 30, 60, 0)');
  vig.addColorStop(1, 'rgba(10, 30, 60, 0.22)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

// ---- ambient layer ----------------------------------------------------------------

type Cloud = { sprite: HTMLCanvasElement; x: number; y: number; w: number; h: number; speed: number };

export type Ambient = {
  view: View;
  w: number;
  clouds: Cloud[];
  motes: { x: number; y: number; r: number; phase: number }[];
};

function cloudSprite(r: number, dpr: number, seed: number): HTMLCanvasElement {
  const rand = lcg(seed);
  const W = r * 4.4, H = r * 2.4;
  const c = document.createElement('canvas');
  c.width = Math.ceil(W * dpr);
  c.height = Math.ceil(H * dpr);
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);
  const puffs: [number, number, number][] = [];
  const n = 4 + Math.floor(rand() * 2);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    puffs.push([r * 0.7 + t * (W - r * 1.4), H * 0.62 - Math.sin(t * Math.PI) * r * (0.45 + rand() * 0.3), r * (0.45 + Math.sin(t * Math.PI) * 0.45)]);
  }
  const path = () => {
    ctx.beginPath();
    for (const [x, y, pr] of puffs) {
      ctx.moveTo(x + pr, y);
      ctx.arc(x, y, pr, 0, Math.PI * 2);
    }
    ctx.moveTo(W - r * 0.7, H * 0.7);
    ctx.ellipse(W / 2, H * 0.7, W / 2 - r * 0.7, H * 0.16, 0, 0, Math.PI * 2);
  };
  // Underside shade, then the lit body offset upwards.
  path();
  ctx.fillStyle = '#cfe3f2';
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  ctx.translate(0, -r * 0.1);
  path();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#f2f8fc');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  return c;
}

function raysSprite(r: number, dpr: number): HTMLCanvasElement {
  const R = r * 5;
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(R * 2 * dpr);
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);
  ctx.translate(R, R);
  const g = ctx.createRadialGradient(0, 0, r, 0, 0, R);
  g.addColorStop(0, 'rgba(255, 250, 215, 0.32)');
  g.addColorStop(1, 'rgba(255, 250, 215, 0)');
  ctx.fillStyle = g;
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, R, a, a + Math.PI / n / 1.4);
    ctx.closePath();
    ctx.fill();
  }
  // The sun disc with a soft rim.
  const d = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
  d.addColorStop(0, '#fffbe6');
  d.addColorStop(0.7, '#ffe680');
  d.addColorStop(1, '#ffcf3f');
  ctx.fillStyle = d;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = r * 0.12;
  ctx.stroke();
  return c;
}

export function makeAmbient(w: number, view: View): Ambient {
  const s = view.scale;
  const rand = lcg(42);
  const top = toScreen(view, 0, WORLD.height).y;
  const clouds: Cloud[] = [];
  for (let i = 0; i < (getArt() ? 0 : 5); i++) {
    const r = s * (0.38 + rand() * 0.35);
    const sprite = cloudSprite(r, view.dpr, 100 + i);
    clouds.push({
      sprite,
      x: rand() * (w + r * 4.4) - r * 4.4,
      y: top + s * (0.3 + rand() * 2.4),
      w: r * 4.4,
      h: r * 2.4,
      speed: s * (0.06 + rand() * 0.08),
    });
  }
  const motes = [];
  for (let i = 0; i < 14; i++) motes.push({ x: rand() * w, y: top + rand() * s * 7, r: s * (0.02 + rand() * 0.03), phase: rand() * 10 });
  return { view, w, clouds, motes };
}

/** Clouds and pollen: drawn every frame over the backdrop, under the gadgets. */
export function drawAmbient(ctx: CanvasRenderingContext2D, a: Ambient, time: number) {  for (const c of a.clouds) {
    const span = a.w + c.w;
    const x = ((((c.x + time * c.speed) % span) + span) % span) - c.w;
    ctx.drawImage(c.sprite, x, c.y + Math.sin(time * 0.4 + c.x) * a.view.scale * 0.04, c.w, c.h);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  for (const m of a.motes) {
    const x = (((m.x + time * a.view.scale * 0.15 + Math.sin(time * 0.7 + m.phase) * a.view.scale * 0.3) % a.w) + a.w) % a.w;
    const y = m.y + Math.sin(time * 0.9 + m.phase * 2) * a.view.scale * 0.25;
    ctx.globalAlpha = 0.35 + 0.35 * Math.sin(time * 1.3 + m.phase);
    ctx.beginPath();
    ctx.arc(x, y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
