/**
 * Display-only juice: squash and stretch, wobbles, dust, sparks, impact
 * rings and speed trails. It watches body poses after each sim tick and
 * never writes to the sim, so runs stay deterministic; it is itself stepped
 * at the fixed tick rate so headless captures look the same as play.
 */
import { SCENE } from './palette.ts';
import { toScreen, type View } from './view.ts';

const DT = 1 / 60;
/** Change of velocity (m per tick) that counts as an impact. */
const IMPACT = 0.035;
/** Speed (m per tick) above which a ball leaves a trail. */
const TRAIL_SPEED = 0.07;

type Spring = { x: number; v: number };

type Particle = {
  kind: 'dust' | 'spark' | 'ring' | 'star';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  age: number;
  size: number;
  spin: number;
  color: string;
};

export type FxBody = {
  x: number;
  y: number;
  dynamic: boolean;
  /** Rough radius in metres, for contact points and finding what was hit. */
  radius: number;
  round: boolean;
  color: string;
};

type Track = { x: number; y: number; vx: number; vy: number; trail: { x: number; y: number }[]; axis: number };

/** What the renderer needs to deform one gadget. */
export type Deform = { squash: number; axis: number; stretch: number; stretchAxis: number };

export class Fx {
  private particles: Particle[] = [];
  private tracks: (Track | undefined)[] = [];
  private springs: Spring[] = [];
  private acc = 0;
  private seed = 1;

  reset() {
    this.particles = [];
    this.tracks = [];
    this.springs = [];
    this.acc = 0;
  }

  private rand() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  private spring(i: number): Spring {
    let sp = this.springs[i];
    if (!sp) sp = this.springs[i] = { x: 0, v: 0 };
    return sp;
  }

  /** Feed the poses after one sim tick, then advance the effects by one tick. */
  observe(bodies: readonly FxBody[]) {
    bodies.forEach((b, i) => {
      if (!b.dynamic) return;
      const t = this.tracks[i];
      if (!t) {
        this.tracks[i] = { x: b.x, y: b.y, vx: 0, vy: 0, trail: [], axis: 0 };
        return;
      }
      const vx = b.x - t.x, vy = b.y - t.y;
      const dvx = vx - t.vx, dvy = vy - t.vy;
      const dv = Math.hypot(dvx, dvy);
      if (dv > IMPACT && t.trail.length + Math.hypot(t.vx, t.vy) > 0) {
        const nx = dvx / dv, ny = dvy / dv;
        const strength = Math.min(1, dv / 0.18);
        const cx = b.x - nx * b.radius, cy = b.y - ny * b.radius;
        this.impact(cx, cy, nx, ny, strength, b.color);
        // Squash the body flat against what it hit…
        const sp = this.spring(i);
        sp.v -= strength * (b.round ? 0.42 : 0.2);
        t.axis = Math.atan2(-ny, nx);
        // …and kick whatever it hit into a wobble.
        let best = -1, bestD = 0.35;
        bodies.forEach((o, j) => {
          if (o.dynamic) return;
          const d = Math.hypot(o.x - cx, o.y - cy) - o.radius;
          if (d < bestD) { bestD = d; best = j; }
        });
        if (best >= 0) this.spring(best).v -= strength * 0.45;
      }
      t.x = b.x; t.y = b.y; t.vx = vx; t.vy = vy;
      if (b.round && Math.hypot(vx, vy) > TRAIL_SPEED) {
        t.trail.unshift({ x: b.x, y: b.y });
        if (t.trail.length > 9) t.trail.pop();
      } else if (t.trail.length) {
        t.trail.pop();
      }
    });
    this.tick();
  }

  /** Advance by real seconds when not running (placement pops, settling dust). */
  update(dt: number) {
    this.acc = Math.min(this.acc + dt, 0.25);
    while (this.acc >= DT) {
      this.acc -= DT;
      this.tick();
    }
  }

  /** A gadget was just placed: a squashy pop and a ring of dust. */
  place(i: number, x: number, y: number, radius: number) {
    const sp = this.spring(i);
    sp.x = -0.55;
    sp.v = 0;
    this.burst(x, y - radius * 0.6, radius, 10);
  }

  private tick() {
    for (const sp of this.springs) {
      if (!sp) continue;
      sp.v += (-0.09 * sp.x - 0.085 * sp.v);
      sp.x += sp.v;
      sp.x = Math.max(-0.85, Math.min(0.85, sp.x));
    }
    const alive: Particle[] = [];
    for (const p of this.particles) {
      p.age += DT;
      if (p.age >= p.life) continue;
      p.x += p.vx * DT;
      p.y += p.vy * DT;
      if (p.kind === 'spark' || p.kind === 'star') p.vy -= 9 * DT;
      else { p.vx *= 0.94; p.vy *= 0.94; }
      alive.push(p);
    }
    this.particles = alive;
  }

