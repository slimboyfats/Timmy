/** The browsers the determinism check runs in, and how to reach each one here. */
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { startDriverSession } from './webdriver.ts';

export type BrowserRunner = {
  name: string;
  /** null when the browser is not installed; the reason says how to install it. */
  missing(): string | null;
  open(url: string): Promise<{ run<T>(fn: string, args: unknown[]): Promise<T>; close(): Promise<void> }>;
};

/** Calls window.timmy[fn](...args) and hands the result back through WebDriver's async callback. */
const ASYNC_CALL = `
  const done = arguments[arguments.length - 1];
  const [fn, args] = arguments;
  window.timmy[fn](...args).then(done, (e) => done({ error: String(e) }));
`;

function onPath(bin: string): string | null {
  try {
    return execFileSync('which', [bin], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const MINIBROWSER = '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser';

export const BROWSERS: BrowserRunner[] = [
  {
    name: 'chromium',
    missing: () => null,
    async open(url) {
      const browser = await chromium.launch();
      const page = await browser.newPage();
      await page.goto(url);
      await page.waitForFunction(() => document.title === 'timmy-ready');
      return {
        run: <T,>(fn: string, args: unknown[]) =>
          page.evaluate(
            ([f, a]) => (window as unknown as { timmy: Record<string, (...x: unknown[]) => unknown> }).timmy[f as string]!(...(a as unknown[])),
            [fn, args] as const,
          ) as Promise<T>,
        close: () => browser.close(),
      };
    },
  },
  {
    name: 'webkitgtk',
    missing: () =>
      onPath('WebKitWebDriver') && existsSync(MINIBROWSER) && onPath('xvfb-run')
        ? null
        : 'run `pnpm setup:browsers` (installs webkit2gtk-driver and xvfb from the Ubuntu archive)',
    async open(url) {
      const s = await startDriverSession(
        ['xvfb-run', '-a', 'WebKitWebDriver'],
        { 'webkitgtk:browserOptions': { binary: MINIBROWSER, args: ['--automation'] } },
        url,
      );
      return { run: <T,>(fn: string, args: unknown[]) => s.run<T>(ASYNC_CALL, [fn, args]), close: s.close };
    },
  },
  {
    name: 'firefox',
    missing: () => {
      const ff = onPath('firefox');
      if (!ff || ff.startsWith('/snap') || !onPath('geckodriver')) {
        return 'run `pnpm setup:browsers` (installs Firefox from the Ubuntu archive and geckodriver)';
      }
      return null;
    },
    async open(url) {
      const s = await startDriverSession(
        ['geckodriver'],
        {
          browserName: 'firefox',
          'moz:firefoxOptions': {
            args: ['-headless'],
            // No calls home from the test browser.
            prefs: { 'services.settings.server': 'http://127.0.0.1:9/', 'app.update.disabledForTesting': true },
          },
        },
        url,
      );
      return { run: <T,>(fn: string, args: unknown[]) => s.run<T>(ASYNC_CALL, [fn, args]), close: s.close };
    },
  },
];
