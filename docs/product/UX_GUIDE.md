# Screens, states and copy
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: product owner   Reader: designer, builder, tester   Answers: How should screens behave, including when things go wrong?\
Classification: internal\
Source of truth: `src/pages/`, `src/components/ui/`; screen facts in [SCREENS](../reference/SCREENS.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](../STATE.md)

## Navigation
Tabs, in order: Dashboard, Find, Circles, Map, Profile. The Circles tab switches between Circles, Team-ups, Events, Boards, Study and, when the owner opens it, Feed.

```mermaid
flowchart LR
  L[Login or sign-up] --> O[Onboarding] --> D[Dashboard]
  D --> F[Find] --> P[Person] --> C[Chat]
  D --> M[Map] --> P
  D --> G[Circles tab] --> E[Events and groups]
  D --> S[Safety and profile]
```
A student signs in once, lands on the dashboard and reaches people, places or groups in one tap.

## Every screen must have
| State | Rule |
|---|---|
| Loading | skeleton or spinner, no layout jump |
| Empty | say what is empty and offer the next action |
| Error | plain sentence and Retry; codes mapped in `src/lib/errors.ts` |
| Offline | keep what is on screen; refresh on return |
| Restricted account | status screen only |

## Unhappy paths
| Situation | What the student sees |
|---|---|
| Location refused | the map works without sharing |
| Connection removed | the connection and its chat go; the profile stays visible |
| Person blocked | chat and profile disappear for both |
| Event full | waitlist |
| Feed switched off | no Feed tab; its address returns to Circles |
| Suspended | reason and appeal form |

## Copy rules
Short, direct sentences. Name the action on the button. Never blame the student. New text goes through `t(key)` in all three languages; consent text stays English until counsel approves a translation.

## Known limits
Moderator screens are English only. No usability test with students has been run.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
