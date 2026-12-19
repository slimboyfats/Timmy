/** The Sandbox machine is kept on the device only (REQUIREMENTS §1, §8). */
import { LayoutSchema, type Layout } from '@timmy/shared';

const KEY = 'timmy.sandbox.layout.v1';

export function loadLayout(): Layout | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = LayoutSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveLayout(layout: Layout): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(layout));
  } catch {
    // Storage full or blocked: the Sandbox still works, it just won't remember.
  }
}
