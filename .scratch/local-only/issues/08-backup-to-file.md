# 08: Backup to a file and restore

**What to build:** With no Backend, the device holds the only copy of a user's history.
So the user can export everything (Exercises, Programs and Logs) to one file from the
profile screen, and restore from that file on the same or another device. A lost or
wiped phone then costs nothing more than whatever happened since the last backup.

Restoring into a LocalStore that already has data is a union, not an overwrite. Ids are
UUIDs, so a record present in both places is the same record, and nothing is duplicated.
Logs are immutable, so a Log already present is kept as is.

The file carries a format version, so a newer app can read backups from an older one and
an older app refuses a newer backup clearly instead of half-importing it.

Today's profile export writes a JSON file that the app can't read back. This replaces it.
Sharing a single Program by QR stays a separate flow.

**Blocked by:** 03, 04.

**Status:** ready-for-agent

- [ ] The user can export all Exercises, Programs and Logs to a single file from the
      profile screen, on every supported platform.
- [ ] Restoring that file on a fresh install reproduces the same Exercises, Programs,
      history and progress.
- [ ] Restoring into a LocalStore that already has data adds what's missing and never
      duplicates or drops records.
- [ ] A restore is all-or-nothing: a corrupt or unreadable file leaves the LocalStore
      untouched and tells the user why.
- [ ] Backups carry a format version. A backup from a newer format is refused with a
      clear message.
- [ ] Export → restore round-trips are tested on the in-memory driver.
