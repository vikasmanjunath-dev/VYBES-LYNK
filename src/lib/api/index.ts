import { createDemoApi } from './demoApi';
import { createSupabaseApi } from './supabaseApi';
import type { Api } from './types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const forceDemo = String(import.meta.env.VITE_DEMO_MODE ?? '').toLowerCase() === 'true';

export const isDemo = forceDemo || !url || !key;

/** The single backend used by the whole app. Demo mode needs no server at all. */
export const api: Api = isDemo ? createDemoApi() : createSupabaseApi(url as string, key as string);

export type { Api } from './types';
