# Exercise media stays on the device and is not part of a Backup

Status: accepted.

An Exercise can carry one photo or short video the user took of it, so they remember how
to perform it. That media lives only on the device that captured it. A Backup does not
contain it, and restoring a Backup never adds, changes or removes it.

## Considered Options

Embedding the media in the Backup was the alternative. A Backup is one versioned JSON
file (ADR-0005), so the media would go in as base64. A few 15-second clips would make
the file tens of megabytes, slow both export and restore, and make the all-or-nothing
validation read a payload that is mostly opaque bytes. A sidecar archive (zip of the JSON
plus media files) avoids the base64 cost, but it changes the file format, needs a zip
dependency on every platform including web, and turns a readable file into a container.
Media is a memory aid, not training data: losing it with the device is a smaller loss
than losing Logs, and it can be retaken.

## Consequences

- Restoring a Backup on a new device brings back every Exercise without its media.
- Changing an Exercise's media does not change its `updatedAt`, which only arbitrates
  the fields a Backup carries.
- Revisit this if users ask to move media between devices; the sidecar archive is the
  likely path, behind a new `BACKUP_VERSION`.
