import { createDemoApi } from './demoApi';
import { withFaults } from './e2eFaults';
import { createSupabaseApi } from './supabaseApi';
import type { Api } from './types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
// Plain comparisons only: the bundler must be able to work out isDemo at build time, or the demo backend (seeded students
// and the demo password) ships inside real builds. scripts/realBundle.test.mjs builds one and looks.
const forceDemo = import.meta.env.VITE_DEMO_MODE === 'true' || import.meta.env.VITE_DEMO_MODE === 'TRUE';

export const isDemo = forceDemo || !url || !key;

/** The single backend used by the whole app. Demo mode needs no server at all. */
const demo = () => (import.meta.env.VITE_E2E_FAULTS === 'true' ? withFaults(createDemoApi()) : createDemoApi());
export const api: Api = isDemo ? demo() : createSupabaseApi(url as string, key as string);

export type { Api } from './types';
