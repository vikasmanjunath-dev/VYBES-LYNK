// Run after `npx cap add android` / `npx cap add ios` (and again any time; it is idempotent).
// Adds what the app needs: location and vibration permissions, the sign-in return link (com.vybeslynk.app://), and the iOS usage text.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const SCHEME = 'com.vybeslynk.app';
let touched = 0;

const man = 'android/app/src/main/AndroidManifest.xml';
if (existsSync(man)) {
  let s = readFileSync(man, 'utf8');
  for (const perm of ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'VIBRATE']) {
    if (!s.includes(`android.permission.${perm}`)) { s = s.replace('</manifest>', `    <uses-permission android:name="android.permission.${perm}" />\n</manifest>`); touched++; }
  }
  if (!s.includes(`android:scheme="${SCHEME}"`)) {
    s = s.replace('</activity>', `        <intent-filter>\n            <action android:name="android.intent.action.VIEW" />\n            <category android:name="android.intent.category.DEFAULT" />\n            <category android:name="android.intent.category.BROWSABLE" />\n            <data android:scheme="${SCHEME}" android:host="auth-callback" />\n        </intent-filter>\n    </activity>`);
    touched++;
  }
  writeFileSync(man, s);
}

const plist = 'ios/App/App/Info.plist';
if (existsSync(plist)) {
  let s = readFileSync(plist, 'utf8');
  if (!s.includes('NSLocationWhenInUseUsageDescription')) {
    s = s.replace('</dict>\n</plist>', '\t<key>NSLocationWhenInUseUsageDescription</key>\n\t<string>VYBES LYNK uses your location only while you choose to go live, to show you on the campus map.</string>\n\t<key>NSPhotoLibraryUsageDescription</key>\n\t<string>Choose a profile photo.</string>\n</dict>\n</plist>');
    touched++;
  }
  if (!s.includes(SCHEME)) {
    s = s.replace('</dict>\n</plist>', `\t<key>CFBundleURLTypes</key>\n\t<array>\n\t\t<dict>\n\t\t\t<key>CFBundleURLSchemes</key>\n\t\t\t<array><string>${SCHEME}</string></array>\n\t\t</dict>\n\t</array>\n</dict>\n</plist>`);
    touched++;
  }
  writeFileSync(plist, s);
}
console.log(touched ? `patched ${touched} item(s)` : 'nothing to patch (run `npx cap add android` or `npx cap add ios` first, or already patched)');
