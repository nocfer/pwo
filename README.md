# PWO

A workout tracker for Android: build your programs, log your sets, and get told when the rest is over. No account and no server.

**Install:** add this repository in F-Droid (Settings > Repositories > +), then search for PWO. It needs Android 13 or later.

```
https://nocfer.github.io/fdroid/repo?fingerprint=83AAF0152D2424A4209AF6FA27CC2A93131422F952D66231911E8C99EF651312
```

## Code

| Folder | Content |
|---|---|
| `native/` | The app: Kotlin, Jetpack Compose, Room. See [ADR-0007](docs/adr/0007-android-native-only-in-kotlin.md) |
| `CONTEXT.md`, `docs/adr/` | The words we use, and the decisions |
| Everything else | The older React Native app. It stays until the move to the new one is finished |

```sh
cd native
./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleRelease
```

It needs Java 17 and the Android SDK. A local build is signed with the computer's debug key.

## Release

Write what is new in [nocfer/fdroid](https://github.com/nocfer/fdroid), then push a tag such as `v2.1`. GitHub builds and signs the app, and publishes it here and on F-Droid. The signing key is in the repository's secrets and in its owner's password manager.

## Fonts

DM Sans and Space Grotesk, under the SIL Open Font License: see `native/licenses/`.

## Licence

Copyright © 2025–2026 Ferdinando Nocera. PWO is free software under the [GNU General Public License, version 3](LICENSE) only.

- **Additional permission under section 7 of the GPL:** you may combine PWO with Google's ML Kit and Google Play services libraries, which scan QR codes, and distribute the result.
- **Exercise catalogue:** the text in `native/app/src/main/assets/catalogue/` comes from [openGym](https://github.com/DuarteSantos8/openGym) under the GNU Affero General Public License, version 3 only, and part of it from ExerciseDB v1 under the MIT licence. See the [notices](native/app/src/main/assets/catalogue/NOTICES.md).
- **Not covered:** the fonts have their own licence, above. The older app's sounds in `assets/sounds/` are of unknown origin. The new app does not use them: its rest alert is made by `native/tools/make_rest_over.py`.
