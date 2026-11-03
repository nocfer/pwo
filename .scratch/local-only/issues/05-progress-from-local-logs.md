# 05: Progress computed from local Logs

**What to build:** PRs, Volume, Consistency, Progression and per-Program progress are
computed on the device from local Logs, and the app stops asking a server for them (see
`docs/adr/0002`). Picture finishing a workout in a basement gym with no signal: the new
PR shows on the recap, weekly Volume updates, and the charts redraw.

The same applies to the two other things a Session reads from history:
- set prefill, meaning "what did I lift last time", used when a Session starts
- the PRs shown on the workout recap

All of these sit behind one Progress module that answers every aggregate from Logs.
Today ten hooks each fetch, retry and handle errors on their own, and several fetch the
same endpoint. Afterwards the hooks are thin subscribers that recompute when Logs change.

There is no server to match, so the device's definition of each aggregate is the only
one. Where today's numbers were estimates, decide the definition and write it down. For
example, per-Program session counts are currently guessed from recent activity.

**Blocked by:** 04.

**Status:** ready-for-human

- [x] PR, Volume, Consistency, Progression, per-Program progress, set prefill and recap
      PRs are all derived from local Logs, with no network on any read path.
- [x] Completing a Session immediately updates every affected stat and chart, with no
      manual refresh.
- [x] Aggregate definitions are written down where they were previously estimated or
      server-defined, including how timed holds count toward Volume and PRs.
- [x] Aggregates are tested by seeding Logs on the in-memory driver and asserting results,
      with no rendering.
- [ ] Aggregates stay correct over a heavy user's worth of Logs, and the progress screens
      stay responsive on a mid-range device.
- [x] No component knows about API error kinds. Progress cards show empty and error
      states based on the local result.

## Comments

**Implemented** in `b4559d7` (`feat(progress): compute Progress from local Logs`), with
two follow-ups: `0875349` (names from the Logs' snapshot) and `b7ad0b7` (code-review
findings). Awaiting human review and a run on a mid-range device; the box for that
criterion stays open until then.

What landed:

- `lib/repositories/progress.ts`: `createProgressRepository(driver, logs)` is the one
  Progress module. It reads `logs` and `log_sets` and stores nothing. It provides
  `overview`, `week`, `consistency`, `program`, `prs`, `progression`,
  `exercisesWithData` and `prefill`. Its `subscribe` is the Logs change signal, so
  every reader recomputes when a Log is appended. It is wired into `createRepositories`
  as `progress`. No migration was needed: the indexes from 04 cover every query.
- `hooks/data/useProgress.ts` replaces eight hook files. Each hook is a thin
  `useLiveQuery` subscriber that returns `{ data, loading, error }`, where `error`
  means the LocalStore failed to open or the read failed. `usePrefill` reads the same
  way. The recap uses the new `usePRsBefore(sessionId, exerciseIds)`. It judges PRs
  against every other Log, so the flags hold still once the Session's own Log lands.
  Hold PRs now reach the recap too, through `bestDurationById`.
- `useLiveQuery` now returns `undefined` when its `repository` or `read` changes, until
  the new read lands. Before, it kept the old answer. That lost the prefill on a cold
  start into a Session: `prefill([])` resolved before the Program loaded, and the
  empty answer was taken as final. It also made the chart show the previous
  Exercise's points after a switch. The repo has no harness for rendering hooks, so
  this has no unit test.
- Home's prioritisation reads `recentActivity` (`{ programId, completedAt }`) from the
  overview. Home's weekly chart is the current week of `useConsistencyData(1)`, which
  replaces `useWeeklyActivity`.
- Per-Program progress no longer guesses anything. `ProgramView` takes
  `progress: { sessionsCompleted, timeSpentSeconds } | null`. The faked
  `totalSessions` and `nextSessionIndex` are gone; both were always 1.
- PR and chart names prefer the current Exercise name. For a deleted Exercise they use
  the name it was last logged under, never its id.
- Weights now display in lb, not kg, on the PR card and the chart axis. This matches
  the Session UI and the unit Logs are stored in.
- Deleted:
  - `lib/mappers/stats.ts`, `hooks/useAsyncData.ts`, and the hooks `useLiveProgress`
    (unused) and `useWeeklyActivity`.
  - The stats and prefill endpoints and their types, `isLoadFailure`, and the
    `PrefillEntry`/`PrefillData` types.
  - The dead progress types, and the dead UTC `formatDate`.
  - All of `DataContext`'s version reducer: `progressVersion`, `historyVersion`,
    `completedVersion`, `refreshAll`, `refreshProgress`, `useRefreshVersions`.
