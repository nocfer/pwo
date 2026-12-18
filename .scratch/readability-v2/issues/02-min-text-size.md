# 02: No text renders below 12 px

**What to build:** Find every `fontSize` below 12 in `app/` and `components/` (currently ~19 call sites of 9–11). Raise body/meta text to 12 (or 13 where it is secondary info in a list row). ALL-CAPS badges may stay at 11 with letter-spacing ~0.5. Section labels: 12 px, semibold, letter-spacing 1.2, colour `muted`.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `grep` for `fontSize: 9|10` returns nothing; `fontSize: 11` only on uppercase badges
- [ ] Tight surfaces (active-workout mini bar, Live Activity / Dynamic Island targets, tab bar) checked for wrapping or truncation at the new sizes
- [ ] If a size scale exists or is added, components use it rather than literals
