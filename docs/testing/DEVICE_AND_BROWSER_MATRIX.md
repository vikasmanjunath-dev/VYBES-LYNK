# Device and browser matrix
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: product owner   Reader: tester, owner   Answers: Where has it actually been run?\
Classification: internal\
Source of truth: `playwright.config.ts`, `android/variables.gradle`\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](../STATE.md)

## Automated
| Engine | Profile | Covers |
|---|---|---|
| Chromium | Pixel 7 emulation; some tests resize from 320 to 1728 px | demo mode only |

## Declared Android support
Minimum SDK 24, target and compile SDK 36.

## Real devices and browsers
| Target | Result |
|---|---|
| Android phone, mid-range | NOT VERIFIED (sheet: [ANDROID_MIDRANGE](ANDROID_MIDRANGE.md)) |
| Android WebView inside the app shell | NOT VERIFIED |
| Chrome on Android (installed web app) | NOT VERIFIED |
| Safari on iPhone | NOT VERIFIED; no automated WebKit run |
| Firefox, Safari on desktop | NOT VERIFIED |
| TalkBack, VoiceOver | NOT VERIFIED |

## Minimum pass before the pilot
Sign in, share and stop location, send and receive a message, send a photo, receive a push, and read every tab with large text.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
