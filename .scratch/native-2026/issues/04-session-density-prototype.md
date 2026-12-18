# 04: Prototype the session screen at Hevy density

Type: prototype
Status: resolved
Blocked by: —

## Question

Build a rough, throwaway version of the active-workout screen — a screen, a
screenshot sequence, or a runnable mock — that answers one question: **does this
proportion and ordering feel right in the hand?**

The direction is decided, not up for grabs. What the prototype must embody:

- **Density is the lesson.** Hevy's largest element is the exercise *name*
  (~18–20pt); set numerals are ~17pt, roughly 1.2× body. Today's screen runs 40px
  numerals in 90px rows. Five identical rows fill the viewport and the eye has
  nowhere to land.
- **Keep the accordion**: one exercise expanded, the rest collapsed to a line.
  Sessions are ~6 exercises × 4–5 sets — all-expanded is a 30-row scroll.
- **Per-row ✓ is the only logging action.** The bottom `LogActionBar` is deleted.
  There is no other primary button competing with the row.
- **Prefill + a read-only previous value** replaces the free-hanging
  `Last · 129.6 × 5` shorthand, which nobody can decode.
- **Delete the reorder chevrons** from a live workout. Moving exercises is an
  editing action, not a training action.
- **A stats strip** carries elapsed time, volume and sets done, so the header
  stops being a three-way fight between a truncated program name, a timer pill
  and an End pill.
- **System type for everything except the numerals**, and the numerals are no
  longer hero-sized — so the prototype must also decide *where Space Grotesk
  survives*, if at all. Answer it in the artifact, not in prose.
- Text floor 12px, three text levels, current set marked by lime border + 4px
  left bar + tint (never tint alone). The `NOW` / `UP NEXT` / `DONE` badges are
  suspect — argue for or against them in the artifact.

Rest presentation is **not** decided here: ticket 05 takes that. Leave a labelled
placeholder where the rest surface will live.

Deliverable: the artifact (screenshot / recording / branch) linked from this
ticket, plus a short note on what the user reacted to and what changed. Throw the
code away afterwards — it is a question-answerer, not a branch to merge.

## Answer

The artifact is `app/__prototype/session.tsx` (throwaway, never merged), rendered
at 390 × 844 and reviewed by the user.

**Verdict.** The density and ordering were accepted. The header was **rejected**:
the user preferred the app's existing header ("I liked the old header. It wasn't
that bad"), so the prototype keeps the program name + elapsed pill + End pill and
the stats strip was reduced to Volume and Sets.

**What the artifact settled** (checked against HIG / Material 3 / WCAG 2.2, not
by eye — sources in the ticket discussion):

| Decision | Value | Basis |
| --- | --- | --- |
| Row pitch | 52 | Material data-table row; clears a 48 dp target |
| Set numerals | 17 | iOS body default |
| Exercise name | 20 | iOS title3 |
| Value fields | 44 tall | iOS target floor |
| ✓ cell | 44 hit / 26 visual | "visuals stay small, hit areas grow" |
| Current check | lime **outline** | fill already means done |
| Space Grotesk | name only | M3 gives the brand face to large styles |
| Add exercise | removed | planning action, not training |
| Rest | docked bottom bar | thumb reach |
| Type steps | 12 / 13 / 17 / 20 | no step below 1.08 |

**Still open, handed to ticket 08.** Restoring the old header brings its old
weakness back: at 390 pt with two pills the name gets ~200 px at 22 pt, so
`Upper / Lower Strength` ellipsizes. Options are letting the name wrap to two
lines, demoting the elapsed time to plain text, or moving End into the `···`
menu. Not decided here.

**Also handed to ticket 05:** the docked rest bar is now a concrete candidate —
countdown, next set, `+15s`, Skip, all inside the bottom 80 px.
