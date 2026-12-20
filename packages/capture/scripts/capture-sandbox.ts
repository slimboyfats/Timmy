/**
 * Headless capture of the Sandbox as a child sees it on a tablet:
 * screenshots of the editor, a drag-from-tray smoke check, and a GIF and
 * contact sheet of the sample machine running. Writes to captures/m1/.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import gifenc from 'gifenc';
import { chromium, devices, type Page } from 'playwright';
import { startPageServer } from './page-server.ts';

const OUT = fileURLToPath(new URL('../../../captures/m1/', import.meta.url));
const CLIENT = fileURLToPath(new URL('../../client/', import.meta.url));
/** iPad Air, landscape. */
const VIEWPORT = { width: 1180, height: 820 };

type Hooks = {
  go(): void;
  stop(): void;
  step(n: number): void;
  layout(): { placements: unknown[] };
  select(i: number | null): void;
};
const hooks = (page: Page) => page.evaluateHandle(() => (window as unknown as { __sandbox: Hooks }).__sandbox);

const { GIFEncoder, applyPalette, quantize } = gifenc;

mkdirSync(OUT, { recursive: true });
const server = await startPageServer(CLIENT);
const browser = await chromium.launch();
const failures: string[] = [];
try {
  // Screenshots a person looks at: device scale 2.
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 2, hasTouch: true });
  await page.goto(server.url + '?capture');
  await page.waitForFunction(() => 'document' in globalThis && (window as unknown as { __sandbox?: unknown }).__sandbox);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600); // let the tray finish sliding in
  await page.screenshot({ path: `${OUT}sandbox-edit.png` });

  await (await hooks(page)).evaluate((h) => h.select(2));
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}sandbox-selected.png` });
  await (await hooks(page)).evaluate((h) => h.select(null));

  // Smoke: drag the bouncy ball from the tray into the scene with the mouse.
  const before = await (await hooks(page)).evaluate((h) => h.layout().placements.length);
  const item = page.locator('[data-gadget="gadget.ball-bouncy"]');
  const box = (await item.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width / 2 + i * 10, box.y - i * 40);
  await page.screenshot({ path: `${OUT}sandbox-dragging.png` });
  await page.mouse.up();
  const after = await (await hooks(page)).evaluate((h) => h.layout().placements.length);
  if (after !== before + 1) failures.push(`drag from tray: expected ${before + 1} gadgets, got ${after}`);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}sandbox-placed.png` });
  await page.close();

  // Smoke: small screens must load and run without errors (a phone in
  // landscape is the minimum; a negative size once crashed the renderer there).
  for (const name of ['Pixel 7 landscape', 'Pixel 7', 'Galaxy Tab S4 landscape']) {
    const ctx = await browser.newContext({ ...devices[name] });
    const small = await ctx.newPage();
    const errors: string[] = [];
    small.on('pageerror', (e) => errors.push(String(e)));
    await small.goto(server.url + '?capture');
    await small.waitForFunction(() => (window as unknown as { __sandbox?: unknown }).__sandbox, null, { timeout: 15000 }).catch(() => undefined);
    await small.waitForTimeout(600); // let the tray finish sliding in
    await (await hooks(small)).evaluate((h) => { h.go(); h.step(240); }).catch((e) => errors.push(String(e)));
    if (name === 'Pixel 7 landscape') await small.screenshot({ path: `${OUT}sandbox-phone.png` });
    if (name === 'Galaxy Tab S4 landscape') await small.screenshot({ path: `${OUT}sandbox-android-tablet.png` });
    if (errors.length || (await small.locator('.crash').count())) failures.push(`${name}: ${errors.join('; ') || 'crash screen'}`);
    await ctx.close();
  }

  // The run, filmed by stepping the clock: device scale 1, frames read from the canvas.
  const film = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  await film.goto(server.url + '?capture');
  await film.waitForFunction(() => (window as unknown as { __sandbox?: unknown }).__sandbox);
  await film.evaluate(() => document.fonts.ready);
  await (await hooks(film)).evaluate((h) => h.go());
  await film.waitForTimeout(100);

  const W = 590, H = 410, TICKS = 540, EVERY = 3;
  const gif = GIFEncoder();
  const sheet: string[] = [];
  for (let t = 0; t <= TICKS; t += EVERY) {
    if (t > 0) await (await hooks(film)).evaluate((h, n) => h.step(n), EVERY);
    const frame = await film.evaluate(
      ({ W, H, thumb }) => {
        const src = document.querySelector('canvas.scene') as HTMLCanvasElement;
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(src, 0, 0, W, H);
        const px = ctx.getImageData(0, 0, W, H).data;
        let bin = '';
        for (let i = 0; i < px.length; i += 0x8000) bin += String.fromCharCode(...px.subarray(i, i + 0x8000));
        return { rgba: btoa(bin), jpeg: thumb ? c.toDataURL('image/jpeg', 0.85) : '' };
      },
      { W, H, thumb: t % 45 === 0 },
    );
    const rgba = new Uint8Array(Buffer.from(frame.rgba, 'base64'));
    const palette = quantize(rgba, 128);
    gif.writeFrame(applyPalette(rgba, palette), W, H, { palette, delay: Math.round((EVERY * 1000) / 60) });
    if (frame.jpeg) sheet.push(frame.jpeg);
  }
  gif.finish();
  writeFileSync(`${OUT}sandbox-run.gif`, gif.bytes());

  // Contact sheet: 4 × 3 thumbnails composed in the page.
  const sheetPng = await film.evaluate(async (thumbs) => {
    const cols = 4, tw = 295, th = 205;
    const c = document.createElement('canvas');
    c.width = cols * tw;
    c.height = Math.ceil(thumbs.length / cols) * th;
    const ctx = c.getContext('2d')!;
    for (let i = 0; i < thumbs.length; i++) {
      const img = new Image();
      img.src = thumbs[i]!;
      await img.decode();
      ctx.drawImage(img, (i % cols) * tw, Math.floor(i / cols) * th, tw, th);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect((i % cols) * tw, Math.floor(i / cols) * th, 84, 20);
      ctx.fillStyle = '#fff';
      ctx.font = '13px monospace';
      ctx.fillText(`tick ${i * 45}`, (i % cols) * tw + 6, Math.floor(i / cols) * th + 15);
    }
    return c.toDataURL('image/png').split(',')[1]!;
  }, sheet.slice(0, 12));
  writeFileSync(`${OUT}sandbox-run-sheet.png`, Buffer.from(sheetPng, 'base64'));
  await film.close();
} finally {
  await browser.close();
  await server.close();
}
console.log('captures/m1/: sandbox-edit.png, sandbox-selected.png, sandbox-dragging.png, sandbox-placed.png, sandbox-phone.png, sandbox-android-tablet.png, sandbox-run.gif, sandbox-run-sheet.png');
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
