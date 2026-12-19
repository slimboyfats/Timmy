/** Hand-built layouts: the Sandbox's starting machine and a determinism fixture. */
import type { Layout } from '@timmy/shared';

/** Ball, ramp, plank, trampoline, dominoes: every M1 gadget in one chain reaction. */
export const SAMPLE_MACHINE: Layout = {
  schemaVersion: 1,
  seed: 1,
  placements: [
    { gadget: 'gadget.ball', x: 1.2, y: 8.6, angleStep: 0, flipped: false },
    { gadget: 'gadget.ramp', x: 1.8, y: 6.6, angleStep: 0, flipped: false },
    { gadget: 'gadget.plank', x: 4.2, y: 5.4, angleStep: -2, flipped: false },
    { gadget: 'gadget.trampoline', x: 7.8, y: 0.3, angleStep: 0, flipped: false },
    { gadget: 'gadget.domino', x: 11.5, y: 0.55, angleStep: 0, flipped: false },
    { gadget: 'gadget.domino', x: 12.3, y: 0.55, angleStep: 0, flipped: false },
    { gadget: 'gadget.domino', x: 13.1, y: 0.55, angleStep: 0, flipped: false },
    { gadget: 'gadget.domino', x: 13.9, y: 0.55, angleStep: 0, flipped: false },
    { gadget: 'gadget.domino', x: 14.7, y: 0.55, angleStep: 0, flipped: false },
  ],
};
