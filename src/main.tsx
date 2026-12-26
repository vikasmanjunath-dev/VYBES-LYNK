import { getLang } from './lib/i18n';
import { applyReduceMotion, loadReduceMotion } from './lib/motionPref';
import { applyTextSize, loadTextSize } from './lib/textSize';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { MotionProvider } from './lib/motion';
import { ErrorBoundary } from './components/ErrorBoundary';
import { isChunkError } from './lib/staleChunk';
import { ConfigError } from './components/ConfigError';
import { api, isDemo } from './lib/api';
import { validateRelease } from './config/releaseCheck';
import { initNative } from './lib/nativeInit';
import { followOtherTabs } from './lib/followTabs';
import { installGlobalReporters, reportCrash, setCrashSink } from './lib/errorReport';
import '@fontsource-variable/inter';
import './index.css';

installGlobalReporters();
setCrashSink((r) => { void api.monitor.report({ kind: r.kind, name: r.name, message: r.message, route: r.route, release: r.release, components: r.components }).catch(() => undefined); });
void initNative();

// B-01 / L-01 / L-02: a real production deployment must not start with placeholder or missing configuration
const problems = import.meta.env.PROD && !isDemo && import.meta.env.VITE_RELEASE_CHECK !== 'skip'
  ? validateRelease(import.meta.env as Record<string, string | undefined>).errors
  : [];

document.documentElement.lang = getLang();
applyTextSize(loadTextSize());
applyReduceMotion(loadReduceMotion());
followOtherTabs();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary onError={(e, info) => { if (!isChunkError(e)) reportCrash('render', e, { componentStack: info.componentStack }); }}>
      {problems.length ? (
        <ConfigError problems={problems} />
      ) : (
        <MotionProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </MotionProvider>
      )}
    </ErrorBoundary>
  </StrictMode>,
);
