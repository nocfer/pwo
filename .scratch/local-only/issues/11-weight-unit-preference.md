# 11: Weight unit preference

**What to build:** Weights are stored and shown in kg, the default. The profile already
has an lb/kg toggle, but nothing reads it. Make it real: the choice persists on the
device, and every place that shows or edits a weight (Set editor, rest sheet, recap,
PRs, progression chart, Volume) uses it.

Stored values stay in kg. Choosing lb converts for display and input only, so switching
units never rewrites history.

**Blocked by:** None (can start immediately).

**Status:** needs-triage

- [ ] The unit choice persists across restarts, and defaults to kg.
- [ ] Every weight shown or entered in the app uses the chosen unit, including the Set
      editor's step size.
- [ ] Switching units changes display only. Logs, PRs and Backups keep kg.
- [ ] Conversion and rounding are tested in one place.
