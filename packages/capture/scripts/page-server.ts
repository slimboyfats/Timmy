/** Build the capture page with Vite and serve it on localhost. */
import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const CAPTURE_ROOT = fileURLToPath(new URL('..', import.meta.url));

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
};

const TYPES_EXTRA: Record<string, string> = { '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff' };

/**
 * Build a Vite app (the capture page by default, or another package root such
 * as the client) and serve it on localhost.
 */
export async function startPageServer(
  root: string = CAPTURE_ROOT,
): Promise<{ url: string; close: () => Promise<void> }> {
  const OUT = join(root, 'dist', 'page');
  await build({
    root,
    logLevel: 'warn',
    build: { outDir: OUT, emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 4096 },
  });
  const server: Server = createServer(async (req, res) => {
    const path = normalize(new URL(req.url ?? '/', 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
    try {
      const body = await readFile(join(OUT, path));
      res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? TYPES_EXTRA[extname(path)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('no server address');
  return {
    url: `http://127.0.0.1:${addr.port}/index.html`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
