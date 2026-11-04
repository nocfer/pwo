# 04 — Media file lifecycle

**What to build:** No Media file outlives the Exercise that owns it, and nothing is left
behind by a crash.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Deleting an Exercise deletes its Media files (and thumbnail) after the database
      delete commits.
- [ ] On app start, a sweep deletes any file in the media folder that no Exercise
      references. It runs off the critical path and never blocks first render.
- [ ] The sweep never deletes a file that a pending create (ticket 01's
      attach-on-save) is about to reference.
- [ ] Tests cover the sweep against the in-memory driver with a fake file listing.

## Comments
