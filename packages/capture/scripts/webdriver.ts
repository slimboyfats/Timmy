/**
 * Just enough W3C WebDriver to load a page and run a script, for browsers
 * Playwright cannot drive in the cloud (WebKitGTK via WebKitWebDriver).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const addr = s.address();
      s.close(() => (addr && typeof addr !== 'string' ? resolve(addr.port) : reject(new Error('no port'))));
    });
  });
}

async function call(base: string, method: string, path: string, body?: unknown): Promise<unknown> {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const json = (await res.json()) as { value: unknown };
  if (!res.ok) throw new Error(`${method} ${path}: ${JSON.stringify(json.value)}`);
  return json.value;
}

export type DriverSession = {
  run<T>(script: string, args: unknown[]): Promise<T>;
  close(): Promise<void>;
};

export async function startDriverSession(
  command: string[],
  capabilities: Record<string, unknown>,
  pageUrl: string,
): Promise<DriverSession> {
  const port = await freePort();
  const [cmd, ...args] = command;
  const proc: ChildProcess = spawn(cmd!, [...args, `--port=${port}`], { stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; ; i++) {
    try {
      await call(base, 'GET', '/status');
      break;
    } catch (e) {
      if (i > 100) {
        proc.kill();
        throw e;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  const session = (await call(base, 'POST', '/session', {
    capabilities: { alwaysMatch: capabilities },
  })) as { sessionId: string };
  const s = `/session/${session.sessionId}`;
  await call(base, 'POST', `${s}/timeouts`, { script: 120_000 });
  await call(base, 'POST', `${s}/url`, { url: pageUrl });
  for (let i = 0; (await call(base, 'GET', `${s}/title`)) !== 'timmy-ready'; i++) {
    if (i > 200) throw new Error('page did not load');
    await new Promise((r) => setTimeout(r, 100));
  }
  return {
    run: async <T,>(script: string, args: unknown[]) =>
      (await call(base, 'POST', `${s}/execute/async`, { script, args })) as T,
    close: async () => {
      await call(base, 'DELETE', s).catch(() => undefined);
      proc.kill();
    },
  };
}
