# 08: Ask for notification permission outside a workout

**What to build:** The rest-timer notification permission is requested by the
session screen on mount, so a system dialog lands on top of the set list the
moment a workout starts — and it comes back on the next session start if the user
declines. The permission only exists to make the rest timer survive the app being
backgrounded, so it should be asked for at a moment the user can reason about,
and a refusal should be remembered instead of re-prompted every session.

This is a product decision, not a mechanical fix: choose the moment (before the
first workout, when the rest timer is first used, or from the reminders setting),
decide what happens when the permission is refused, and whether the rest timer
should still work without it.

**Blocked by:** None (can start immediately).

**Status:** ready-for-human

- [ ] Starting or resuming a workout never shows a permission dialog over the set list
- [ ] Declining the permission is remembered and not re-asked on the next session
- [ ] The rest timer still counts down in-app when notifications are refused
