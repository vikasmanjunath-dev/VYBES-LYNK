import fs from 'node:fs';
import { defineConfig } from 'vitest/config';
import { loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { checkCspCoversHosts, checkE2eSwitch, isRealMode, validateRelease } from './src/config/releaseCheck.ts';

/**
 * B-01 / L-01 / L-02: a production build that talks to a real backend must carry real configuration.
 * Demo builds (VITE_DEMO_MODE=true or no Supabase keys) are exempt, except on a Vercel production deploy, where silently shipping
 * the fake backend would be worse than failing. Escape hatch for CI type-check builds: VITE_RELEASE_CHECK=skip.
 */
function releaseGuard(mode: string): Plugin {
  let outDir = '';
  return {
    name: 'vl-release-guard',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir; },
    buildStart() {
      const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('VITE_'))) } as Record<string, string | undefined>;
      const faults = checkE2eSwitch(env, outDir);   // every mode, demo and VITE_RELEASE_CHECK=skip included
      if (faults) this.error(faults);
      if (mode !== 'production') return;
      if (env.VITE_RELEASE_CHECK === 'skip') { this.warn('release check SKIPPED (VITE_RELEASE_CHECK=skip): never use this for a deployment'); return; }
      if (!isRealMode(env)) {
        if (process.env.VERCEL_ENV === 'production' && env.VITE_ALLOW_DEMO_IN_PROD !== 'true') {
          this.error('Production deploy without Supabase keys (or with VITE_DEMO_MODE=true) would ship the in-browser DEMO backend. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
        }
        return;
      }
      const { errors, warnings } = validateRelease(env);
      try {
        const vj = JSON.parse(fs.readFileSync('vercel.json', 'utf8')) as { headers?: { headers?: { key: string; value: string }[] }[] };
        const csp = vj.headers?.flatMap((h) => h.headers ?? []).find((h) => h.key.toLowerCase() === 'content-security-policy')?.value ?? '';
        errors.push(...checkCspCoversHosts(csp, env));
      } catch { errors.push('vercel.json could not be read to verify the Content-Security-Policy.'); }
      for (const w of warnings) this.warn(w);
      if (errors.length) this.error(`Release configuration is incomplete (${errors.length}):\n - ${errors.join('\n - ')}\nSee .env.example and docs/RELEASE_CHECKLIST.md.`);
    },
  };
}

/** True for a build that talks to a real backend (same rule as the release guard). */
function realBuild(mode: string): boolean {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('VITE_'))) } as Record<string, string | undefined>;
  return mode === 'production' && isRealMode(env);
}

const DEMO_MODULE = /[\\/]src[\\/](?:lib[\\/]api[\\/](?:demo|e2eFaults)|demo[\\/])/;

export default defineConfig(({ mode }) => { const real = realBuild(mode); return ({
  plugins: [
    releaseGuard(mode),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // the Android/iOS shell ships its files inside the app: a cached copy would show the old screens after an update
      selfDestroying: process.env.VITE_APP_SHELL === '1',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'VYBES LYNK',
        short_name: 'VYBES LYNK',
        description: 'Find your people. Discover your vibe. Build your circle.',
        theme_color: '#f2f2f7',
        background_color: '#f2f2f7',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        id: '/',
        lang: 'en',
        shortcuts: [   // long-press on the installed app's icon
          { name: 'Find people', url: '/find', icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Campus map', url: '/map', icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Events', url: '/events', icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
      },
      workbox: {
        // Map tiles and API calls are always fetched from the network (never precached).
        navigateFallback: '/index.html',
        importScripts: ['sw-notify.js'],   // tapping a notification brings the app to the front
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
    }),
  ],
  build: {
    rollupOptions: {
      // A real build must not carry the demo backend: its modules only count if something uses them.
      treeshake: real ? { moduleSideEffects: (id: string) => !DEMO_MODULE.test(id) } : true,
      output: {
        manualChunks(id: string) {
          if (id.includes('@supabase')) return 'supabase';
          // The in-browser demo backend only ships in demo builds (production tree-shakes it), so it gets its own chunk and the size budget skips it.
          if (!real && id.includes('/src/lib/api/demo') && !id.endsWith('.test.ts')) return 'demo';
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('react-router')) return 'react';
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    testTimeout: 15_000,   // above asyncUtilTimeout (src/test/setup.ts), so a missing element is reported as such
    env: { TZ: 'Asia/Kolkata' },   // time-of-day assertions are written in campus time
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'supabase/functions/**/*.test.ts', 'scripts/**/*.test.mjs'],
    css: false,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['src/lib/**/*.{ts,tsx}', 'src/config/**/*.ts', 'src/hooks/**/*.ts', 'src/components/ui/**/*.tsx', 'src/components/map/**/*.{ts,tsx}', 'scripts/lib/**/*.mjs'],
      exclude: ['**/*.test.*', 'src/lib/motion*.ts*', 'src/lib/api/index.ts', 'src/lib/api/types.ts', 'src/lib/types.ts'],
      // Floors = measured value on 2026-11-10 minus a few points. They only go up (raise them when coverage rises).
      thresholds: {
        'src/lib/*.{ts,tsx}':        { lines: 80, statements: 80, functions: 78, branches: 80 },
        'src/lib/api/**/*.{ts,tsx}': { lines: 67, statements: 60, functions: 58, branches: 60 },
        'src/config/**/*.ts':        { lines: 92, statements: 90, functions: 95, branches: 78 },
      },
    },
  },
}); });
