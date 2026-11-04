# 05: How rest is presented during a workout

Type: grilling
Status: open
Blocked by: 04

## Question

Rest is the second-loudest thing on the session screen and the app models it more
finely than the reference app does: `CONTEXT.md` defines Rest as a prescribed
pause **between the Sets of a Block, or between one Block and the next**, per set
— while Hevy's timer is per exercise. So the shape has to be decided, not copied.

Decide, with the prototype from 04 in hand:

1. **Form**: an inline docked bar (Hevy's choice), a bottom sheet (today's
   `RestSheet`), or a takeover. What happens when the keyboard is up — the rest
   bar must not be the thing that gets covered.
2. **Content**: countdown, next set, next exercise, the target for it? Hevy shows
   next-set preview only in the Live Activity, not in-app.
3. **Actions**: `+15s` and Skip are table stakes. Is `-15s` wanted? Is there a
   way to change the next set's rest from here?
4. **Zero**: silent, haptic, notification, or a persistent "rest over" state that
   waits for the user instead of vanishing.
5. **Chrome responsibility**: with a native tab bar and a Live Activity, what does
   the in-app bar owe the user that the lock screen does not?

Constraints already settled: per-row logging (05's sibling decision), native
chrome on 58, and the mini-bar no longer docks above the tab bar.

## Answer

<!-- the chosen form, content, actions, zero behaviour, and what the Live Activity
     keeps duplicating -->
