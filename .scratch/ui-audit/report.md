# UI audit — emulator walkthrough

Method: the `ui-sweep` skill (steps 1–5 produced this report; 6–8 are in
`.scratch/ui-audit/issues/`). The per-run route map is `surfaces.md`.

Device: Android 15 emulator (`pwo` AVD), 1080 × 2280 px, 440 dpi (2.75×), edge-to-edge.
Two navigation modes were exercised:

| mode | nav-bar frame | height |
| --- | --- | --- |
| 3-button (as found) | `[0,2148] → [1080,2280]` | 132 px (48 dp) |
| gesture | `[0,2214] → [1080,2280]` | 66 px (24 dp) |

Screenshots are in `shots/` (gitignored — they stay on the machine that ran the
sweep). The app was seeded with 10 exercises, 3 programs and 31 logs (`seed.py`)
so lists, detail and progress surfaces had real content.

---

## A. The system navigation bar eats the bottom of the app (systemic, blocking)

The app draws edge-to-edge, but almost nothing docked to the bottom of the screen
accounts for `insets.bottom`. Every screenshot below was taken on the same build.

### A1. Bottom tab bar — labels under the bar, half the tap target stolen

`app/(tabs)/_layout.tsx` hard-codes the bar height per platform:

```ts
height: Platform.OS === 'ios' ? 84 : 60,
paddingBottom: Platform.OS === 'ios' ? theme.spacing.xl : theme.spacing.sm
```

The iOS branch bakes in the 34 pt home-indicator strip; the Android branch does not
bake in the 48 dp nav bar.

Measured (`uiautomator`): tab items occupy `[0,2129] → [1080,2258]`; the nav bar
starts at **2148**. So:

* labels (`2230–2258`) sit entirely inside the nav-bar region — `shots/02-library.png`
* about **81 % of each tab's touch area** is behind the nav bar

Tapping the visual centre of the Library tab (`405,2190`) **pressed Android Home**
and sent the app to the launcher — the tab is not reachable there at all.

In gesture mode the same bar is readable but the white pill strikes through the
“Library” and “Statistics” labels (`shots/43-home-gesture.png`).

Fix: `const insets = useSafeAreaInsets()` and
`height: 60 + insets.bottom`, `paddingBottom: spacing.sm + insets.bottom`.

### A2. Session — the “Log set” button is cut in half

`components/workout/LogActionBar.tsx` (`wrapper`: `paddingBottom: 16`).

`shots/26-session-clean.png`, zoom `shots` crop:

* `Log` button bounds `[776,2068] → [1006,2206]`; nav bar starts 2148 → **58 of 138 px hidden**
* the target summary `129.6 kg × 5` at `[94,2126] → [744,2189]` → **~65 % hidden**

This is the primary action of the core flow.

### A3. Rest panel — “+15s” and “Skip rest” unreachable

`components/workout/RestSheet.tsx` (`paddingBottom: 18`).

`shots/30-session-rest-timer.png`, `shots/31-rest-panel.png`: the countdown and
“Next · Set 2” are visible, but both controls are painted behind the nav bar and
cannot be tapped (the panel is the last thing in the scroll view, scrolling does
not lift it).

### A4. Timed sets — same bar

`components/workout/HoldActionBar.tsx` (`paddingBottom: 16`). Same geometry as A2.

### A5. Workout recap — Share / Done sliced across the middle

`components/workout/WorkoutRecap.tsx` (`actions: { marginTop: xxl }`, no bottom
padding on the scroll content). `shots/34-recap-clean.png` and the crop
`shots/zoom-recap-footer.png`: both buttons are cut at 2148.

### A6. Add-exercises picker — primary CTA hidden

`components/data/forms/ProgramForm.tsx:1519` (`pickerFooter: padding: 16`).
Label “Select exercises” bounds `[367,2129] → [712,2195]` — **47 of 66 px under the bar**.
`shots/19-exercise-picker.png`.

### A7. Import preview — Cancel / Add to library sliced

`components/program/ProgramImportPreview.tsx:326` (`footer: padding: 16`).
`shots/38-import-preview.png`.

### A8. Program kebab menu — Delete unreadable

`components/data/ProgramListItem.tsx:192-200` (`menuSheet.paddingBottom: 24`).
`shots/13-program-menu.png`: only the top of the trash icon and the word “Delete”
are visible, bisected by the bar.

### A9. Home “Choose Program” sheet — last row clipped

`app/(tabs)/index.tsx:670-676` (`modalContent.paddingBottom: xxl`).
`shots/35-home-picker.png`: “Easy Zone 2” and its description run into the bar.

### A10. QR scanner — hint text hidden

`components/common/QRCodeScanner.tsx:162-188` (`bottomBar` has no bottom inset).
`shots/36-scan.png`: “Position the QR code within the frame” is behind the bar.

### Root cause, and why it repeats

This repo already has the right component — `components/ui/Sheet.tsx` does
`paddingBottom: insets.bottom + theme.spacing.lg`. But at least three screens
re-implement a bottom sheet by hand (`ProgramListItem`, `app/(tabs)/index.tsx`,
`ProgramForm`’s picker) and none of them import it. The footers
(`LogActionBar`, `HoldActionBar`, `RestSheet`, `pickerFooter`, `footer`, `bottomBar`)
all use a fixed `paddingBottom`.

