# 07: No accounts

**What to build:** The app no longer has accounts. On first launch, even with no
network, it opens straight into the tabs: no sign-in, no sign-up, no guest login. All
data already lives in the LocalStore by now, so an identity has nothing left to guard.

Firebase is removed from the app. The profile screen shows a name the user can edit
locally instead of an account email, and loses the sign-out action. "Sign out wipes
local data" goes away with it: signing out no longer exists, so it can't destroy
unsaved work.

**Blocked by:** 03, 04, 05.

**Status:** ready-for-agent

- [ ] A first launch with no network reaches a usable app with no sign-in step. The user
      can create Exercises and Programs, run Sessions and see progress.
- [ ] The sign-in and sign-up screens, the auth route guards and guest login are gone.
- [ ] Firebase is no longer a dependency and nothing in the app imports it.
- [ ] The profile screen shows a locally stored, editable display name and has no
      sign-out.
- [ ] No data operation checks for a signed-in user.
