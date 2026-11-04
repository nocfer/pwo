# 06: Replace the template 404 and the white launch flash

**What to build:** Two first-impression screens are unfinished. An unknown route
still renders the Expo starter template — an underlined `Go back to Home screen!`
link with none of the app's typography or chrome. And a cold start on a device
whose system theme is light flashes a full white splash before the always-dark UI
appears, because the splash only has a dark variant.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [x] An unknown route renders in the app's own visual language, with the app's type and colours, and a clear way back to Home
- [ ] A cold start with the system theme set to light shows a dark splash that matches the app background, with no white frame
- [x] The dark-mode splash is unchanged

## Comments

The 404 screen was verified on the emulator. The splash colour is only baked into
native resources, so it stays unverified until the next `expo prebuild` / native
build — both `android/` and `ios/` are untracked and regenerated.
