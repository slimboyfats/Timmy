/**
 * The angle table. Placement angles come in fixed steps so layouts are exact
 * and no gadget needs trigonometry. Multiplying a constant by an integer is
 * exact IEEE arithmetic, so every engine gets the same radians.
 */
export const ANGLE_STEPS = 24; // 15 degrees each

const STEP = Math.PI / 12;

/** Radians for step `i` (any integer; wraps). */
export function angleOfStep(i: number): number {
  const k = ((i % ANGLE_STEPS) + ANGLE_STEPS) % ANGLE_STEPS;
  return k * STEP;
}
