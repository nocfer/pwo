# 13: Native wheel for rest and hold durations

Type: task
Status: open
Blocked by: 10, 05

## Question

Rest and hold durations are edited today through mm:ss steppers
(`InlineSetEditor`, and the rest-duration rows in the program editor). A native
time picker — iOS wheel, Material time dialog — is both faster and more
conventional.

Decide with ticket 05's rest surface in hand: which edits move to the native
picker entirely, and which keep the stepper because the common adjustment is
`+15s` rather than a new total. A picker is better at "set 2:30" and worse at
"one more click of fifteen seconds" — the app needs both, so this may end as a
picker plus a stepper row rather than a replacement.

Constraints: the picker must work inside the sheet from ticket 11, respect the
dark `Host` preset from ticket 10, and not regress the timed-hold flow (the hold
target is a first-class value, not a settings detail).

## Answer

<!-- which surfaces take the picker, which keep the stepper, and why -->
