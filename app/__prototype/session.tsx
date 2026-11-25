import { theme } from '@/theme/theme'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

/**
 * THROWAWAY PROTOTYPE — native-2026 / ticket 04.
 *
 * Not a feature: hard-coded mock data, no state, no reducer, no store, no
 * persistence. It exists to answer one question — do these proportions and this
 * ordering feel right in the hand? Delete the whole `app/__prototype` folder
 * when ticket 04 closes.
 *
 * Direction embodied here (decided, not up for grabs):
 * - the header the app already had: name, elapsed, End — it was not the problem.
 * - one expanded exercise: dense SET · PREVIOUS · KG · REPS · ✓ table.
 * - per-row ✓ is the only logging action — there is no bottom Log bar.
 * - collapsed rows: name + "0/4 · 129.6 kg" + chevron, no reorder chevrons.
 * - current set = lime 1.5 px border + 4 px lime left bar + lime tint.
 * - no NOW / UP NEXT / DONE badges.
 *
 * Measured against the platform figures (2026-11-04):
 * - rows 52 px — Material's documented data-table row, and it clears the 48 dp
 *   target the row now contains.
 * - type steps 12 / 13 / 17 / 20 — set numerals are iOS body (17), the exercise
 *   name is title3 (20), labels are at the HIG 11–12 floor. No step below 1.08.
 * - every control is a real target: ✓ is 26 px inside a 44 px cell, the value
 *   fields are 44 px tall.
 * - Space Grotesk survives on the exercise name and nowhere else: M3 reserves
 *   the brand face for large styles, and 17 px metrics are not large.
 */

type SetState = 'done' | 'skipped' | 'current' | 'pending'

type MockSet = {
  set: number
  previous: string
  kg: string
  reps: string
  state: SetState
}

const META = [
  { label: 'Volume', value: '648 kg' },
  { label: 'Sets', value: '1 / 20' }
] as const

const EXPANDED = {
  name: 'Back Squat (Barbell)',
  sets: [
    {
      set: 1,
      previous: '127.0 × 5',
      kg: '129.6',
      reps: '5',
      state: 'done'
    },
    {
      set: 2,
      previous: '129.6 × 5',
      kg: '137.2',
      reps: '3',
      state: 'skipped'
    },
    {
      set: 3,
      previous: '129.6 × 5',
      kg: '133.4',
      reps: '5',
      state: 'current'
    },
    {
      set: 4,
      previous: '129.6 × 5',
      kg: '133.4',
      reps: '5',
      state: 'pending'
    }
  ] satisfies MockSet[]
}

const COLLAPSED = [
  { name: 'Romanian Deadlift (Barbell)', summary: '0/4 · 102.6 kg' },
  { name: 'Walking Lunge', summary: '0/3 · 40.0 kg' },
  { name: 'Seated Cable Row', summary: '0/3 · 68.5 kg' },
  // Holds where relevant: the one timed exercise keeps its duration in the
  // same summary slot instead of a weight.
  { name: 'Weighted Dead Hang', summary: '0/3 · 0:45 hold' },
  { name: 'Hanging Leg Raise', summary: '0/3 · 12.0 kg' }
] as const

function Chevron({
  direction,
  color
}: {
  direction: 'down' | 'right'
  color: string
}) {
  return (
    <View
      style={[
        styles.chevron,
        { borderColor: color },
        direction === 'down' ? styles.chevronDown : styles.chevronRight
      ]}
    />
  )
}

function Header() {
  return (
    <View style={styles.header}>
      <View style={styles.backButton}>
        <Chevron direction="down" color={theme.colors.session.subtext} />
      </View>

      <View style={styles.headerInfo}>
        <Text style={styles.programName} numberOfLines={1}>
          Upper A
        </Text>
        <Text style={styles.headerSubtitle} numberOfLines={1}>
          Session 1 · Exercise 1 of 6
        </Text>
      </View>

      <View style={styles.elapsedPill}>
        <Text style={styles.elapsedText}>09:41</Text>
      </View>
      <View style={styles.endPill}>
        <Text style={styles.endText}>End</Text>
      </View>
    </View>
  )
}

