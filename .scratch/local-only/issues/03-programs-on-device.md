# 03: Programs live on the device

**What to build:** Programs move into the LocalStore the same way Exercises did in
ticket 02. Authoring, editing, deleting and importing a Program (including by QR) works
in airplane mode and survives a force-quit.

A Program is a flat, ordered list of Blocks, which is what the code already does.
Ticket 02's mechanisms carry this ticket. If it needs a new one, that is the finding to
report.

Integrity becomes the LocalStore's job: deleting an Exercise that a Program still uses
is refused by the store, and the screen shows that refusal. Today the dependency check
runs against whatever happens to be loaded in memory.

The leftover Challenge code is deleted. The generator was already removed, but its
types, validation short-circuits, dependency checks and list filters remain. This
ticket also removes the `builtin` source for Programs.

Two existing bugs go away with this move and must stay fixed:
- A Program created with no network gets an empty id, so it collides with the next one.
- A Program that uses an Exercise outside the first catalog page fails to save, with an
  error saying the Exercise "no longer exists".

**Blocked by:** 02.

**Status:** ready-for-agent

- [ ] Program reads and writes go to the LocalStore, with no network and no sign-in check
      on either path.
- [ ] Program ids are client-minted UUIDs. Creating two Programs in a row with no network
      gives two distinct Programs.
- [ ] A Program that uses any existing Exercise saves, whatever order the Exercises were
      created in.
- [ ] Deleting an Exercise that a Program uses is refused by the LocalStore, and the
      user is told which Programs use it.
- [ ] Importing a Program by QR saves it locally with no network.
- [ ] Turning a Program's default rest off, or setting it to 0, persists as off/0 after a
      reopen. It does not come back as 60 seconds.
- [ ] No Challenge or `builtin` code paths remain for Programs.
- [ ] The Programs Repository is tested through its own interface on the in-memory driver.
- [ ] The `useDataContext` / `useDataActions` surface for Programs keeps its shape, and
      no screen is rewritten.
