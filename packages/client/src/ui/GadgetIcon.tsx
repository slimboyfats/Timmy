/** A gadget drawn by the real renderer, fitted into a tray button. */
import { useEffect, useRef } from 'react';
import type { Gadget } from '@timmy/shared';
import { gadgetBody } from '@timmy/content';
import { drawGadget } from '../render/renderer.ts';
import { bodyBounds } from '../sandbox/geometry.ts';

export function GadgetIcon({ gadget, size }: { gadget: Gadget; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const body = gadgetBody(gadget, 0, 0, 0, false);
    const b = bodyBounds(body, { x: 0, y: 0 }, 0);
    const span = Math.max(b.maxX - b.minX, b.maxY - b.minY + 0.3);
    const scale = (size * 0.78) / span;
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2 - 0.1;
    drawGadget(
      ctx,
      { scale, originX: size / 2 - cx * scale, originY: size / 2 + cy * scale, dpr },
      { gadget, body, pose: { x: 0, y: 0, angle: 0 } },
      0,
    );
  }, [gadget, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden="true" />;
}
