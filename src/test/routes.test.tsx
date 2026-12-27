import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { api } from '../lib/api';
import { DEMO_PASSWORD, resetDemoData } from '../lib/api/demoApi';
import { resetLangCache, loadDict } from '../lib/i18n';
import { MotionProvider } from '../lib/motion';

const A = 'aarav.joshi1@college.edu';
function Where() { const l = useLocation(); return <output data-testid="where">{l.pathname + l.search}</output>; }
const open = (path: string) => render(<MotionProvider><MemoryRouter initialEntries={[path]}><App /><Where /></MemoryRouter></MotionProvider>);

beforeAll(() => { Element.prototype.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {}; });
beforeEach(async () => { await api.auth.signOut(); localStorage.clear(); sessionStorage.clear(); resetLangCache(); resetDemoData(); });

// runs first: the Gate only remembers the asked-for page while nobody has been signed in during this visit
describe('a link opened while signed out', () => {
  it('returns to that page after logging in', async () => {
    open('/events?from=poster');
    fireEvent.change(await screen.findByLabelText(/email/i), { target: { value: A } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: DEMO_PASSWORD } });
    fireEvent.submit(screen.getByLabelText(/^password/i).closest('form')!);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/events?from=poster'));
  });
});

describe('addresses that lead nowhere', () => {
  it.each(['/nope', '/circles/a/b'])('%s shows the not-found screen', async (path) => {
    open(path);
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
  it.each([
    '/circles/nope', '/events/nope', '/teamups/nope', '/u/nope', '/chat/nope',
  ])('%s shows a calm empty state, not an error', async (path) => {
    await api.auth.signIn(A, DEMO_PASSWORD);
    open(path);
    const { translate } = await import('../lib/i18n');
    const title = translate('en', ({ circles: 'cp.gone', events: 'ep.gone', teamups: 'tp.gone', u: 'pp.gone', chat: 'dm.only' } as const)[path.split('/')[1] as 'u']);
    expect((await screen.findAllByText(title)).length).toBeGreaterThan(0);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('sign-in screens in Hindi and Kannada', () => {
  it.each([['hi', /[\u0900-\u097F]/], ['kn', /[\u0C80-\u0CFF]/]] as const)('have no English footer or demo note in %s', async (lang, script) => {
    localStorage.setItem('vl-lang', lang); resetLangCache(); await loadDict(lang);
    open('/login');
    const banner = await screen.findByTestId('demo-banner');
    await waitFor(() => expect(banner.textContent).toMatch(script));
    expect(banner.textContent).not.toMatch(/runs entirely|or sign up|Demo mode/);
    expect(document.body.textContent).not.toContain('Only for verified students');
    expect(document.body.textContent).toContain('DSATM');
  });
});