Suggested approach: one `useBottomInset()` helper (or reuse `Sheet`) and a shared
`<ScreenFooter>` that all of the above adopt.

---

## B. Layout overflow

### B1. Profile → Units row: label lost, control runs off the screen

`app/(tabs)/profile.tsx:140-155` renders `<Segmented>` as the row’s `right`
element, outside the `rowRight` wrapper used by every other row.

Result (`shots/11-profile.png`, crop `shots/zoom-units.png`):

* the “Units” label collapses to ~29 dp and is **invisible**
* the lb/kg control spans ≈ `[245,1137]` — it **overflows the card** (right edge
  1036) and is **clipped by the screen edge**; the `kg` pill’s right corner is cut

Reproducible on every load, independent of scroll position.

### B2. Program editor → exercise “Type” row: same defect

`components/data/forms/ProgramForm.tsx:721` uses the same `<Segmented>`.
`shots/15-program-edit-advanced.png`: the label is overlapped by the control and
the control extends past the card’s right border to the screen edge.

Both are `components/ui/Segmented.tsx`: segments use `flex: 1, minWidth: 44` and
the container has no width constraint, so it grows to fill the row and squeezes
its sibling. Give the control an explicit width (or `flexGrow: 0`) and wrap it in
`rowRight`.

### B3. Progression chart repeats the same tick label

`components/progress/LineChart.tsx:98-116` derives three labels from
`{max, (max+min)/2, min}`; for a flat series all three format to `24`, so the
Y axis reads **24 / 24 / 24** (`shots/10-statistics-end.png`).

---

## C. Wrong data shown in the UI

### C1. Timed blocks render as “0 reps” on the program detail

`components/program/ProgramView.tsx:65-84` builds `exerciseDetails` from
`getFirstReps(block.targetReps)` only and ignores `durationSeconds`; line 201 then
prints `` `${sets} sets × ${reps} reps` ``.

`shots/07-program-detail-end2.png`: **“Weighted Plank Hold — 3 sets × 0 reps”**.
The import preview shows the same block correctly as `3 × 60s`, and the session
shows `0/3 · Hold 1:00`, so the detail screen is the odd one out.

### C2. “1 sets”

`components/workout/WorkoutRecap.tsx:54` — `<Stat value={recap.setsCount} label="sets" />`.
`shots/33-session-complete.png` shows “4:33 time · **1 sets** · 648 kg volume”.

### C3. Statistics shows zeros instead of a loading state

`app/(tabs)/progress.tsx:168-203` — every tile is
`value={allProgress?.x ?? 0}`. On first open the card renders
`0 / 0 / 0 / 0` while “This Week” already says 3 workouts and Home says 31
(`shots/09-statistics.png`). It fills in a moment later
(`shots/44-stats-recheck.png`), so the user sees a flash of “your data is gone”.

---

## D. Polish

### D1. `+not-found` is still the Expo template

`app/+not-found.tsx` renders an underlined “Go back to Home screen!” link, no
header, none of the app’s typography (`shots/39-not-found.png`).

### D2. White splash in light mode

`app.json` splash `backgroundColor: "#ffffff"` with a dark variant only. The app
UI is always dark, so a device in light mode gets a full white flash on cold start
(`shots/41-active-workout-bar.png` caught mid-launch).

### D3. Notification permission prompt blocks a workout

`POST_NOTIFICATIONS` is requested when a session starts/resumes, landing on top of
the set list (`shots/25-session-dialog.png`) — and it came back on the next
session start after being declined.

### D4. Needs a real device to confirm

`shots/36-scan.png` shows the QR scanner with a black preview. That is expected on
an emulator with no camera feed, but the layout around it (A10) is real.

---

## Not a bug (checked, looks right)

* Library lists, empty states, and bottom padding at end of scroll
  (`shots/04-library-exercises-end.png`, `shots/12-profile-end.png`)
* Exercise category chips — highlight matches the stored category
  (`flexibility` → “Flexibility”); an earlier mis-read was my own stray tap
* Inline set/hold editor — centred card, no inset problem
  (`shots/47-inline-editor.png`)
* End-workout confirmation dialog (`shots/27-session-back.png`)
* Edit/New program and exercise forms above the keyboard
  (`shots/16-program-edit-bottom.png`, `shots/21-new-exercise-nokb.png`)

---

## Reproducing

```bash
export PATH="/opt/homebrew/share/android-commandlinetools/platform-tools:$PATH"
export ANDROID_SERIAL=emulator-5554
adb reverse tcp:8081 tcp:8081   # Metro must be reachable
npx expo start --dev-client

python3 .scratch/ui-audit/seed.py > /tmp/seed.sql
adb shell run-as com.anonymous.progressiveworkout \
  /system/bin/sqlite3 .../files/SQLite/pwo-localstore.db < /tmp/seed.sql
```

The store was empty before seeding (0 programs / 0 exercises / 0 logs), so no user
data was overwritten. To drop the seed again:

```sql
DELETE FROM log_sets; DELETE FROM logs; DELETE FROM program_blocks;
DELETE FROM programs; DELETE FROM exercises;
```
