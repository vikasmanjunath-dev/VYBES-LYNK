import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('a connection who is free now is offered on the dashboard with a ready opener', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 21, 12, 0)); // a Monday, inside campus hours
  await login(page);
  const name = await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
    const me = db.users.find((u: { email: string }) => u.email === 'aarav.joshi1@college.edu');
    const mine = (c: { status: string; requester_id: string; receiver_id: string }) => c.status === 'accepted' && (c.requester_id === me.id || c.receiver_id === me.id);
    let c = db.connections.find(mine);
    if (!c) {
      const other = db.users.find((u: { id: string }) => u.id !== me.id);
      c = { id: 'e2e-free', requester_id: me.id, receiver_id: other.id, status: 'accepted', created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      db.connections.push(c);
      localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    }
    const other = c.requester_id === me.id ? c.receiver_id : c.requester_id;
    const study = JSON.parse(localStorage.getItem('vl-demo-study') ?? '{"rooms":[],"members":[],"slots":{},"share":{},"log":[],"seeded":false}');
    const slot = [{ day: 0, start: 540, end: 600 }];
    study.slots = { ...study.slots, [me.id]: slot, [other]: slot };
    study.share = { ...study.share, [other]: true };
    localStorage.setItem('vl-demo-study', JSON.stringify(study));
    return db.users.find((u: { id: string }) => u.id === other).full_name as string;
  });
  await page.reload();
  const card = page.getByTestId('free-now');
  await expect(card).toContainText(name);
  await expect(card).toContainText('Free until 7:00 PM');
  await card.getByRole('link', { name: `Say hi to ${name}` }).click();
  await expect(page.getByRole('textbox').last()).toHaveValue("I'm free till 7:00 PM too. Meet for a bit?");
});
