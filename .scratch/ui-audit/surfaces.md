# Surface map — PWO

The per-run map produced by step 3 of the `ui-sweep` skill. Routes come from
`app/`; reach paths were each executed at least once during the 2026-11-04 sweep.
Coordinates are device pixels on the `pwo` AVD (1080×2280 @ 440dpi, 3-button bar
starting at y 2148, gesture pill at y 2214).

Screenshots for the sweep that produced this map are in `shots/` (`NN-*` before,
`v*` after).

## Tabs

| Surface | Group | Reach | Watch |
|---|---|---|---|
| Home | `(tabs)/index` | tab `(135, 2120)` | mini active-workout bar docking above the tab bar; "Choose a program" sheet |
| Library | `(tabs)/library` | tab `(405, 2120)` | segmented Programs/Exercises; list end padding; kebab menu |
| Statistics | `(tabs)/progress` | tab `(675, 2120)` | tiles before data lands; heatmap clipping; chart ticks |
| Profile | `(tabs)/profile` | tab `(945, 2120)` | Units row; toggle rows; section headings at the fold |

Tab centres are at y ≈ 2190; tap the label row at 2120 so the tap lands above the
system bar in both modes.

## Pushed screens

| Surface | Route | Reach | Watch |
|---|---|---|---|
| Program detail | `programs/[id]` | `progressiveworkout://programs/p-upper` | scroll end vs bar; timed block summary; duplicate description |
| Session | `programs/[id]/session/[index]` | program detail → `Start Again` `(383, 631)` | Log bar, rest panel, hold bar, per-phase footers |
| Program editor | `library/programs/[id]/edit` | Library → kebab `(967, 1133)` → `Edit` `(300, 1879)` | `Type` row; picker footer; Delete footer |
| New program | `library/programs/new` | Library → `+` `(978, 181)` | keyboard over the empty-state CTA |
| Exercise editor | `library/exercises/[id]/edit` | Library → Exercises → row | category chips; media row |
| New exercise | `library/exercises/new` | Library → Exercises → `+` | keyboard over the media section |
| Import preview | `library/import/preview?programData=<encoded>` | deep link with a valid payload | Cancel / Add to library footer |
| QR scanner | `library/scan` | `progressiveworkout://library/scan` | hint line; camera frame centring |
| Not found | `+not-found` | `progressiveworkout://does/not/exist` | template leakage; way home |

## Modals and sheets

| Surface | Reach | Watch |
|---|---|---|
| Choose Program | Home → `(540, 500)` | last row clipped |
| Program kebab menu | Library → kebab `(967, 1133)` | Delete row bisected |
| Add exercises picker | Program editor → `Add exercises` | confirm button under the bar |
| Icon picker | Exercise editor → `Change` | grid clipping |
| Inline set editor | Session → tap a hold ring or weight cell | centred card; overlap with the footer bar |
| End-workout confirmation | Session → `End` or hardware back | centred card, out of the way |
| Exercise delete confirmation | Exercise editor → `Delete` | centred card |

## Transient states

| State | How to reach | Watch |
|---|---|---|
| Empty store | clear the tables (`report.md`) | empty-state CTA placement |
| Populated | seed | truncation, list length, chart labels |
| Loading | cold open | zeros rendered before data |
| Active session, resting | log a set | rest panel controls |
| Session complete | end mid-workout | recap actions, plural units |
| Permission prompt | start a session on a fresh install | prompt over the set list (ledger #19) |

## Credentials of the loop

```bash
export ANDROID_SERIAL=emulator-5554
adb reverse tcp:8081 tcp:8081
npx expo start --dev-client --port 8081
```

Seeding and the reset SQL: `seed.py` and `report.md`.
