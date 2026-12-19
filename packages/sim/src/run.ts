import { hashFloat64 } from './hash.ts';
import { PhysicsWorld } from './physics.ts';
import { Prng } from './prng.ts';
import type { BodyState, SceneSpec } from './types.ts';

const STATE_PER_BODY = 6;

/**
 * A run owns the tick counter, the seeded PRNG and the world.
 * Time is the tick number; there is no wall clock.
 */
export class Run {
  readonly prng: Prng;
  readonly #world: PhysicsWorld;
  readonly #buffer: Float64Array;
  #tick = 0;

  constructor(scene: SceneSpec, seed: number) {
    this.prng = new Prng(seed);
    this.#world = new PhysicsWorld(scene);
    this.#buffer = new Float64Array(2 + this.#world.bodyCount * STATE_PER_BODY);
  }

  get tick(): number {
    return this.#tick;
  }

  /** Advance one fixed tick and return the state hash after it. */
  step(): number {
    this.#world.step();
    this.#tick++;
    return this.hash();
  }

  /** Hash of tick, PRNG state and every body's position, rotation and velocity. */
  hash(): number {
    this.#buffer[0] = this.#tick;
    this.#buffer[1] = this.prng.state;
    this.#world.writeState(this.#buffer, 2);
    return hashFloat64(this.#buffer);
  }

  bodyState(handle: number): BodyState {
    return this.#world.bodyState(handle);
  }

  get bodyCount(): number {
    return this.#world.bodyCount;
  }

  free(): void {
    this.#world.free();
  }
}

/** Run a scene for `ticks` ticks and return the hash after each one. */
export function hashSequence(scene: SceneSpec, seed: number, ticks: number): number[] {
  const run = new Run(scene, seed);
  const out: number[] = [];
  for (let i = 0; i < ticks; i++) out.push(run.step());
  run.free();
  return out;
}