  private burst(x: number, y: number, r: number, n: number) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      this.particles.push({
        kind: 'dust', x: x + Math.cos(a) * r * 0.5, y, vx: Math.cos(a) * 1.6, vy: Math.abs(Math.sin(a)) * 0.6 + 0.2,
        life: 0.45 + this.rand() * 0.2, age: 0, size: 0.09 + this.rand() * 0.07, spin: 0, color: '#ffffff',
      });
    }
  }

  private impact(x: number, y: number, nx: number, ny: number, strength: number, color: string) {
    const tx = -ny, ty = nx;
    const puffs = 3 + Math.round(strength * 6);
    for (let k = 0; k < puffs; k++) {
      const side = k % 2 ? 1 : -1;
      const sp = (0.6 + this.rand() * 1.6) * (0.5 + strength);
      this.particles.push({
        kind: 'dust', x, y,
        vx: tx * side * sp + nx * 0.4, vy: ty * side * sp + ny * 0.4,
        life: 0.35 + this.rand() * 0.35, age: 0, size: 0.06 + this.rand() * 0.08 * (0.5 + strength), spin: 0, color: '#ffffff',
      });
    }
    if (strength > 0.25) {
      this.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.35, age: 0, size: 0.25 + strength * 0.5, spin: 0, color: '#ffffff' });
      const sparks = Math.round(strength * 7);
      for (let k = 0; k < sparks; k++) {
        const a = Math.atan2(ny, nx) + (this.rand() - 0.5) * 2.2;
        const sp = 2 + this.rand() * 3 * strength;
        this.particles.push({
          kind: k % 3 === 0 ? 'star' : 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 0.4 + this.rand() * 0.35, age: 0, size: k % 3 === 0 ? 0.11 : 0.05, spin: this.rand() * 6,
          color: k % 2 ? '#fff4a8' : color,
        });
      }
    }
  }

  deform(i: number): Deform {
    const sp = this.springs[i];
    const t = this.tracks[i];
    const speed = t ? Math.hypot(t.vx, t.vy) : 0;
    return {
      squash: sp ? sp.x : 0,
      axis: t ? t.axis : -Math.PI / 2,
      stretch: Math.min(0.16, Math.max(0, speed - 0.05) * 1.1),
      stretchAxis: t ? Math.atan2(-t.vy, t.vx) : 0,
    };
  }

  /** Speed trails behind fast balls: under the gadgets. */
  drawUnder(ctx: CanvasRenderingContext2D, view: View, bodies: readonly FxBody[]) {
    const s = view.scale;
    this.tracks.forEach((t, i) => {
      const b = bodies[i];
      if (!t || !b || t.trail.length < 2) return;
      const n = t.trail.length;
      for (let k = 1; k < n; k++) {
        const p = toScreen(view, t.trail[k]!.x, t.trail[k]!.y);
        const f = 1 - k / n;
        ctx.globalAlpha = 0.35 * f;
        ctx.fillStyle = k % 2 ? '#ffffff' : SCENE.skyBottom;
        ctx.beginPath();
        ctx.arc(p.x, p.y, b.radius * s * (0.3 + 0.65 * f), 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }

  /** Dust, sparks and rings: over the gadgets. */
  drawOver(ctx: CanvasRenderingContext2D, view: View) {
    const s = view.scale;
    for (const p of this.particles) {
      const q = toScreen(view, p.x, p.y);
      const t = p.age / p.life;
      if (p.kind === 'dust') {
        ctx.globalAlpha = 0.85 * (1 - t);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(q.x, q.y, p.size * s * (0.6 + t * 1.2), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = 0.8 * (1 - t);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, s * 0.06 * (1 - t));
        ctx.beginPath();
        ctx.ellipse(q.x, q.y, p.size * s * (0.3 + t), p.size * s * (0.3 + t) * 0.7, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'spark') {
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = p.color;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2, p.size * s);
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.lineTo(q.x - p.vx * s * 0.03, q.y + p.vy * s * 0.03);
        ctx.stroke();
      } else {
        ctx.globalAlpha = 1 - t * t;
        star(ctx, q.x, q.y, p.size * s * (1 - t * 0.4), p.spin + p.age * 8, p.color);
      }
    }
    ctx.globalAlpha = 1;
  }
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 70, 0, 0.6)';
  ctx.lineWidth = Math.max(1, r * 0.18);
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}
