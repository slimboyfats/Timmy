/**
 * Headless capture of the M0 rope scene: a GIF and a contact sheet per rope
 * style, rendered in Chromium, written to captures/m0/ for review.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { SceneName } from '../src/page.ts';
import { BROWSERS } from './browsers.ts';
import { startPageServer } from './page-server.ts';

const OUT = fileURLToPath(new URL('../../../captures/m0/', import.meta.url));
const STYLES: [SceneName, string][] = [['m0-rope-chain', 'chain'], ['m0-rope-joint', 'rope-joint']];

mkdirSync(OUT, { recursive: true });
const server = await startPageServer();
const page = await BROWSERS.find((b) => b.name === 'chromium')!.open(server.url);
try {
  for (const [scene, style] of STYLES) {
    const r = await page.run<{ gif: string; sheet: string; frames: number }>('capture', [scene, 1, 480, 2]);
    writeFileSync(`${OUT}rope-${style}.gif`, Buffer.from(r.gif, 'base64'));
    writeFileSync(`${OUT}rope-${style}-sheet.png`, Buffer.from(r.sheet, 'base64'));
    console.log(`captures/m0/rope-${style}.gif (${r.frames} frames), captures/m0/rope-${style}-sheet.png`);
  }
} finally {
  await page.close();
  await server.close();
}
