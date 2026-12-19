/**
 * Gadget manifest schema (REQUIREMENTS §4). Two forms:
 *  - Source: what a content folder holds. May use `extends` (inherit a whole
 *    gadget) and `{ use: <id>, ...overrides }` for a material.
 *  - Resolved: flat, every reference replaced. The only form the game sees.
 * Units are metres, kilograms per square metre and degrees-free: angles are
 * steps of the angle table (15 degrees each).
 */
import { z } from 'zod';
import { isId } from './ids.ts';

export const GADGET_SCHEMA_VERSION = 1;

const id = (kind: 'gadget' | 'part' | 'material') =>
  z.string().refine((v) => isId(v, kind), { message: `must be a ${kind} id like ${kind}.name` });

export const Vec2Schema = z.object({ x: z.number(), y: z.number() }).strict();

const pos = z.number().positive().max(20);

export const ShapeSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ball'), radius: pos }).strict(),
  z.object({ type: z.literal('box'), width: pos, height: pos }).strict(),
  z
    .object({ type: z.literal('polygon'), points: z.array(Vec2Schema).min(3).max(8) })
    .strict(),
]);
export type Shape = z.infer<typeof ShapeSchema>;

export const ColliderSchema = z
  .object({
    shape: ShapeSchema,
    offset: Vec2Schema.optional(),
    /** Angle-table steps. */
    angleStep: z.number().int().optional(),
  })
  .strict();
export type Collider = z.infer<typeof ColliderSchema>;

export const MaterialSchema = z
  .object({
    bounce: z.number().min(0).max(1.5),
    friction: z.number().min(0).max(2),
    density: z.number().positive().max(50),
    /** A springy surface bounces whatever lands on it at its own bounce. */
    springy: z.boolean().optional(),
  })
  .strict();
export type Material = z.infer<typeof MaterialSchema>;

const MaterialRefSchema = MaterialSchema.partial()
  .extend({ use: id('material') })
  .strict();

export const MaterialManifestSchema = z
  .object({
    id: id('material'),
    schemaVersion: z.literal(GADGET_SCHEMA_VERSION),
    material: MaterialSchema,
  })
  .strict();
export type MaterialManifest = z.infer<typeof MaterialManifestSchema>;

/** Colours the parts kit knows. Looks follow function: pick by what it does. */
export const PALETTE = ['wood', 'metal', 'rubber', 'red', 'blue', 'green', 'yellow', 'purple'] as const;

export const LookPartSchema = z
  .object({
    part: id('part'),
    /** Which collider the part is drawn over; defaults to all of them. */
    collider: z.number().int().min(0).optional(),
    color: z.enum(PALETTE),
  })
  .strict();

export const LookSchema = z.object({ parts: z.array(LookPartSchema).min(1).max(6) }).strict();
export type Look = z.infer<typeof LookSchema>;

export const MetaSchema = z
  .object({
    /** Swedish display name, capitals (REQUIREMENTS §8). */
    name: z.string().min(1).max(24).regex(/^[A-ZÅÄÖ ]+$/, 'Swedish capitals only'),
    /** Words of the recorded vocabulary the name is built from. */
    words: z.array(z.string().regex(/^[a-zåäö]+$/)).min(1).max(3),
  })
  .strict();

export const BehaviourRefSchema = z
  .object({ id: z.string(), params: z.record(z.string(), z.number()).optional() })
  .strict();

const TagSchema = z.string().regex(/^#[a-z]+$/, 'tags look like #metal');
const SignalColour = z.enum(['red', 'blue', 'green', 'yellow']);

/** A gadget as stored in its content folder. */
export const GadgetSourceSchema = z
  .object({
    id: id('gadget'),
    schemaVersion: z.literal(GADGET_SCHEMA_VERSION),
    /** Inherit every field of another gadget; fields given here replace it. */
    extends: id('gadget').optional(),
    meta: MetaSchema.optional(),
    /** fixed: stays where it is placed. dynamic: moves under physics. */
    body: z.enum(['fixed', 'dynamic']).optional(),
    colliders: z.array(ColliderSchema).min(1).max(6).optional(),
    material: z.union([MaterialSchema, MaterialRefSchema]).optional(),
    tags: z.array(TagSchema).max(8).optional(),
    behaviours: z.array(BehaviourRefSchema).max(3).optional(),
    powered: SignalColour.optional(),
    look: LookSchema.optional(),
  })
  .strict();
export type GadgetSource = z.infer<typeof GadgetSourceSchema>;

/** A gadget after `extends` and `use` are resolved: flat and complete. */
export const GadgetSchema = z
  .object({
    id: id('gadget'),
    schemaVersion: z.literal(GADGET_SCHEMA_VERSION),
    meta: MetaSchema,
    body: z.enum(['fixed', 'dynamic']),
    colliders: z.array(ColliderSchema).min(1).max(6),
    material: MaterialSchema,
    tags: z.array(TagSchema).max(8),
    behaviours: z.array(BehaviourRefSchema).max(3),
    powered: SignalColour.optional(),
    look: LookSchema,
  })
  .strict();
export type Gadget = z.infer<typeof GadgetSchema>;
