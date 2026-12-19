/**
 * Browser entry for the determinism check and headless capture.
 * Exposes window.timmy; the Node scripts drive it through a WebDriver or Playwright.
 */
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { Run, hashSequence, initPhysics, m0RopeScene, type SceneSpec } from '@timmy/sim';
import { SAMPLE_MACHINE, buildScene, bundledContent } from '@timmy/content';
import { drawRun, type View } from './draw.ts';

const VIEW: View = { width: 560, height: 320, scale: 30, originX: 250, originY: 300 };

/** Scenes the Node scripts can ask for by name. */
export type SceneName = 'm0-rope-chain' | 'm0-rope-joint' | 'sample-machine';

function sceneByName(name: SceneName): SceneSpec {
  switch (name) {
    case 'm0-rope-chain':
      return m0RopeScene('chain');
    case 'm0-rope-joint':
      return m0RopeScene('rope-joint');
    case 'sample-machine':
      return buildScene(SAMPLE_MACHINE, bundledContent());
  }
}

async function hashes(name: SceneName, seed: number, ticks: number): Promise<number[]> {
  await initPhysics();
  return hashSequence(sceneByName(name), seed, ticks);
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

/** Render `ticks` ticks, keep every `every`-th frame; return a GIF and a contact sheet PNG (both base64). */
async function capture(
  name: SceneName,
  seed: number,
  ticks: number,
  every: number,
): Promise<{ gif: string; sheet: string; frames: number }> {
  await initPhysics();
  const scene = sceneByName(name);
  const run = new Run(scene, seed);
  const canvas = document.createElement('canvas');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

  const sheetCols = 4;
  const sheetRows = 3;
  const sheetEvery = Math.floor(ticks / (sheetCols * sheetRows));
  const thumbW = VIEW.width / 2;
  const thumbH = VIEW.height / 2;
  const sheet = document.createElement('canvas');
  sheet.width = thumbW * sheetCols;
  sheet.height = thumbH * sheetRows;
  const sctx = sheet.getContext('2d')!;

  const gif = GIFEncoder();
  let frames = 0;
  let thumbs = 0;
  for (let t = 0; t <= ticks; t++) {
    if (t > 0) run.step();
    const wantFrame = t % every === 0;
    const wantThumb = t % sheetEvery === 0 && thumbs < sheetCols * sheetRows;
    if (!wantFrame && !wantThumb) continue;
    drawRun(ctx, scene, run, VIEW);
    ctx.fillStyle = '#333';
    ctx.font = '14px monospace';
    ctx.fillText(`${name}  tick ${t}`, 8, 18);
    if (wantFrame) {
      const { data } = ctx.getImageData(0, 0, VIEW.width, VIEW.height);
      const palette = quantize(data, 64);
      gif.writeFrame(applyPalette(data, palette), VIEW.width, VIEW.height, {
        palette,
        delay: Math.round((every * 1000) / 60),
      });
      frames++;
    }
    if (wantThumb) {
      sctx.drawImage(canvas, (thumbs % sheetCols) * thumbW, Math.floor(thumbs / sheetCols) * thumbH, thumbW, thumbH);
      thumbs++;
    }
  }
  run.free();
  gif.finish();
  return {
    gif: toBase64(gif.bytes()),
    sheet: sheet.toDataURL('image/png').split(',')[1]!,
    frames,
  };
}

declare global {
  interface Window {
    timmy: { hashes: typeof hashes; capture: typeof capture };
  }
}

window.timmy = { hashes, capture };
document.title = 'timmy-ready';
