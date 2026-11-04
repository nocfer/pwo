# 04: Prototype the session screen at Hevy density

Type: prototype
Status: claimed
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

<!-- the user's verdict on proportions and ordering, what the artifact settled,
     where Space Grotesk survived, and what got rejected -->
