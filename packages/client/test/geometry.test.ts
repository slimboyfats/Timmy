import { describe, expect, it } from 'vitest';
import { angleOfStep } from '@timmy/sim';
import { bundledContent, gadgetBody } from '@timmy/content';
import { bodyBounds, hitBody } from '../src/sandbox/geometry.ts';

const content = bundledContent();

describe('hitBody', () => {
  it('hits a ball inside its radius and misses outside, with finger slop', () => {
    const body = gadgetBody(content.gadget('gadget.ball'), 5, 5, 0, false);
    expect(hitBody(body, { x: 5, y: 5 }, 0, { x: 5.2, y: 5 }, 0)).toBe(true);
    expect(hitBody(body, { x: 5, y: 5 }, 0, { x: 5.45, y: 5 }, 0)).toBe(false);
    expect(hitBody(body, { x: 5, y: 5 }, 0, { x: 5.45, y: 5 }, 0.25)).toBe(true);
  });

  it('follows rotation for a plank', () => {
    const body = gadgetBody(content.gadget('gadget.plank'), 0, 0, 6, false);
    const angle = angleOfStep(6); // 90 degrees: the plank stands up
    expect(hitBody(body, { x: 0, y: 0 }, angle, { x: 0, y: 1 }, 0)).toBe(true);
    expect(hitBody(body, { x: 0, y: 0 }, angle, { x: 1, y: 0 }, 0)).toBe(false);
  });

  it('respects the ramp slope and its flip', () => {
    const ramp = content.gadget('gadget.ramp');
    const plain = gadgetBody(ramp, 0, 0, 0, false);
    const flipped = gadgetBody(ramp, 0, 0, 0, true);
    // high corner is on the left unless flipped
    expect(hitBody(plain, { x: 0, y: 0 }, 0, { x: -1, y: 0.4 }, 0)).toBe(true);
    expect(hitBody(plain, { x: 0, y: 0 }, 0, { x: 1, y: 0.4 }, 0)).toBe(false);
    expect(hitBody(flipped, { x: 0, y: 0 }, 0, { x: 1, y: 0.4 }, 0)).toBe(true);
  });
});

describe('bodyBounds', () => {
  it('covers every collider of the trampoline', () => {
    const body = gadgetBody(content.gadget('gadget.trampoline'), 8, 0.3, 0, false);
    const b = bodyBounds(body, { x: 8, y: 0.3 }, 0);
    expect(b.minX).toBeCloseTo(8 - 0.98);
    expect(b.maxX).toBeCloseTo(8 + 0.98);
    expect(b.minY).toBeCloseTo(0);
    expect(b.maxY).toBeCloseTo(0.61);
  });
});