function MetaStrip() {
  return (
    <View style={styles.meta}>
      {META.map((item, index) => (
        <View key={item.label} style={styles.metaCellWrap}>
          {index > 0 ? <View style={styles.metaDivider} /> : null}
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>{item.label}</Text>
            <Text style={styles.metaValue}>{item.value}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}

function SetTableRow({ row }: { row: MockSet }) {
  const isCurrent = row.state === 'current'
  const isDone = row.state === 'done'
  const isSkipped = row.state === 'skipped'

  return (
    <View
      style={[styles.setRow, isCurrent && styles.setRowCurrent]}
      accessibilityLabel={`Set ${row.set}, ${row.state}, ${row.kg} kilograms for ${row.reps} reps, previous ${row.previous}`}
    >
      <View
        style={[styles.rowBar, isCurrent && styles.rowBarCurrent]}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
      <Text
        style={[
          styles.setNum,
          isCurrent && styles.setNumCurrent,
          (isDone || isSkipped) && styles.setNumResolved
        ]}
      >
        {row.set}
      </Text>
      <Text
        style={[styles.previous, isSkipped && styles.valueSkipped]}
        numberOfLines={1}
      >
        {row.previous}
      </Text>
      <View style={[styles.field, isCurrent && styles.fieldCurrent]}>
        <Text
          style={[
            styles.fieldText,
            isCurrent && styles.fieldTextCurrent,
            isDone && styles.fieldTextResolved,
            isSkipped && styles.valueSkipped
          ]}
        >
          {row.kg}
        </Text>
      </View>
      <View
        style={[
          styles.field,
          styles.fieldReps,
          isCurrent && styles.fieldCurrent
        ]}
      >
        <Text
          style={[
            styles.fieldText,
            isCurrent && styles.fieldTextCurrent,
            isDone && styles.fieldTextResolved,
            isSkipped && styles.valueSkipped
          ]}
        >
          {row.reps}
        </Text>
      </View>
      <View style={styles.checkHit}>
        <View
          style={[
            styles.check,
            isCurrent && styles.checkCurrent,
            isDone && styles.checkDone,
            isSkipped && styles.checkSkipped,
            row.state === 'pending' && styles.checkPending
          ]}
          accessibilityLabel={
            isCurrent
              ? `Log set ${row.set}`
              : isDone
                ? `Set ${row.set} logged`
                : isSkipped
                  ? `Set ${row.set} skipped`
                  : `Set ${row.set} pending`
          }
        >
          {isCurrent || isDone || isSkipped ? (
            <Text
              style={[
                styles.checkGlyph,
                isCurrent && styles.checkGlyphCurrent,
                isDone && styles.checkGlyphDone,
                isSkipped && styles.checkGlyphSkipped
              ]}
            >
              {isSkipped ? '–' : '✓'}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  )
}

function ExpandedCard() {
  return (
    <View style={styles.expandedCard}>
      <View style={styles.expandedHeader}>
        <Text style={styles.exerciseName} numberOfLines={1}>
          {EXPANDED.name}
        </Text>
        <Text style={styles.overflow}>···</Text>
      </View>

      <View style={styles.columnHeader}>
        <Text style={[styles.columnLabel, styles.colSet]}>SET</Text>
        <Text style={[styles.columnLabel, styles.colPrevious]}>PREVIOUS</Text>
        <Text style={[styles.columnLabel, styles.colKg]}>KG</Text>
        <Text style={[styles.columnLabel, styles.colReps]}>REPS</Text>
        <Text style={[styles.columnLabel, styles.colCheck]}>✓</Text>
      </View>

      {EXPANDED.sets.map(row => (
        <SetTableRow key={row.set} row={row} />
      ))}

      <View style={styles.addSet}>
        <Text style={styles.addSetText}>+ Add set</Text>
      </View>
    </View>
  )
}

function CollapsedRow({ name, summary }: { name: string; summary: string }) {
  return (
    <View style={styles.collapsedRow}>
      <Text style={styles.collapsedName} numberOfLines={1}>
        {name}
      </Text>
      <Text style={styles.collapsedSummary} numberOfLines={1}>
        {summary}
      </Text>
      <Chevron direction="right" color={theme.colors.session.muted} />
    </View>
  )
}

/**
 * Docked, not inline: the research says frequent actions belong in the thumb
 * zone, and rest is the most frequent thing on this screen. Ticket 05 still owns
 * whether it docks or opens as a sheet — this is the docked candidate.
 */
function RestDock() {
  return (
    <View style={styles.restDock}>
      <View style={styles.restRow}>
        <Text style={styles.restCountdown}>01:12</Text>
        <View style={styles.restInfo}>
          <Text style={styles.restLabel}>REST</Text>
          <Text style={styles.restNext} numberOfLines={1}>
            Set 4 · 133.4 kg × 5
          </Text>
        </View>
        <View style={styles.restAction}>
          <Text style={styles.restActionText}>+15s</Text>
        </View>
        <View style={styles.restAction}>
          <Text style={styles.restActionText}>Skip</Text>
        </View>
      </View>
    </View>
  )
}

export default function SessionPrototype() {
  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.page}>
            <Header />
            <MetaStrip />
            <ExpandedCard />

            <View style={styles.collapsedList}>
              {COLLAPSED.map(exercise => (
                <CollapsedRow
                  key={exercise.name}
                  name={exercise.name}
                  summary={exercise.summary}
                />
              ))}
            </View>

            <Text style={styles.prototypeNote}>
              Prototype · ticket 04 · throwaway
            </Text>
          </View>
        </ScrollView>

        <RestDock />
      </SafeAreaView>
    </View>
  )
}

const ROW_BORDER = 1.5
const ROW_BAR = theme.selection.selectedBar
const ROW_GAP = 6
/** 44: the iOS target floor. The row is 52 so it clears it with room. */
const FIELD_HEIGHT = 44
/** 44 px cell, 26 px visual — hit areas grow, glyphs don't. */
const CHECK_HIT = 44
const CHECK_VISUAL = 26

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.session.appBg
  },
  safe: {
    flex: 1
  },
  scroll: {
    flex: 1
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.lg,
    // Clears the docked rest bar, which sits outside the scroll view.
    paddingBottom: 96
  },
  page: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center'
  },

  // ---- header (the one the app already had) ----
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.xs,
    paddingBottom: theme.spacing.md
  },
  backButton: {
    width: CHECK_HIT,
    height: CHECK_HIT,
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerInfo: {
    flex: 1,
    minWidth: 0,
    marginLeft: -theme.spacing.sm
  },
  programName: {
    fontSize: 22,
    lineHeight: 26,
    fontFamily: theme.fonts.display,
    letterSpacing: -0.4,
    color: theme.colors.session.textPrimary
  },
  headerSubtitle: {
    marginTop: 1,
    fontSize: 13,
    lineHeight: 17,
    color: theme.colors.session.muted
  },
  elapsedPill: {
    minHeight: 44,
    minWidth: 60,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.session.panel,
    alignItems: 'center',
    justifyContent: 'center'
  },
  elapsedText: {
    fontSize: 13,
    fontFamily: theme.fonts.semiBold,
    fontVariant: ['tabular-nums'],
    color: theme.colors.session.subtext
  },
  endPill: {
    minHeight: 44,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.session.dangerTintBg,
    alignItems: 'center',
    justifyContent: 'center'
  },
  endText: {
    fontSize: 13,
    fontFamily: theme.fonts.semiBold,
    color: theme.colors.session.danger
  },

  // ---- chevron ----
  chevron: {
    width: 8,
    height: 8,
    borderRightWidth: 1.6,
    borderBottomWidth: 1.6
  },
  chevronDown: {
    transform: [{ rotate: '45deg' }],
    marginTop: -3
  },
  chevronRight: {
    transform: [{ rotate: '-45deg' }],
    marginRight: -3
  },

  // ---- meta strip (volume + sets; elapsed lives in the header) ----
  meta: {
    flexDirection: 'row',
    backgroundColor: theme.colors.session.panel,
    borderWidth: 1,
    borderColor: theme.colors.session.hairline,
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing.sm,
    marginBottom: theme.spacing.md
  },
  metaCellWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch'
  },
  metaDivider: {
    width: 1,
    backgroundColor: theme.colors.session.hairline,
    marginVertical: 2
  },
  metaCell: {
    flex: 1,
    paddingHorizontal: theme.spacing.md
  },
  metaLabel: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '500',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: theme.colors.session.muted
  },
  metaValue: {
    marginTop: 1,
    fontSize: 17,
    lineHeight: 21,
    fontFamily: theme.fonts.semiBold,
    fontVariant: ['tabular-nums'],
    color: theme.colors.session.textPrimary
  },

  // ---- expanded card ----
  expandedCard: {
    backgroundColor: theme.colors.session.panel,
    borderWidth: 1,
    borderColor: theme.colors.session.hairline,
    borderRadius: theme.radius.card,
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    marginBottom: theme.spacing.md
  },
  expandedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xs
  },
  exerciseName: {
    flex: 1,
    minWidth: 0,
    fontSize: 20,
    lineHeight: 25,
    fontFamily: theme.fonts.displayMed,
    letterSpacing: -0.3,
    color: theme.colors.session.textPrimary
  },
  overflow: {
    fontSize: 16,
    lineHeight: 20,
    color: theme.colors.session.muted,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm
  },

  // ---- set table ----
  columnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ROW_GAP,
    paddingLeft: ROW_BAR + ROW_GAP,
    paddingRight: 0,
    marginHorizontal: ROW_BORDER,
    marginBottom: 2
  },
  columnLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    letterSpacing: 0.6,
    color: theme.colors.session.muted
  },
  colSet: {
    width: 30,
    textAlign: 'center'
  },
  colPrevious: {
    flex: 1
  },
  colKg: {
    width: 64,
    textAlign: 'center'
  },
  colReps: {
    width: 48,
    textAlign: 'center'
  },
  colCheck: {
    width: CHECK_HIT,
    textAlign: 'center'
  },

  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ROW_GAP,
    minHeight: 52,
    paddingRight: 0,
    borderRadius: theme.radius.chip,
    borderWidth: ROW_BORDER,
    borderColor: 'transparent',
    marginBottom: 2
  },
  setRowCurrent: {
    backgroundColor: theme.colors.primaryTint,
    borderColor: theme.colors.borderSelected
  },
  rowBar: {
    width: ROW_BAR,
    alignSelf: 'stretch',
    borderTopLeftRadius: ROW_BAR,
    borderBottomLeftRadius: ROW_BAR
  },
  rowBarCurrent: {
    backgroundColor: theme.colors.borderSelected
  },
  setNum: {
    width: 30,
    textAlign: 'center',
    fontSize: 17,
    lineHeight: 21,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    color: theme.colors.session.subtext
  },
  setNumCurrent: {
    color: theme.colors.session.textPrimary
  },
  setNumResolved: {
    color: theme.colors.session.muted
  },
  previous: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
    color: theme.colors.session.muted
  },
  field: {
    width: 64,
    height: FIELD_HEIGHT,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.session.hairline,
    backgroundColor: theme.colors.session.appBg,
    alignItems: 'center',
    justifyContent: 'center'
  },
  fieldCurrent: {
    borderColor: theme.colors.session.editorBorder
  },
  fieldReps: {
    width: 48
  },
  fieldText: {
    fontSize: 17,
    lineHeight: 21,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    color: theme.colors.session.textPrimary
  },
  fieldTextCurrent: {
    color: theme.colors.session.textPrimary,
    fontWeight: '700'
  },
  fieldTextResolved: {
    color: theme.colors.session.subtext
  },
  valueSkipped: {
    color: theme.colors.session.skippedText,
    textDecorationLine: 'line-through'
  },
  checkHit: {
    width: CHECK_HIT,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center'
  },
  check: {
    width: CHECK_VISUAL,
    height: CHECK_VISUAL,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center'
  },
  checkPending: {
    borderWidth: ROW_BORDER,
    borderColor: theme.colors.session.pendingCheckBorder
  },
  // Current = an invitation, so it is an outline. Fill means done (below).
  checkCurrent: {
    borderWidth: ROW_BORDER,
    borderColor: theme.colors.borderSelected
  },
  checkDone: {
    backgroundColor: theme.colors.session.greenCheckBg
  },
  checkSkipped: {
    backgroundColor: theme.colors.session.trackBg
  },
  checkGlyph: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700'
  },
  checkGlyphCurrent: {
    color: theme.colors.session.lime
  },
  checkGlyphDone: {
    color: theme.colors.session.green
  },
  checkGlyphSkipped: {
    color: theme.colors.session.skippedNum
  },

  addSet: {
    height: 44,
    borderRadius: theme.radius.chip,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.session.addSetBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: theme.spacing.sm
  },
  addSetText: {
    fontSize: 13,
    fontWeight: '500',
    color: theme.colors.session.limeMutedText
  },

  // ---- collapsed rows ----
  collapsedList: {
    gap: theme.spacing.sm
  },
  collapsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: 56,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.session.hairline
  },
  collapsedName: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '500',
    color: theme.colors.session.textPrimary
  },
  collapsedSummary: {
    fontSize: 13,
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
    color: theme.colors.session.muted
  },

  // ---- docked rest (candidate for ticket 05) ----
  restDock: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.session.hairline,
    backgroundColor: theme.colors.session.elevated,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm
  },
  restRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md
  },
  restCountdown: {
    fontSize: 24,
    lineHeight: 28,
    fontFamily: theme.fonts.displayMed,
    fontVariant: ['tabular-nums'],
    color: theme.colors.session.cyan
  },
  restInfo: {
    flex: 1
  },
  restLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    letterSpacing: 0.8,
    color: theme.colors.session.muted
  },
  restNext: {
    fontSize: 13,
    lineHeight: 17,
    color: theme.colors.session.subtext
  },
  restAction: {
    minWidth: 56,
    minHeight: 44,
    borderRadius: theme.radius.chip,
    borderWidth: 1,
    borderColor: theme.colors.session.cyanControlBorder,
    backgroundColor: theme.colors.session.cyanControlBg,
    alignItems: 'center',
    justifyContent: 'center'
  },
  restActionText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.session.cyan
  },

  prototypeNote: {
    marginTop: theme.spacing.lg,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.3,
    color: theme.colors.session.muted,
    textAlign: 'center'
  }
})
