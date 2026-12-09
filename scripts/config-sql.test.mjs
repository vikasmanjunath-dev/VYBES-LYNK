import { describe, expect, it } from 'vitest';
import { configSql, parseEnv } from './config-sql.mjs';

const base = { VITE_SUPABASE_URL: 'https://x.supabase.co/', VITE_ALLOWED_EMAIL_DOMAINS: 'Example.edu.in', VITE_CAMPUS_LAT: '12.8', VITE_CAMPUS_LNG: '77.5', VITE_CAMPUS_RADIUS_M: '300' };

describe('config:sql', () => {
  it('uses the exact campus rectangle when the app does', () => {
    expect(configSql({ ...base, VITE_CAMPUS_BOUNDS: '12.1, 77.1, 12.2, 77.2' }, 'd')).toContain('{"south":12.1,"west":77.1,"north":12.2,"east":77.2}');
    expect(configSql({ ...base, VITE_CAMPUS_BOUNDS: 'nonsense' }, 'd')).toContain('"south":12.7973');
  });
  it('sends extra e-mails only when set, lower-cased and quoted safely', () => {
    expect(configSql(base, 'd')).not.toContain('allowed_emails');
    expect(configSql({ ...base, VITE_ALLOWED_EXTRA_EMAILS: "A.O'x@Mail.com" }, 'd')).toContain(`'["a.o''x@mail.com"]'::jsonb where key = 'allowed_emails'`);
  });
  it('refuses the placeholder domain', () => expect(() => configSql({ ...base, VITE_ALLOWED_EMAIL_DOMAINS: 'college.edu' })).toThrow(/real domain/));
  it('reads KEY=value lines and ignores blanks and comments', () => expect(parseEnv('# c\nA=1\nB=\n C = "two" ')).toEqual({ A: '1', C: 'two' }));
});
