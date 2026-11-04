# 12: Pickers on a native sheet

Type: task
Status: open
Blocked by: 11

## Question

The two picker sheets are the heaviest hand-rolled surfaces in the app: the
program selector on Home and the exercise picker inside `ProgramForm`. Both are
lists with search and chips, both are currently clipped by the system nav bar
(audit §A6, §A9).

Rebuild them as a native `BottomSheet` plus `RNHostView` wrapping a `FlatList`,
keeping the RN search field and the chips exactly as they are — the content is
dense and branded, so it stays RN; only the container and its gestures go
native.

Verify: nested scroll (list inside sheet), keyboard avoidance with the search
field focused, selection state survives dismissal, and the footer button is above
`insets.bottom` in both 3-button and gesture navigation.

## Answer

<!-- the structure adopted, what broke, and screenshots of both modes -->
