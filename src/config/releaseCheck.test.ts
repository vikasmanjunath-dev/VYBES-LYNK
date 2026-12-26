import { describe, expect, it } from 'vitest';
import { checkCspCoversHosts, isRealMode, validateRelease, type EnvLike, checkE2eSwitch } from './releaseCheck';

const good: EnvLike = {
  VITE_SUPABASE_URL: 'https://abcd.supabase.co', VITE_SUPABASE_ANON_KEY: 'k',
  VITE_ALLOWED_EMAIL_DOMAINS: 'dsatm.edu.in', VITE_CAMPUS_LAT: '12.9', VITE_CAMPUS_LNG: '77.5', VITE_CAMPUS_RADIUS_M: '300', VITE_CAMPUS_VERIFIED: 'true',
  VITE_TILE_URL: 'https://tiles.example-provider.test/{z}/{x}/{y}.png', VITE_TILE_ATTRIBUTION: '© provider',
  VITE_OPERATOR_NAME: 'Operator', VITE_DATA_REGION: 'Mumbai', VITE_CONTACT_EMAIL: 'help@dsatm.edu.in',
  VITE_GRIEVANCE_OFFICER_NAME: 'Name', VITE_GRIEVANCE_OFFICER_EMAIL: 'grievance@dsatm.edu.in', VITE_LEGAL_REVIEWED: 'true',
};
const without = (k: string, over: EnvLike = {}) => ({ ...good, [k]: '', ...over });

describe('validateRelease', () => {
  it('accepts a complete configuration', () => {
    expect(validateRelease(good)).toEqual({ errors: [], warnings: [] });
  });
  it('allows the failure switch in the test build only, never in a web or Android build', () => {
    const on = { VITE_E2E_FAULTS: 'true', VITE_DEMO_MODE: 'true' };
    expect(checkE2eSwitch(on, 'dist-e2e')).toBeNull();
    for (const out of ['dist', '/repo/dist', 'android/app/src/main/assets/public', 'dist-e2e-old']) expect(checkE2eSwitch(on, out)).toMatch(/VITE_E2E_FAULTS/);
    expect(checkE2eSwitch({}, 'dist')).toBeNull();
  });
  it('refuses the browser-test failure switch', () => {
    expect(validateRelease({ ...good, VITE_E2E_FAULTS: 'true' }).errors.join()).toMatch(/VITE_E2E_FAULTS/);
  });
  it('fails loudly on the college.edu placeholder', () => {
    expect(validateRelease({ ...good, VITE_ALLOWED_EMAIL_DOMAINS: 'college.edu' }).errors.join()).toMatch(/placeholder "college.edu"/);
    expect(validateRelease({ ...good, VITE_ALLOWED_EMAIL_DOMAINS: 'dsatm.edu.in, college.edu' }).errors.length).toBe(1);
  });
  it('requires an explicit domain list', () => {
    expect(validateRelease(without('VITE_ALLOWED_EMAIL_DOMAINS')).errors.join()).toMatch(/empty/);
  });
  it.each(['VITE_CAMPUS_LAT', 'VITE_CAMPUS_LNG', 'VITE_CAMPUS_RADIUS_M'])('requires %s explicitly', (k) => {
    expect(validateRelease(without(k)).errors.join()).toContain(k);
  });
  it('requires the on-site boundary walk to be confirmed', () => {
    expect(validateRelease(without('VITE_CAMPUS_VERIFIED')).errors.join()).toMatch(/ONSITE_BOUNDARY_TEST/);
  });
  it('rejects absurd radii and coordinates', () => {
    expect(validateRelease({ ...good, VITE_CAMPUS_RADIUS_M: '20' }).errors.length).toBe(1);
    expect(validateRelease({ ...good, VITE_CAMPUS_LAT: '120' }).errors.length).toBe(1);
  });
  it('forbids the public OpenStreetMap tile server and missing tile config', () => {
    expect(validateRelease({ ...good, VITE_TILE_URL: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' }).errors.join()).toMatch(/forbids production use/);
    expect(validateRelease(without('VITE_TILE_URL')).errors.join()).toMatch(/VITE_TILE_URL is not set/);
    expect(validateRelease({ ...good, VITE_TILE_URL: 'https://t.test/tiles.png' }).errors.join()).toMatch(/\{z\}/);
    expect(validateRelease(without('VITE_TILE_ATTRIBUTION')).errors.join()).toContain('VITE_TILE_ATTRIBUTION');
  });
  it('requires legal identity, contact and grievance officer', () => {
    for (const k of ['VITE_OPERATOR_NAME', 'VITE_DATA_REGION', 'VITE_GRIEVANCE_OFFICER_NAME']) expect(validateRelease(without(k)).errors.join()).toContain(k);
    expect(validateRelease({ ...good, VITE_CONTACT_EMAIL: 'nope' }).errors.join()).toContain('VITE_CONTACT_EMAIL');
    expect(validateRelease({ ...good, VITE_GRIEVANCE_OFFICER_EMAIL: '' }).errors.join()).toContain('VITE_GRIEVANCE_OFFICER_EMAIL');
  });
  it('warns (not fails) while the legal text is unreviewed', () => {
    const r = validateRelease({ ...good, VITE_LEGAL_REVIEWED: '' });
    expect(r.errors).toEqual([]);
    expect(r.warnings.join()).toMatch(/counsel/);
  });
});

describe('isRealMode', () => {
  it('is real only with both Supabase keys and demo not forced', () => {
    expect(isRealMode(good)).toBe(true);
    expect(isRealMode({ ...good, VITE_DEMO_MODE: 'true' })).toBe(false);
    expect(isRealMode({})).toBe(false);
  });
});

describe('checkCspCoversHosts', () => {
  const csp = "default-src 'self'; img-src 'self' data: https://*.supabase.co https://tiles.example-provider.test; connect-src 'self' https://*.supabase.co wss://*.supabase.co";
  it('passes when tile and Supabase hosts are allowed', () => {
    expect(checkCspCoversHosts(csp, good)).toEqual([]);
  });
  it('flags a tile host missing from img-src', () => {
    expect(checkCspCoversHosts(csp, { ...good, VITE_TILE_URL: 'https://other.test/{z}/{x}/{y}.png' }).join()).toMatch(/tile host other.test/);
  });
  it('flags Supabase missing from connect-src', () => {
    expect(checkCspCoversHosts("img-src 'self' https://*.supabase.co https://tiles.example-provider.test; connect-src 'self'", good).join()).toMatch(/connect-src/);
  });
});