- `ProgressCardError` no longer offers a retry, since there is nothing to refetch.

**Definitions.** The device's definition of each aggregate is the only one. Where the
old Backend (`pwo-be`) had one, it was the starting point; changes are marked.

- **Day and week.** A day is the local calendar day of the timestamp; the Backend used
  UTC (changed). A week runs from local Monday to Sunday. A Session's time is
  `completed_at − started_at`.
- **Volume** is Σ weight × reps over rep Sets. Bodyweight Sets (weight 0) and holds add
  nothing.
- **Reps** come from rep Sets only, bodyweight included. Holds add none.
- **PRs** are the current best of each kind per Exercise, dated by the first Set that
  beat every earlier one; a later tie doesn't move it. They are listed newest first,
  heaviest kind first on a tie. The kinds:
  - `max_weight`: the heaviest rep Set with weight above 0.
  - `estimated_1rm`: Epley, weight × (1 + reps / 30), to one decimal, from weighted
    Sets with reps.
  - `max_volume`: the largest single-Set weight × reps.
  - `max_reps`: the most reps in a single Set, bodyweight included. The Backend summed
    reps per workout (changed), which made adding a Set to a Program look like a PR.
  - `max_duration`: the longest hold (new). A hold sets no other PR. A bodyweight Set
    only ever sets `max_reps`.
- **Consistency**:
  - The heatmap counts Sessions per local day, at levels 0, 1, 2–3 and 4+.
  - The streak counts consecutive local days with a Session, ending today, or
    yesterday if today has none yet.
  - Active Programs are the distinct Programs with a Session in the last 30 days. This
    was "Active Workouts", renamed.
- **Progression** is one point per local day over the last N local days (today
  included), from rep Sets only. Each point has the day's total reps, plus the top
  weight and Volume of its weighted Sets. The trend compares the average of the second
  half of the points with the first, on weight when there is any and reps otherwise;
  within ±5% it is stable.
- **Per-Program progress** counts the Logs whose `program_id` is the Program's id, and
  the time they took. Editing a Program keeps its id; a deleted and re-created Program
  starts again from zero.
- **Set prefill** uses each Exercise's last rep Set, by completion time and then
  position. The Backend never implemented prefill.
- **Recap PRs** compare a Session's top weight or longest hold with the Exercise's best
  from every other Log. With no prior best there is no PR.

**SQL vs TS.** Both, split by what each is good at:

- **SQL** selects through the indexes and does the reductions over many rows:
  - one summary row per Log (reps, Volume)
  - per-Exercise reads
  - latest-Set lookups, using `ROW_NUMBER` for prefill
- **TS** does everything calendar-shaped (local days, Monday weeks, streaks, the
  heatmap grid) and the PR running best, over those rows. Day boundaries follow the
  device's time zone. Doing that in SQL with `'localtime'` would depend on the engine
  build, which on web is wasm. TS also keeps every rule in one readable place.

**Performance.** `__tests__/lib/repositories/progress.test.ts` seeds 1,000 Logs and
30,000 Sets: about 4.5 years at roughly 4 Sessions a week, 40 Exercises, a tenth of
them holds. It then runs all nine aggregates together. On the in-memory driver they
take about 105ms, against a 500ms budget, and the whole test, seeding included, takes
about 340ms. `prs()` with no filter is the heaviest, because it streams every Set into
JS. If a device run shows it, the upgrade is a `GROUP BY` per Exercise and kind. No
retention or pruning looks necessary.

Deferred or worth knowing:

- Exercises with only holds have no Progression metric: the chart covers reps, weight
  and Volume. They are left out of the chart's picker, though their `max_duration` PRs
  still show.
- Weekly Volume (`WeeklyStats.totalVolume`) is computed and tested, but no screen
  shows it yet.
- The Statistics tab's pull-to-refresh is now cosmetic. It replays the entrance
  animation and reloads nothing; there is nothing to reload.
- `lib/api.ts` now has no importers. It holds only `APIError`, `getAuthToken`, the
  unused `request` and `isAPIAvailable`. Ticket 09 can delete it whole.
- Some field names inherited from the screens still use "workout"
  (`totalWorkoutsCompleted`, `workoutCount`, `totalWorkouts`). Renaming them means
  changing those screens.

