import '@fontsource/nunito/900.css';
import './styles.css';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { bundledContent } from '@timmy/content';
import { initPhysics } from '@timmy/sim';
import { Sandbox } from './sandbox/Sandbox.tsx';

/** ?capture turns off the real-time loop so headless capture can step the clock. */
const captureMode = new URLSearchParams(location.search).has('capture');

function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void initPhysics().then(() => setReady(true));
  }, []);
  if (!ready) return <div className="loading" />;
  return <Sandbox content={bundledContent()} captureMode={captureMode} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
