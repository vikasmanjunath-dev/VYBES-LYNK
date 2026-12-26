// Auto Backup would copy the web view's storage (the sign-in token, drafts, recent searches) off the phone.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('the Android app keeps its data out of device backups', () => {
  expect(readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8')).toMatch(/android:allowBackup="false"/);
});
