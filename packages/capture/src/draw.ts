/**
 * Minimal Canvas 2D drawing of a run, for capture only. The game renderer
 * with the parts kit arrives in @timmy/client (M1-M2).
 */
import type { Run, SceneSpec } from '@timmy/sim';

export type View = { width: number; height: number; scale: number; originX: number; originY: number };

const BG = '#f6f1e7';
const FIXED = '#5b4a3a';
const BALL = '#d9483b';
const LINK = '#c9a227';
const BOX = '#4f86c6';

export function drawRun(ctx: CanvasRenderingContext2D, scene: SceneSpec, run: Run, view: View): void {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, view.width, view.height);
  for (let i = 0; i < scene.bodies.length; i++) {
    const spec = scene.bodies[i]!;
    const s = run.bodyState(i);
    ctx.save();
    ctx.translate(view.originX + s.x * view.scale, view.originY - s.y * view.scale);
    ctx.rotate(-s.angle);
    for (const c of spec.colliders) {
      const shape = c.shape;
      ctx.save();
      ctx.translate((c.offset?.x ?? 0) * view.scale, -(c.offset?.y ?? 0) * view.scale);
      ctx.rotate(-(c.angle ?? 0));
      if (shape.type === 'polygon') {
        ctx.fillStyle = spec.kind === 'fixed' ? FIXED : BOX;
        ctx.beginPath();
        shape.points.forEach((p, k) => (k ? ctx.lineTo(p.x * view.scale, -p.y * view.scale) : ctx.moveTo(p.x * view.scale, -p.y * view.scale)));
        ctx.closePath();
        ctx.fill();
      } else if (shape.type === 'ball') {
        ctx.fillStyle = spec.kind === 'fixed' ? FIXED : BALL;
        ctx.beginPath();
        ctx.arc(0, 0, shape.radius * view.scale, 0, Math.PI * 2);
        ctx.fill();
        if (spec.kind !== 'fixed') {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(shape.radius * view.scale, 0);
          ctx.stroke();
        }
      } else {
        const w = shape.halfWidth * view.scale;
        const h = shape.halfHeight * view.scale;
        ctx.fillStyle = spec.kind === 'fixed' ? FIXED : shape.halfHeight < 0.1 ? LINK : BOX;
        ctx.fillRect(-w, -h, w * 2, h * 2);
        if (spec.kind !== 'fixed' && shape.halfHeight >= 0.1) {
          ctx.strokeStyle = '#2d4f78';
          ctx.lineWidth = 2;
          ctx.strokeRect(-w + 1, -h + 1, w * 2 - 2, h * 2 - 2);
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }
  // Rope joints have no body of their own: draw them as a line.
  for (let i = 0; i < scene.joints.length; i++) {
    const j = scene.joints[i]!;
    if (j.type !== 'rope') continue;
    const a = run.bodyState(j.a);
    const b = run.bodyState(j.b);
    ctx.strokeStyle = LINK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(view.originX + a.x * view.scale, view.originY - a.y * view.scale);
    ctx.lineTo(view.originX + b.x * view.scale, view.originY - b.y * view.scale);
    ctx.stroke();
  }
}
