import '@fontsource/nunito/900.css';
import './styles.css';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { bundledContent } from '@timmy/content';
import { initPhysics } from '@timmy/sim';
import { loadArt } from './render/art.ts';
import { Sandbox } from './sandbox/Sandbox.tsx';
import { CrashScreen, ErrorBoundary, describe } from './ui/Crash.tsx';

/** ?capture turns off the real-time loop so headless capture can step the clock. */
const captureMode = new URLSearchParams(location.search).has('capture');

/** Errors outside React (event handlers, animation frames, promises) also end on the crash screen. */
let reportCrash: (message: string) => void = () => undefined;
window.addEventListener('error', (e) => reportCrash(describe(e.error ?? e.message)));
window.addEventListener('unhandledrejection', (e) => reportCrash(describe(e.reason)));

function App() {
  const [ready, setReady] = useState(false);
  const [crash, setCrash] = useState<string | null>(null);
  useEffect(() => {
    reportCrash = (m) => setCrash((c) => c ?? m);
    Promise.all([initPhysics(), loadArt()]).then(
      () => setReady(true),
      (e: unknown) => setCrash(`Physics engine failed to start.\n${describe(e)}`),
    );
  }, []);
  if (crash) return <CrashScreen error={crash} />;
  if (!ready)
    return (
      <div className="loading">
        <div className="loading-balls">
          <span />
          <span />
          <span />
        </div>
      </div>
    );
  return <Sandbox content={bundledContent()} captureMode={captureMode} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
