# 06: Replace the template 404 and the white launch flash

**What to build:** Two first-impression screens are unfinished. An unknown route
still renders the Expo starter template — an underlined `Go back to Home screen!`
link with none of the app's typography or chrome. And a cold start on a device
whose system theme is light flashes a full white splash before the always-dark UI
appears, because the splash only has a dark variant.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [x] An unknown route renders in the app's own visual language, with the app's type and colours, and a clear way back to Home
- [x] A cold start with the system theme set to light shows a dark splash that matches the app background, with no white frame
- [x] The dark-mode splash is unchanged

## Comments

The 404 screen was verified on the emulator.

The splash colour lives in native resources, so it needed a native build to
prove. The generated `android/app/src/main/res/values/colors.xml` still said
`#ffffff` because `expo prebuild` had not run since `app.json` changed, so that
value was corrected in place and the release APK rebuilt. `aapt2 dump resources`
on the APK now reports `color/splashscreen_background = #ff0a0b0e`, with
`windowSplashScreenBackground` pointing at it. The next prebuild regenerates the
file from `app.json`.
