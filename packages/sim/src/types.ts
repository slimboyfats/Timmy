export type Vec2 = { readonly x: number; readonly y: number };

export type ShapeSpec =
  | { readonly type: 'ball'; readonly radius: number }
  | { readonly type: 'box'; readonly halfWidth: number; readonly halfHeight: number }
  /** Convex polygon; points in body space, counter-clockwise. */
  | { readonly type: 'polygon'; readonly points: readonly Vec2[] };

export type MaterialSpec = {
  readonly density: number;
  readonly friction: number;
  readonly restitution: number;
  /**
   * How restitution combines with the other body's. 'average' (default) is
   * Rapier's default; 'max' lets one springy surface bounce anything.
   */
  readonly restitutionCombine?: 'average' | 'max';
};

/** One collider on a body, placed relative to the body's origin. */
export type ColliderSpec = {
  readonly shape: ShapeSpec;
  readonly offset?: Vec2;
  /** Radians; take values from the angle table, never from trigonometry. */
  readonly angle?: number;
};

export type BodySpec = {
  readonly kind: 'dynamic' | 'fixed';
  readonly position: Vec2;
  /** Radians; take values from the angle table. */
  readonly angle?: number;
  readonly colliders: readonly ColliderSpec[];
  readonly material: MaterialSpec;
};

/** Index of a body in creation order. Stable for the life of a run. */
export type BodyHandle = number;

export type JointSpec =
  | {
      readonly type: 'revolute';
      readonly a: BodyHandle;
      readonly b: BodyHandle;
      readonly anchorA: Vec2;
      readonly anchorB: Vec2;
    }
  | {
      readonly type: 'rope';
      readonly a: BodyHandle;
      readonly b: BodyHandle;
      readonly anchorA: Vec2;
      readonly anchorB: Vec2;
      readonly length: number;
    };

export type SceneSpec = {
  readonly gravity: Vec2;
  readonly bodies: readonly BodySpec[];
  readonly joints: readonly JointSpec[];
};

export type BodyState = {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly vx: number;
  readonly vy: number;
  readonly omega: number;
};
