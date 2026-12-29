# Android only, native, in Kotlin

Status: accepted (2026-12-29). Amends ADR-0004: `expo-sqlite`, web and iOS no longer apply. ADR-0002, 0005 and 0006 stand.

The rest alert is the feature the user relies on most, and it is the one a web or
cross-platform app is worst at. A PWA cannot schedule an alert with the phone locked. The
React Native app could, but only across a JS/native boundary where extending, skipping and
cancelling a Rest drifted apart. The user also wants current Android design and motion, and
no Metro. They gave up iPhone and web for this.

The app is rebuilt in `native/`: Kotlin, Jetpack Compose with Material 3 Expressive, Room.
It has its own package, `dev.nocfer.pwo`, so it installs beside the React Native app.

## Decisions

- **One owner for the in-flight Workout.** `WorkoutOwner` takes every change, from a screen
  or a notification button, and brings the saved copy, the alarm and the notification in
  line. Nothing else touches them.
- **`setAlarmClock` for the rest alert.** It is the only alarm Android never delays or
  rate-limits while idle. The cost is an alarm icon in the status bar during a Rest. It
  starts the app's process if it was killed, so the alert needs no foreground service.
- **A foreground service only moves the rest bar** (added 2026-12-29). Android freezes a
  background app, and the system's countdown runs by itself but a progress bar does not.
  `RestBarService` runs during an unpaused Rest and only redraws; if Android refuses to start
  it, the bar stands still and nothing else changes.
- **Only the alarm ends a Rest.** The screen never ends one at zero, so an alert cannot be
  lost to a race between the two.
- **The in-flight Workout lives in Room**, not MMKV, so finishing writes the Log and clears
  it in one transaction.
- **Backups and shared Programs keep the React Native format**, which is how data moves over.
  Names now accept any printable character, so a Backup with such a name will not restore
  into the old app.

## Consequences

- The React Native app was to stay in the repo until the user had moved over. They chose to
  remove it on 2026-12-29. Its last commit is tagged `rn-final`.
- Room's schema is exported to `native/app/schemas`. Every change after version 1 needs a
  migration: the database is the only copy of the user's data.
- Android's own backup may copy the database to the user's Google account (media is excluded).
  Kept on, as in the React Native app, because it is the only safety net besides a Backup.
- Live Updates (status-bar chip, lock-screen card) need Android 16. Earlier versions show an
  ordinary ongoing notification.
