/**
 * The physics adapter: the only module that imports Rapier.
 * Everything outside it sees kernel types (BodySpec, JointSpec, BodyState).
 */
import RAPIER from '@dimforge/rapier2d-deterministic-compat';
import type { BodySpec, BodyState, JointSpec, SceneSpec, ShapeSpec } from './types.ts';

/** Fixed tick: 60 ticks per simulated second. */
export const TICK_HZ = 60;

/**
 * Solver iterations per tick. Rapier's default (4) lets a chain of light links
 * holding a heavy ball stretch by more than half a metre; 16 keeps the M0 rope
 * within 4 cm. Changing this changes every golden hash.
 */
export const SOLVER_ITERATIONS = 16;

let ready: Promise<void> | undefined;

/** Load the physics engine. Call once before creating a run. */
export function initPhysics(): Promise<void> {
  ready ??= RAPIER.init();
  return ready;
}

function colliderFor(shape: ShapeSpec): RAPIER.ColliderDesc {
  switch (shape.type) {
    case 'ball':
      return RAPIER.ColliderDesc.ball(shape.radius);
    case 'box':
      return RAPIER.ColliderDesc.cuboid(shape.halfWidth, shape.halfHeight);
    case 'polygon': {
      const pts = new Float32Array(shape.points.length * 2);
      for (let i = 0; i < shape.points.length; i++) {
        pts[i * 2] = shape.points[i]!.x;
        pts[i * 2 + 1] = shape.points[i]!.y;
      }
      const desc = RAPIER.ColliderDesc.convexHull(pts);
      if (!desc) throw new Error('polygon is not a valid convex shape');
      return desc;
    }
  }
}

export class PhysicsWorld {
  readonly #world: RAPIER.World;
  readonly #bodies: RAPIER.RigidBody[] = [];

  constructor(scene: SceneSpec) {
    this.#world = new RAPIER.World(scene.gravity);
    this.#world.timestep = 1 / TICK_HZ;
    this.#world.numSolverIterations = SOLVER_ITERATIONS;
    // Bodies, then joints, each in array order: creation order is part of determinism.
    for (let i = 0; i < scene.bodies.length; i++) this.#addBody(scene.bodies[i]!);
    for (let i = 0; i < scene.joints.length; i++) this.#addJoint(scene.joints[i]!);
  }

  #addBody(spec: BodySpec): void {
    const desc =
      spec.kind === 'fixed' ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic();
    desc.setTranslation(spec.position.x, spec.position.y);
    if (spec.angle !== undefined) desc.setRotation(spec.angle);
    const body = this.#world.createRigidBody(desc);
    for (let i = 0; i < spec.colliders.length; i++) {
      const c = spec.colliders[i]!;
      const collider = colliderFor(c.shape)
        .setDensity(spec.material.density)
        .setFriction(spec.material.friction)
        .setRestitution(spec.material.restitution);
      if (spec.material.restitutionCombine === 'max') {
        collider.setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max);
      }
      if (c.offset) collider.setTranslation(c.offset.x, c.offset.y);
      if (c.angle !== undefined) collider.setRotation(c.angle);
      this.#world.createCollider(collider, body);
    }
    this.#bodies.push(body);
  }

  #addJoint(spec: JointSpec): void {
    const a = this.#bodies[spec.a];
    const b = this.#bodies[spec.b];
    if (!a || !b) throw new Error(`joint references missing body ${spec.a} or ${spec.b}`);
    const data =
      spec.type === 'revolute'
        ? RAPIER.JointData.revolute(spec.anchorA, spec.anchorB)
        : RAPIER.JointData.rope(spec.length, spec.anchorA, spec.anchorB);
    this.#world.createImpulseJoint(data, a, b, true);
  }

  get bodyCount(): number {
    return this.#bodies.length;
  }

  step(): void {
    this.#world.step();
  }

  bodyState(handle: number): BodyState {
    const body = this.#bodies[handle];
    if (!body) throw new Error(`no body ${handle}`);
    const t = body.translation();
    const v = body.linvel();
    return { x: t.x, y: t.y, angle: body.rotation(), vx: v.x, vy: v.y, omega: body.angvel() };
  }

  /** Write every body's state into `out` in creation order, six numbers per body. */
  writeState(out: Float64Array, offset: number): void {
    let o = offset;
    for (let i = 0; i < this.#bodies.length; i++) {
      const body = this.#bodies[i]!;
      const t = body.translation();
      const v = body.linvel();
      out[o++] = t.x;
      out[o++] = t.y;
      out[o++] = body.rotation();
      out[o++] = v.x;
      out[o++] = v.y;
      out[o++] = body.angvel();
    }
  }

  free(): void {
    this.#world.free();
  }
}
