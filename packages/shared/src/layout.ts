/** A machine layout: where gadgets are placed. Sandbox saves and puzzles use it. */
import { z } from 'zod';
import { isId } from './ids.ts';

export const LAYOUT_SCHEMA_VERSION = 1;

/** The play area in metres; origin at bottom-left, y up. */
export const WORLD = { width: 16, height: 10 } as const;

export const PlacementSchema = z
  .object({
    gadget: z.string().refine((v) => isId(v, 'gadget'), 'must be a gadget id'),
    x: z.number().min(0).max(WORLD.width),
    y: z.number().min(0).max(WORLD.height),
    /** Angle-table steps (15 degrees each). */
    angleStep: z.number().int(),
    flipped: z.boolean(),
  })
  .strict();
export type Placement = z.infer<typeof PlacementSchema>;

export const LayoutSchema = z
  .object({
    schemaVersion: z.literal(LAYOUT_SCHEMA_VERSION),
    seed: z.number().int().nonnegative(),
    placements: z.array(PlacementSchema).max(60),
  })
  .strict();
export type Layout = z.infer<typeof LayoutSchema>;
