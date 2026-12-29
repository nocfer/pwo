# The exercise Catalogue is bundled and read-only

Status: accepted (2026-12-29). Covers the Kotlin app only.

PWO ships 5,632 movements with instructions, taken from openGym at commit `1160bc0`. The
React Native branch `feature/opengym-catalogue` made the data file and was never merged; its
screens and storage were not carried over.

## Decisions

- **Entries are not Exercises until added.** They live in one JSON asset, read into memory
  the first time a screen needs it. The user's Exercises stay a short list of their own.
- **The id is the provenance.** An added Exercise gets the id `opengym:<source id>` on every
  device. Backups and shared Programs match on it, so the database and the Backup format did
  not change, and instructions are looked up by it. The React Native branch planned extra
  columns and a second Backup version for this.
- **One Exercise per name.** Adding an entry whose name the user already has reuses theirs.
  Spaces, hyphens and other punctuation don't count: "Pull Up" is "Pull-Up".
- **Text only.** openGym's images and animations have other owners.

## Consequences

- The text is AGPL-3.0-only, part of it first published under MIT. The notices ship in the
  app and open from Profile. PWO's own code stays GPL-3.0-only.
- Source ids must stay the same when the file is updated.
- Exercises the source measures by distance, such as carries, are logged like any other.
