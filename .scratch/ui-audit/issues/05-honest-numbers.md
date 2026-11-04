# 05: The program detail and Statistics report honest numbers

**What to build:** Three places show a number that is not true. The program detail
summarises a timed block as `3 sets × 0 reps`, while the same block reads `3 × 60s`
in the import preview and `Hold 1:00` in the session. The Statistics "Overall
Progress" tiles render `0` for every value while the data is still loading, which
reads as data loss next to a "This Week" card that already has a count. The
progression chart also prints its Y axis as three identical labels whenever the
series is flat, which looks like a broken axis.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [x] A timed block on the program detail reads as a hold with its duration, never `0 reps`
- [x] A rep block on the program detail is unchanged
- [x] Opening Statistics never shows zeroed totals once data exists: the tiles either keep their previous value, show a loading placeholder, or fill without a visible zero frame
- [x] A progression series with no variation gets distinct, sensible Y-axis labels rather than the same number three times

## Comments

`formatExerciseDetail` and `yAxisTicks` are covered by
`__tests__/components/program/ProgramView.test.ts` and
`__tests__/components/progress/LineChart.test.ts`. The skeleton itself was not
captured — it lasts one frame — but the tiles render real values on open rather
than zeroes.
