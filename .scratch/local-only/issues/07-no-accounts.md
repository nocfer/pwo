# 07: No accounts

**What to build:** The app no longer has accounts. On first launch, even with no
network, it opens straight into the tabs: no sign-in, no sign-up, no guest login. All
data already lives in the LocalStore by now, so an identity has nothing left to guard.

Firebase is removed from the app. The profile screen shows a name the user can edit
locally instead of an account email, and loses the sign-out action. "Sign out wipes
local data" goes away with it: signing out no longer exists, so it can't destroy
unsaved work.

**Blocked by:** 03, 04, 05.

**Status:** ready-for-human

- [x] A first launch with no network reaches a usable app with no sign-in step. The user
      can create Exercises and Programs, run Sessions and see progress.
- [x] The sign-in and sign-up screens, the auth route guards and guest login are gone.
- [ ] Firebase is no longer a dependency and nothing in the app imports it. (Nothing
      imports it; the `npm uninstall` is still pending.)
- [x] The profile screen shows a locally stored, editable display name and has no
      sign-out.
- [x] No data operation checks for a signed-in user.

## Comments

**Startup.** `app/index.tsx` and the `(auth)` group are gone, so `/` resolves straight to
the Home tab. The tabs layout has no guard and the root layout waits only on fonts.
`RepositoryProvider` doesn't block rendering, so a first launch needs no network.

**Display name.** It lives in `meta` under `display-name`. `lib/displayName.ts` reads it
(default "Athlete" when unset or blank) and saves it trimmed. `meta` now signals readers
after `set`/`remove` like the other Repositories, so `useDisplayName()` (a `useLiveQuery`)
re-reads when it's saved. Home greets by it and the profile edits it in a small modal. The
profile lost sign-out, guest upgrade, the "Synced" pill and the Account section. Back up /
Restore stay. The Display name is not part of a Backup. CONTEXT.md has the term, and
**Account** is retired.

**Firebase.** Deleted `lib/firebase.ts`, `context/AuthContext.tsx` and `lib/api.ts`.
Nothing imported `lib/api.ts`, and its auth token came from Firebase. The app config had no
Firebase plugin, and no `GoogleService-Info.plist` / `google-services.json` was checked in.
Still to do:
- `npm uninstall firebase @react-native-async-storage/async-storage`. Only
  `lib/firebase.ts` used AsyncStorage.
- Drop the `EXPO_PUBLIC_FIREBASE_*` and `EXPO_PUBLIC_API_*` keys from `.env`, which is
  gitignored.
- Several `docs/*.md` scan docs (architecture, development-guide, …) still describe
  Firebase. Ticket 09 or a docs pass should clean them.

