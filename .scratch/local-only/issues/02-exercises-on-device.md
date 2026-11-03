# 02: Exercises live on the device

**What to build:** This is the tracer bullet: the first entity to live entirely in the
LocalStore. It proves the whole path on the smallest surface. Test it in airplane mode:
create an Exercise, rename it, delete another, force-quit, reopen, and everything is as
you left it. No request is attempted at any point.

A fresh install starts with no Exercises. There are no built-in Exercises any more, so
users create their own and the `builtin` source stops existing. Ids are client-minted
UUIDs, so an Exercise has its final id the moment it is created.

The Exercise list is now local, so the network-era pieces around it go: catalog
pagination ("load more"), the Exercise-name cache, and lookups that only worked if the
right page had been fetched. Resolving an Exercise's name becomes a plain lookup.

This ticket also sets the pattern the next tickets reuse:
- the shape of a Repository over the driver seam. Repositories are concrete modules,
  tested on the in-memory driver, with no extra interface in front of them.
- how readers learn that data changed. This replaces the version-counter refetches.

Programs, Logs and progress keep using the old path for now.

**Blocked by:** None (can start immediately; 01 is done).

**Status:** ready-for-agent

- [ ] Exercise reads and writes go to the LocalStore on every platform the app supports,
      with no network call on either path and no sign-in check.
- [ ] A fresh install has an empty Exercise list, and nothing in the Exercise path
      refers to a `builtin` source.
- [ ] Exercise ids are client-minted UUIDs. No temporary ids are created and no creation
      path can produce an empty id.
- [ ] Exercises survive a force-quit and an app restart.
- [ ] Screens learn about Exercise changes through the new change signal, not a version
      counter or a full refetch.
- [ ] Every Exercise is resolvable by id with no pagination. "Load more" and the name
      cache are gone from the Exercise path.
- [ ] The Exercises Repository is tested through its own interface on the in-memory
      driver: create, rename, delete, list.
- [ ] Screens are unchanged apart from removing pagination UI.
