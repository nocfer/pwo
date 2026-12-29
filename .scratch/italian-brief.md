# PWO in Italian: rules for all three agents

PWO is an Android workout app in `native/` (Kotlin, Compose, Room). It is being made bilingual: English (default) and Italian, following Android's per-app language. The user is Italian. Read `CONTEXT.md` for the domain words.

Three agents work at once, each in its own git worktree and branch. **Touch only the files you own** (your prompt lists them) plus your own `strings_<area>.xml`. If you need a change elsewhere, do not make it: report it.

## How
- Your strings go in `native/app/src/main/res/values/strings_<area>.xml` and `values-it/strings_<area>.xml`. Prefix every name with `<area>_`. Every string exists in both.
- Shared words are already in `values/strings.xml` and `values-it/strings.xml`: use those, do not edit or duplicate them.
- Shared helpers: `ui/Words.kt` (`Resources.count(R.plurals.x, n)`, `minutes`, `summary(block)`, `size(program)`, `dateFormat(skeleton)`, `Category.label`) and `domain/Message.kt` (`Message(R.string.x, args)`, `UserError`). `Nav.say` takes a String or a Message; `Nav.save` already shows a `UserError`'s text.
- In composables use `stringResource` / `pluralStringResource`, or `LocalResources.current` for the helpers and inside lambdas. Lazy list builder blocks are not composable: read the string above them.
- The `domain` package must keep running in plain JVM unit tests: no Context there, only resource ids through `Message` or `@StringRes`.
- Replace the old helpers in your files: `count(n, "noun")`, `formatMinutes`, `Block.summary()`, `Category.name`, `DateTimeFormatter.ofPattern("MMM d")`. Do not delete those helpers from `Format.kt`; the coordinator does that at the end.
- The English text must read exactly as it does today. Do not redesign, rename or refactor anything else. Keep the code's dense style. Never put prose together from fragments that Italian would order differently: use one string with arguments (`%1$s`).
- Include accessibility text (content descriptions, `onClickLabel`, semantics).
- Plurals in Italian need `one`, `many` and `other` (lint asks for `many`). Escape apostrophes in XML as `\'`.
- Never translate or change what is stored or exchanged: JSON keys, ids, icon names, preference keys, notification action and channel ids, nav keys.

## Italian
Informal "tu", short and natural, as an Italian lifter would say it, not word for word. Sentence case, correct accents (è, più, à). Glossary:
Program = programma · Workout = allenamento · Set = serie · Reps = ripetizioni ("rip." when tight) · Rest = recupero · Warm-up = riscaldamento · Hold = tenuta · Exercise = esercizio · Library = Libreria · Exercise catalogue = catalogo esercizi · Record/PR = record ("PR" stays) · Backup = backup · Skip = salta · Log a set = segna · day streak = giorni di fila · Statistics = Statistiche · Profile = Profilo · Settings = impostazioni. "Home", "PWO", "kg" and "QR" stay.
Watch lengths: buttons, notification actions and table headers have little room.

## Checks
- Build only through `../.scratch/italian-gradle-one.sh <tasks>`, run from your worktree's `native/` folder. It queues behind the other agents. Use `:app:compileDebugKotlin` while working, and once at the end `:app:testDebugUnitTest :app:lintDebug`. Do not run release builds.
- Do not use an emulator or adb: the coordinator does the visual check.
- When done, search your files for leftover user-visible English literals.
- Update tests that your change affects, and add one only for new logic.
- Commit to your own branch (Conventional Commits, English). Do not push, merge, or touch other branches, worktrees or remotes.

## Report (short)
Commit hash; test and lint result; anything unfinished or needed in files you do not own; the up to ten Italian phrases you are least sure of, with the English.

## Who owns what
Paths are under `native/app/src/main/java/dev/nocfer/pwo/`.
- **catalogue**: `domain/Catalogue.kt`, `domain/Starters.kt`, `App.kt`, `ui/CatalogueScreens.kt`, `ui/HomeScreen.kt`, `assets/catalogue/*`, `CatalogueTest.kt`, `docs/adr/0008*`
- **workout**: `ui/WorkoutScreen.kt`, `ui/Recap.kt`, `ui/StatisticsScreen.kt`, `ui/Root.kt`, `workout/*`, `domain/Workout.kt`, `domain/Progress.kt`, `WorkoutTest.kt`
- **library**: `ui/LibraryScreen.kt`, `ui/ProgramEditor.kt`, `ui/ExerciseEditor.kt`, `ui/ProfileScreen.kt`, `ui/ShareScreens.kt`, `ui/Kit.kt`, `data/*`, `domain/Backup.kt`, `domain/Validation.kt`, `BackupTest.kt`
- **coordinator only**: `domain/Format.kt`, `domain/Model.kt`, `domain/Message.kt`, `ui/Words.kt`, `values*/strings.xml`, Gradle files

Functions used across areas keep their name and signature (`shortDate`, `shareText`, `StatTile`, `nextUp`, `CatalogueEntry.title`, `CatalogueEntry.line`, `rememberCatalogue`, `rememberSearch`, `App.catalogue`, `STARTERS`, `COMMON_LIFTS`). If one must change, say so in your report with the callers to fix.
