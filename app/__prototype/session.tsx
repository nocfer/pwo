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
 * - minimal top row, stats strip underneath (label above value, not a hero).
 * - one expanded exercise: dense SET · PREVIOUS · KG · REPS · ✓ table.
 * - per-row ✓ is the only logging action — there is no bottom Log bar.
 * - collapsed rows: name + "0/4 · 129.6 kg" + chevron, no reorder chevrons.
 * - current set = lime 1.5 px border + 4 px lime left bar + lime tint.
 * - no NOW / UP NEXT / DONE badges.
 *
 * Space Grotesk survives in exactly one place: the three stats-strip values
 * (17 px, tabular). It is the only glance-only metric row on the screen; set
 * numerals, KG/REPS values and PREVIOUS are system type, because they are read
 * and edited in place, not glanced at.
 */

type SetState = 'done' | 'skipped' | 'current' | 'pending'

type MockSet = {
  set: number
  previous: string
  kg: string
  reps: string
  state: SetState
}

const STATS = [
  { label: 'Elapsed', value: '09:41' },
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

function StatStrip() {
  return (
    <View style={styles.stats}>
      {STATS.map((stat, index) => (
        <View key={stat.label} style={styles.statCellWrap}>
          {index > 0 ? <View style={styles.statDivider} /> : null}
          <View style={styles.statCell}>
            <Text style={styles.statLabel}>{stat.label}</Text>
            <Text style={styles.statValue}>{stat.value}</Text>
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

function RestPlaceholder() {
  return (
    <View style={styles.restPlaceholder}>
      <Text style={styles.restLabel}>REST</Text>
      <Text style={styles.restText}>
        The rest surface lives here — ticket 05 decides whether it docks or
        opens as a sheet.
      </Text>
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
            <View style={styles.topRow}>
              <View style={styles.backButton}>
                <Chevron
                  direction="down"
                  color={theme.colors.session.subtext}
                />
              </View>
              <Text style={styles.topTitle} numberOfLines={1}>
                Upper A
              </Text>
              <View style={styles.finishButton}>
                <Text style={styles.finishText}>Finish</Text>
              </View>
            </View>

            <StatStrip />

            <ExpandedCard />

            <RestPlaceholder />

            <View style={styles.collapsedList}>
              {COLLAPSED.map(exercise => (
                <CollapsedRow
                  key={exercise.name}
                  name={exercise.name}
                  summary={exercise.summary}
                />
              ))}
            </View>

            <View style={styles.addExercise}>
              <Text style={styles.addExerciseText}>+ Add exercise</Text>
            </View>

            <Text style={styles.prototypeNote}>
              Prototype · ticket 04 · throwaway
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  )
}

const ROW_BORDER = 1.5
const ROW_BAR = theme.selection.selectedBar
const ROW_GAP = 6
const FIELD_HEIGHT = 34
const CHECK_SIZE = 30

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
    paddingBottom: theme.spacing.xxl
  },
  page: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center'
  },

  // ---- top row ----
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md
  },
  backButton: {
    width: 34,
    height: 34,
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.colors.session.hairline,
    backgroundColor: theme.colors.session.panel,
    alignItems: 'center',
    justifyContent: 'center'
  },
  topTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: theme.colors.session.textPrimary
  },
  finishButton: {
    height: 34,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.chip,
    borderWidth: 1,
    borderColor: theme.colors.session.hairline,
    alignItems: 'center',
    justifyContent: 'center'
  },
  finishText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.session.subtext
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

  // ---- stats strip ----
  stats: {
    flexDirection: 'row',
    backgroundColor: theme.colors.session.panel,
    borderWidth: 1,
    borderColor: theme.colors.session.hairline,
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing.md,
    marginBottom: theme.spacing.md
  },
  statCellWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch'
  },
  statDivider: {
    width: 1,
    backgroundColor: theme.colors.session.hairline,
    marginVertical: 1
  },
  statCell: {
    flex: 1,
    paddingHorizontal: theme.spacing.md
  },
  statLabel: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '500',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: theme.colors.session.muted
  },
  // The one Space Grotesk survivor: glance-only, tabular metrics.
  statValue: {
    marginTop: 1,
    fontSize: 17,
    lineHeight: 21,
    fontFamily: theme.fonts.displayMed,
    color: theme.colors.session.textPrimary,
    fontVariant: ['tabular-nums']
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
    marginBottom: theme.spacing.sm
  },
  exerciseName: {
    flex: 1,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: theme.colors.session.textPrimary
  },
  overflow: {
    fontSize: 16,
    lineHeight: 18,
    color: theme.colors.session.muted,
    paddingHorizontal: theme.spacing.xs
  },

  // ---- set table ----
  columnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ROW_GAP,
    paddingLeft: ROW_BAR + ROW_GAP,
    paddingRight: theme.spacing.xs,
    marginHorizontal: ROW_BORDER,
    marginBottom: 2
  },
  columnLabel: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '500',
    letterSpacing: 0.5,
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
    width: 62,
    textAlign: 'center'
  },
  colReps: {
    width: 46,
    textAlign: 'center'
  },
  colCheck: {
    width: CHECK_SIZE,
    textAlign: 'center'
  },

  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ROW_GAP,
    minHeight: 50,
    paddingRight: theme.spacing.xs,
    borderRadius: theme.radius.chip,
    borderWidth: ROW_BORDER,
    borderColor: 'transparent',
    marginBottom: theme.spacing.xs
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
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '400',
    fontVariant: ['tabular-nums'],
    color: theme.colors.session.muted
  },
  field: {
    width: 62,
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
    width: 46
  },
  fieldText: {
    fontSize: 15,
    lineHeight: 18,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    color: theme.colors.session.textPrimary
  },
  fieldTextCurrent: {
    color: theme.colors.session.textPrimary,
    fontWeight: '600'
  },
  fieldTextResolved: {
    color: theme.colors.session.subtext
  },
  valueSkipped: {
    color: theme.colors.session.skippedText,
    textDecorationLine: 'line-through'
  },
  check: {
    width: CHECK_SIZE,
    height: CHECK_SIZE,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center'
  },
  checkPending: {
    borderWidth: ROW_BORDER,
    borderColor: theme.colors.session.pendingCheckBorder
  },
  checkCurrent: {
    backgroundColor: theme.colors.session.lime
  },
  checkDone: {
    backgroundColor: theme.colors.session.greenCheckBg
  },
  checkSkipped: {
    backgroundColor: theme.colors.session.trackBg
  },
  checkGlyph: {
    fontSize: 15,
    lineHeight: 18,
    fontWeight: '600'
  },
  checkGlyphCurrent: {
    color: theme.colors.session.onLime
  },
  checkGlyphDone: {
    color: theme.colors.session.green
  },
  checkGlyphSkipped: {
    color: theme.colors.session.skippedNum
  },

  addSet: {
    height: 36,
    borderRadius: theme.radius.chip,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.session.addSetBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: theme.spacing.xs
  },
  addSetText: {
    fontSize: 13,
    fontWeight: '500',
    color: theme.colors.session.limeMutedText
  },

  // ---- rest placeholder (ticket 05) ----
  restPlaceholder: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.session.hairline,
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.md
  },
  restLabel: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: theme.colors.session.muted,
    marginBottom: 2
  },
  restText: {
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.session.subtext
  },

  // ---- collapsed rows ----
  collapsedList: {
    gap: theme.spacing.sm
  },
  collapsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: 46,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.session.hairline
  },
  collapsedName: {
    flex: 1,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '500',
    color: theme.colors.session.textPrimary
  },
  collapsedSummary: {
    fontSize: 13,
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
    color: theme.colors.session.muted
  },

  addExercise: {
    height: 44,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.session.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: theme.spacing.lg
  },
  addExerciseText: {
    fontSize: 13,
    fontWeight: '500',
    color: theme.colors.session.subtext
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
