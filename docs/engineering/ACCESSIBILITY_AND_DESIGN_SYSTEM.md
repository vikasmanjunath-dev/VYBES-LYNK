# Accessibility and design system

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: Tokens, components, a11y rules\
Classification: internal\
Source of truth: the code, migrations and config it describes; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

## 1. Design principles
Apple-style clarity: large titles, generous spacing, glass headers, restrained colour, system font stack (no web fonts), tactile motion that respects reduced motion.

## 2. Tokens
- Colours as CSS variables in `src/index.css` for light and dark. Fills use system colours; **text and filled-button blue use AA-safe variants** (`#0066D6` light, `#409CFF` dark) because white on `#007AFF` is 4.0:1.
- Secondary label colour is darker than Apple's 60% alpha (about 3.4:1 otherwise).
- Type scale: `text-largetitle` ... `text-caption`. Radii: `rounded-control/button/card/sheet`. Elevation: `shadow-card/floating/sheet`.
- Avatar colours are AA-contrast gradients chosen from a name hash.
- Live design reference page: `/design`.

## 3. Components
Button (variants, loading, explicit opacity animation), Modal (dialog and sheet; focus trap), Field family, Chip/ToggleChip/Segmented, Toggle, Feedback (Spinner, EmptyState, ErrorState), Avatar, VerifyMark, Toasts (3 s, errors 5 s, swipe up to dismiss).

## 4. Accessibility requirements
| Area | Rule |
|---|---|
| Contrast | WCAG 2.1 AA; on `--fill` backgrounds use `text-ink/80` |
| Targets | at least 44 px (`hit44` expands the hit area); map pins and controls included |
| Keyboard | All controls reachable; Esc closes dialogs; focus trapped and returned |
| Screen reader | Landmarks (`<main id="main">`), labelled controls, `role="timer"` with label, live toasts, map has a People list alternative |
| Motion | `prefers-reduced-motion` honoured; no essential info only in motion |
| Colour | State never by colour alone (icons and text) |
| Zoom/reflow | No horizontal overflow at 360 px (checked in e2e) |
| Forms | Visible labels, hints, errors tied to inputs |
| Language | `html lang` follows the chosen UI language (en, hi, kn); Indic scripts render untouched |

## 5. Audit method
`e2e/audit.ts` + `e2e/a11y*.spec.ts` run axe (tags wcag2a, wcag2aa, wcag21a, wcag21aa) on key screens in light and dark at phone and desktop sizes; only serious/critical fail. Known flake sources: buttons mid-loading, modals mid-animation. Settle before scanning.

## 6. Known gaps
No external screen-reader user testing yet; no RTL layout; no UI translation.

## Text size
The Appearance setting scales `html` font-size (100 / 112.5 / 125 %). Use `rem` for every size, never `px`, or the control will not reach it; `e2e/textsize.spec.ts` fails on any horizontal overflow at 360 px.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
