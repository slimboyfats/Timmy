/** World metres (y up) to canvas pixels (y down). */
export type View = { scale: number; originX: number; originY: number; dpr: number };

export function toScreen(v: View, x: number, y: number): { x: number; y: number } {
  return { x: v.originX + x * v.scale, y: v.originY - y * v.scale };
}

export function toWorld(v: View, px: number, py: number): { x: number; y: number } {
  return { x: (px - v.originX) / v.scale, y: (v.originY - py) / v.scale };
}

/** Fit a world of `w` × `h` metres into a box, centred, leaving `pad` pixels. */
export function fitView(boxW: number, boxH: number, w: number, h: number, pad: number, dpr: number): View {
  const scale = Math.min((boxW - pad * 2) / w, (boxH - pad * 2) / h);
  return {
    scale,
    originX: (boxW - w * scale) / 2,
    originY: boxH - (boxH - h * scale) / 2,
    dpr,
  };
}
