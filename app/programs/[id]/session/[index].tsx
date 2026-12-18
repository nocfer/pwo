import { ConfirmationModal } from '@/components/common/ConfirmationModal'
import { ErrorScreen } from '@/components/common/ErrorScreen'
import { MaxWidthContainer } from '@/components/common/MaxWidthContainer'
import { ExerciseAccordionItem } from '@/components/workout/ExerciseAccordionItem'
import {
  InlineSetEditor,
  type EditorField
} from '@/components/workout/InlineSetEditor'
import { HoldActionBar, type HoldPhase } from '@/components/workout/HoldActionBar'
import { LogActionBar } from '@/components/workout/LogActionBar'
import { RestSheet } from '@/components/workout/RestSheet'
import { WorkoutHeader } from '@/components/workout/WorkoutHeader'
import { WorkoutRecap } from '@/components/workout/WorkoutRecap'
import { useLocalStoreState } from '@/context/RepositoryContext'
import {
  findNextPendingSet,
  WorkoutExecutionProvider
} from '@/context/WorkoutExecutionContext'
import {
  useDataActions,
  useExerciseMedia,
  useExerciseNames,
  useExercises,
  usePrograms,
  usePRsBefore
} from '@/hooks/data'
import {
  useElapsedTimer,
  useEndWorkout,
  useHoldTimer,
  useLiveActivitySync,
  usePrefill,
  useRestTimer,
  useScrollToExercise,
  useWebKeyboardShortcuts,
  useWorkoutExecution,
  useWorkoutPersistence
} from '@/hooks/workout'
import { haptics } from '@/lib/haptics'
import { buildInitialState } from '@/lib/buildInitialState'
import { recordPendingSession } from '@/lib/completeSession'
import { buildWorkoutRecap } from '@/lib/workoutRecap'
import { formatCount, formatHold } from '@/lib/utils/format'
import { showToast } from '@/lib/toast'
import { readPersistedWorkout } from '@/lib/workout-persistence'
import { theme } from '@/theme/theme'
import type { PersonalRecordType, Program } from '@/types'
import type { ExerciseState } from '@/types/workout'
import { isTimedSet } from '@/types/workout'
import { usePreventRemove } from '@react-navigation/native'
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BackHandler,
  ScrollView,
  type ScrollViewInstance,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

type EditorTarget = {
  exerciseIndex: number
  setIndex: number
  field: EditorField
  /** Inline field in the row (weight/reps); false opens the stepper sheet. */
  inline: boolean
}

/** True when `target` still owns the given inline field in the row. */
function isInlineTarget(
  target: EditorTarget | null,
  exerciseIndex: number,
  setIndex: number,
  field: EditorField
): boolean {
  return (
    target?.inline === true &&
    target.exerciseIndex === exerciseIndex &&
    target.setIndex === setIndex &&
    target.field === field
  )
}

function isExercisePending(exercise: ExerciseState): boolean {
  return exercise.sets.every(s => s.status === 'pending')
}

function WorkoutSessionContent() {
  const {
    state,
    expandExercise,
    logSet,
    logDuration,
    confirmSet,
    skipSet,
    editSet,
    startRestTimer,
    completeWorkout,
    addSet,
    moveExercise,
    extendRest,
    unlogSet,
    restoreSet
  } = useWorkoutExecution()
  useWorkoutPersistence()
  useLiveActivitySync()
  const mediaByExerciseId = useExerciseMedia()
  const {
    remainingMs: restRemainingMs,
    isActive: restTimerActive,
    dismiss: dismissRest
  } = useRestTimer()
  const { elapsedMs } = useElapsedTimer({
    startedAt: state.startedAt,
    isCompleted: state.isCompleted,
    completedAt: state.completedAt
  })
  const {
    showEndConfirmation,
    pendingSetsCount,
    requestEnd,
    confirmEnd,
    cancelEnd
  } = useEndWorkout()
  const { data: priorPRs } = usePRsBefore(
    state.workoutId,
    useMemo(() => state.exercises.map(ex => ex.exerciseId), [state.exercises])
  )
  const { completeSession } = useDataActions()
  const navigation = useNavigation()
  const router = useRouter()
  const scrollRef = useRef<ScrollViewInstance>(null)
  const { height: screenHeight } = useWindowDimensions()
  const { handleExerciseLayout, scrollToExercise } = useScrollToExercise(
    scrollRef,
    screenHeight
  )

  const [editor, setEditor] = useState<EditorTarget | null>(null)
  // Mirrors `editor` so a blur fired mid-unmount (the input closing because the
  // set was just logged) can tell whether it still owns the focus.
  const editorRef = useRef<EditorTarget | null>(null)

  const openEditorState = useCallback((target: EditorTarget | null) => {
    editorRef.current = target
    setEditor(target)
  }, [])

  const handleExpandExercise = useCallback(
    (exerciseIndex: number) => {
      openEditorState(null)
      expandExercise(exerciseIndex)
      scrollToExercise(exerciseIndex)
      haptics.navigationTap()
    },
    [openEditorState, expandExercise, scrollToExercise]
  )

  // Focus a set's value. A weight or rep count opens the inline numeric field in
  // the row; a hold (or the trailing check, which carries Skip/Unlog) opens the
  // stepper sheet. Promote the set into an editable status first so typed values
  // actually commit:
  //  - completed → editing (EDIT_SET); closing re-confirms
  //  - skipped   → pending/active (RESTORE_SET); no longer silently discarded
  //  - pending   → active (EXPAND_EXERCISE)
  const openEditor = useCallback(
    (
      exerciseIndex: number,
      setIndex: number,
      field: EditorField,
      inline?: boolean
    ) => {
      const set = state.exercises[exerciseIndex]?.sets[setIndex]
      if (!set) return
      // Timed sets only have a hold duration to edit — ignore the reps/weight
      // hint the row passed and always open the duration stepper.
      const resolvedField: EditorField = isTimedSet(set) ? 'duration' : field
      if (set.status === 'completed') {
        editSet(exerciseIndex, setIndex)
      } else if (set.status === 'skipped') {
        restoreSet(exerciseIndex, setIndex)
      } else if (set.status === 'pending') {
        expandExercise(exerciseIndex, setIndex)
      }
      openEditorState({
        exerciseIndex,
        setIndex,
        field: resolvedField,
        inline: inline ?? resolvedField !== 'duration'
      })
    },
    [state.exercises, editSet, restoreSet, expandExercise, openEditorState]
  )

  // Trailing box on a non-active row: edit (completed/skipped) or navigate.
  const handleSetPress = useCallback(
    (exerciseIndex: number, setIndex: number) => {
      const set = state.exercises[exerciseIndex]?.sets[setIndex]
      if (!set) return
      if (set.status === 'completed' || set.status === 'skipped') {
        // The sheet is where Unlog/Restore live, so this one stays a sheet.
        openEditor(exerciseIndex, setIndex, 'reps', false)
      } else {
        expandExercise(exerciseIndex, setIndex)
        scrollToExercise(exerciseIndex)
        haptics.navigationTap()
      }
    },
    [state.exercises, openEditor, expandExercise, scrollToExercise]
  )

  // Shared tail for both log paths (reps and hold): start the right rest before
  // the next pending set, or finish the workout when there is none.
  const advanceAfterSet = useCallback(
    (exerciseIndex: number, setIndex: number) => {
      const exercise = state.exercises[exerciseIndex]
      const next = findNextPendingSet(state.exercises, exerciseIndex, setIndex)
      if (next) {
        // Within the same exercise, honor the just-finished set's per-set rest;
        // when wrapping to another exercise, fall back to that exercise's rest.
        const durationMs =
          next.exerciseIndex === exerciseIndex
            ? (exercise?.sets[setIndex]?.restDurationMs ??
              exercise?.restDurationMs ??
              60000)
            : (state.exercises[next.exerciseIndex].restDurationMs ?? 60000)
        if (durationMs > 0) startRestTimer(durationMs)
      } else {
        haptics.workoutCompleted()
        completeWorkout()
      }
    },
    [state.exercises, startRestTimer, completeWorkout]
  )

  // One-tap log: commit the set, advance, rest or complete.
  const handleLogSet = useCallback(
    (exerciseIndex: number, setIndex: number) => {
      const set = state.exercises[exerciseIndex]?.sets[setIndex]
      if (!set) return
      // Timed sets are logged via the hold timer (handleHoldComplete), never as
      // a reps×weight set — guard against a stray confirm corrupting stats.
      if (isTimedSet(set)) return

      openEditorState(null)
      logSet(exerciseIndex, setIndex, set.reps, set.weight)
      confirmSet(exerciseIndex, setIndex)
      haptics.setConfirmed()

      const volume = set.weight * set.reps
      showToast({
        type: 'success',
        text1: `Set logged · +${volume} kg`,
        visibilityTime: 1500
      })

      advanceAfterSet(exerciseIndex, setIndex)
    },
    [state.exercises, logSet, confirmSet, advanceAfterSet, openEditorState]
  )

  const handleAddSet = useCallback(
    (exerciseIndex: number) => {
      addSet(exerciseIndex)
      haptics.buttonTap()
    },
    [addSet]
  )

  const handleMove = useCallback(
    (from: number, to: number) => {
      moveExercise(from, to)
      haptics.navigationTap()
    },
    [moveExercise]
  )

  // ---- Editor adjust / done / secondary (reps and holds) ----
  const handleEditorChange = useCallback(
    (nextValue: number) => {
      if (!editor) return
      if (editor.field === 'duration') {
        logDuration(editor.exerciseIndex, editor.setIndex, nextValue)
        return
      }
      const set = state.exercises[editor.exerciseIndex]?.sets[editor.setIndex]
      if (!set) return
      logSet(editor.exerciseIndex, editor.setIndex, nextValue, set.weight)
    },
    [editor, state.exercises, logSet, logDuration]
  )

  const handleEditorDone = useCallback(() => {
    if (!editor) return
    const set = state.exercises[editor.exerciseIndex]?.sets[editor.setIndex]
    if (set?.status === 'editing') {
      confirmSet(editor.exerciseIndex, editor.setIndex)
    }
    haptics.buttonTap()
    openEditorState(null)
  }, [editor, state.exercises, confirmSet, openEditorState])

  const handleEditorSecondary = useCallback(() => {
    if (!editor) return
    const { exerciseIndex, setIndex } = editor
    const set = state.exercises[exerciseIndex]?.sets[setIndex]
    if (!set) return
    if (set.status === 'editing') {
      unlogSet(exerciseIndex, setIndex)
      haptics.buttonTap()
    } else if (set.status === 'skipped') {
      restoreSet(exerciseIndex, setIndex)
      haptics.buttonTap()
    } else {
      skipSet(exerciseIndex, setIndex)
      haptics.skipAction()
    }
    openEditorState(null)
  }, [editor, state.exercises, unlogSet, restoreSet, skipSet, openEditorState])

  // ---- Inline weight / reps fields (no modal) ----
  const handleFieldChange = useCallback(
    (
      exerciseIndex: number,
      setIndex: number,
      field: 'weight' | 'reps',
      nextValue: number
    ) => {
      if (!isInlineTarget(editorRef.current, exerciseIndex, setIndex, field)) {
        return
      }
      const set = state.exercises[exerciseIndex]?.sets[setIndex]
      if (!set) return
      logSet(
        exerciseIndex,
        setIndex,
        field === 'reps' ? nextValue : set.reps,
        field === 'weight' ? nextValue : set.weight
      )
    },
    [state.exercises, logSet]
  )

  // Closing a field commits an edited set (same as the old Done) so it never
  // lingers in 'editing' with uncommitted values. A blur that arrives after the
  // editor already moved on (e.g. the set was logged) is ignored.
  const handleFieldDone = useCallback(
    (exerciseIndex: number, setIndex: number, field: 'weight' | 'reps') => {
      if (!isInlineTarget(editorRef.current, exerciseIndex, setIndex, field)) {
        return
      }
      if (state.exercises[exerciseIndex]?.sets[setIndex]?.status === 'editing') {
        confirmSet(exerciseIndex, setIndex)
      }
      haptics.buttonTap()
      openEditorState(null)
    },
    [state.exercises, confirmSet, openEditorState]
  )

  const handleExtendRest = useCallback(() => {
    extendRest()
    haptics.buttonTap()
  }, [extendRest])

  const handleBackPress = useCallback(() => {
    if (state.isCompleted) return false
    requestEnd()
    return true
  }, [requestEnd, state.isCompleted])

  useEffect(() => {
    const handler = BackHandler.addEventListener(
      'hardwareBackPress',
      handleBackPress
    )
    return () => handler.remove()
  }, [handleBackPress])

  // native-stack doesn't reliably support the raw beforeRemove + preventDefault
  // pattern (the screen is removed natively but stays in JS state, logging an
  // error). usePreventRemove is the v7-supported equivalent: block leaving an
  // in-progress workout and open the end-confirmation instead.
  usePreventRemove(!state.isCompleted, () => {
    requestEnd()
  })

  // Locate the single active/editing set (drives the footer Log bar).
  const activeLoc = useMemo(() => {
    const exerciseIndex = state.exercises.findIndex(exercise =>
      exercise.sets.some(
        set => set.status === 'active' || set.status === 'editing'
      )
    )
    if (exerciseIndex === -1) return null
    const setIndex = state.exercises[exerciseIndex].sets.findIndex(
      set => set.status === 'active' || set.status === 'editing'
    )
    return { exerciseIndex, setIndex }
  }, [state.exercises])

  // ---- Timed (hold) active set ----
  const activeSet = activeLoc
    ? state.exercises[activeLoc.exerciseIndex].sets[activeLoc.setIndex]
    : null
  const activeIsTimed = activeSet ? isTimedSet(activeSet) : false
  const holdTargetSeconds = activeSet?.durationSeconds ?? 0

  // Commit a finished hold: record the seconds held, advance, then rest/complete
  // — the timed mirror of handleLogSet's tail. reason distinguishes reaching the
  // target (celebrate) from Done early (a normal log).
  const handleHoldComplete = useCallback(
    (heldSeconds: number, reason: 'target' | 'manual') => {
      if (!activeLoc) return
      const { exerciseIndex, setIndex } = activeLoc
      const set = state.exercises[exerciseIndex]?.sets[setIndex]
      if (!set) return

      // Floor to 1s so a play→Done within the first second logs a real hold, not
      // a completed 0:00 set. confirmSet commits this as confirmedDurationSeconds
      // and leaves durationSeconds as the target (so Add-set inherits it).
      const held = Math.max(1, heldSeconds)
      confirmSet(exerciseIndex, setIndex, held)
      if (reason === 'target') {
        // Reached the target — celebrate (notifySuccess) + the timer-done cue.
        haptics.setComplete()
        haptics.restTimerFinished()
      } else {
        haptics.setConfirmed()
      }
      showToast({
        type: 'success',
        text1: `Set ${setIndex + 1} held · ${formatHold(held)}`,
        visibilityTime: 1500
      })

      advanceAfterSet(exerciseIndex, setIndex)
    },
    [activeLoc, state.exercises, confirmSet, advanceAfterSet]
  )

  const holdTimer = useHoldTimer({
    targetSeconds: holdTargetSeconds,
    onComplete: handleHoldComplete
  })
  const holdPhase: HoldPhase = holdTimer.isRunning
    ? 'holding'
    : holdTimer.isPaused
      ? 'paused'
      : 'ready'

  const handleStartHold = useCallback(() => {
    holdTimer.start()
    haptics.buttonTap()
  }, [holdTimer])
  const handlePauseHold = useCallback(() => {
    holdTimer.pause()
    haptics.pauseTimer()
  }, [holdTimer])
  const handleResumeHold = useCallback(() => {
    holdTimer.resume()
    haptics.resumeTimer()
  }, [holdTimer])
  const handleDoneEarly = useCallback(() => {
    holdTimer.done()
  }, [holdTimer])

  // Web keyboard: Enter logs the active set (or commits the editor), Esc closes
  // the editor. Re-uses the generic shortcut primitive (no-op off web).
  useWebKeyboardShortcuts({
    onEnter: () => {
      if (editor) {
        handleEditorDone()
        return true
      }
      if (activeLoc) {
        if (activeIsTimed) {
          // Timed set: Enter starts a ready hold, resumes a paused one, or
          // finishes a running one (Done early) — never logs a paused hold.
          if (holdPhase === 'ready') handleStartHold()
          else if (holdPhase === 'paused') handleResumeHold()
          else handleDoneEarly()
          return true
        }
        handleLogSet(activeLoc.exerciseIndex, activeLoc.setIndex)
        return true
      }
      return false
    },
    onTab: () => false,
    onEscape: () => {
      if (editor) {
        // Commit on close (same as tapping the scrim) so an edited set never
        // lingers in 'editing' with uncommitted values.
        handleEditorDone()
        return true
      }
      return false
    },
    enabled: !state.isCompleted
  })

  const overall = useMemo(() => {
    let total = 0
    let completed = 0
    for (const ex of state.exercises) {
      total += ex.sets.length
      completed += ex.sets.filter(s => s.status === 'completed').length
    }
    return total > 0 ? completed / total : 0
  }, [state.exercises])

  const reorderable = useCallback(
    (idx: number) =>
      idx >= 0 &&
      idx < state.exercises.length &&
      idx !== state.expandedExerciseIndex &&
      isExercisePending(state.exercises[idx]),
    [state.exercises, state.expandedExerciseIndex]
  )

  // Best weight and hold per exercise from every other Log → PR detection.
  const [bestWeightById, bestDurationById] = useMemo(() => {
    const pick = (type: PersonalRecordType) =>
      new Map(
        (priorPRs ?? [])
          .filter(pr => pr.type === type)
          .map(pr => [pr.exerciseId, pr.value])
      )
    return [pick('max_weight'), pick('max_duration')]
  }, [priorPRs])

  // Only compute the recap once completed — it is the only time it is rendered,
  // and gating avoids the per-second recompute while the workout is live. PR
  // flags still self-heal: the bests update when usePRsBefore resolves, which
  // re-runs this memo even on the (still-mounted) recap screen.
  const recap = useMemo(
    () =>
      state.isCompleted
        ? buildWorkoutRecap(
            state.exercises,
            elapsedMs,
            bestWeightById,
            bestDurationById
          )
        : null,
    [
      state.isCompleted,
      state.exercises,
      elapsedMs,
      bestWeightById,
      bestDurationById
    ]
  )

  // Write the finished Session's Log once. Both natural completion and End
  // workout land here; on failure the Session stays in MMKV and is recorded
  // on the next launch, or before the next Session starts.
  const recordedRef = useRef(false)
  useEffect(() => {
    if (!state.isCompleted || recordedRef.current) return
    recordedRef.current = true
    completeSession(state).catch(error => {
      console.error('Failed to record completed workout:', error)
      showToast({
        type: 'error',
        text1: 'Could not save workout',
        text2: "It'll be saved next time you open the app"
      })
    })
  }, [state, completeSession])

  const handleDone = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack()
    else router.replace('/(tabs)')
  }, [navigation, router])

  const handleShare = useCallback(() => {
    if (!recap) return
    Share.share({
      message: `Finished ${state.sessionName} — ${formatCount(recap.setsCount, 'set')} · ${recap.volume.toLocaleString('en-US')} kg · ${recap.timeStr}`
    }).catch(() => {})
  }, [state.sessionName, recap])

  if (state.isCompleted && recap) {
    return (
      <WorkoutRecap
        programName={state.sessionName}
        recap={recap}
        onShare={handleShare}
        onDone={handleDone}
      />
    )
  }

  // Only a row-level (inline) value highlights; the sheet has no cells.
  const focusForExercise = (exerciseIndex: number) => {
    if (!editor?.inline || editor.exerciseIndex !== exerciseIndex) return null
    if (editor.field === 'duration') return null
    return { setIndex: editor.setIndex, field: editor.field }
  }

  const editorSet = editor
    ? state.exercises[editor.exerciseIndex]?.sets[editor.setIndex]
    : null
  const editorBaseSet = editor
    ? state.exercises[editor.exerciseIndex]?.sets[0]
    : null

  return (
    <View style={styles.sessionRoot}>
      <View style={styles.scrollWrapper}>
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <MaxWidthContainer>
            <WorkoutHeader
              programName={state.sessionName}
              subtitle={`Session ${state.sessionIndex} · Exercise ${state.expandedExerciseIndex + 1} of ${state.exercises.length}`}
              elapsedMs={elapsedMs}
              onEnd={requestEnd}
            />

            <View
              style={styles.overallTrack}
              accessibilityRole="progressbar"
              accessibilityLabel="Overall workout progress"
              accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.round(overall * 100)
              }}
            >
              <View
                style={[styles.overallFill, { width: `${overall * 100}%` }]}
              />
            </View>

            <View style={styles.list}>
              {state.exercises.map((ex, idx) => (
                <View key={ex.exerciseId} onLayout={handleExerciseLayout(idx)}>
                  <ExerciseAccordionItem
                    exercise={ex}
                    exerciseIndex={idx}
                    isExpanded={idx === state.expandedExerciseIndex}
                    onToggle={() => handleExpandExercise(idx)}
                    onSetRepsPress={sIdx => openEditor(idx, sIdx, 'reps')}
                    onSetWeightPress={sIdx => openEditor(idx, sIdx, 'weight')}
                    onSetWeightChange={(sIdx, value) =>
                      handleFieldChange(idx, sIdx, 'weight', value)
                    }
                    onSetWeightDone={sIdx => handleFieldDone(idx, sIdx, 'weight')}
                    onSetRepsChange={(sIdx, value) =>
                      handleFieldChange(idx, sIdx, 'reps', value)
                    }
                    onSetRepsDone={sIdx => handleFieldDone(idx, sIdx, 'reps')}
                    onSetConfirm={sIdx => handleLogSet(idx, sIdx)}
                    onSetPress={sIdx => handleSetPress(idx, sIdx)}
                    onAddSet={() => handleAddSet(idx)}
                    onMoveUp={() => handleMove(idx, idx - 1)}
                    onMoveDown={() => handleMove(idx, idx + 1)}
                    canMoveUp={reorderable(idx - 1)}
                    canMoveDown={reorderable(idx + 1)}
                    focusedField={focusForExercise(idx)}
                    hold={
                      activeIsTimed && idx === activeLoc?.exerciseIndex
                        ? { phase: holdPhase, elapsedMs: holdTimer.elapsedMs }
                        : null
                    }
                    onAdjustTarget={
                      activeIsTimed && idx === activeLoc?.exerciseIndex
                        ? () =>
                            openEditor(
                              idx,
                              activeLoc.setIndex,
                              'duration'
                            )
                        : undefined
                    }
                    media={mediaByExerciseId.get(ex.exerciseId)}
                  />
                </View>
              ))}
            </View>
          </MaxWidthContainer>
        </ScrollView>
      </View>

      {restTimerActive && activeLoc ? (
        <RestSheet
          remainingMs={restRemainingMs}
          durationMs={state.restTimer.durationMs}
          nextSetNumber={activeLoc.setIndex + 1}
          nextExerciseName={
            state.exercises[activeLoc.exerciseIndex].exerciseName
          }
          nextWeight={
            state.exercises[activeLoc.exerciseIndex].sets[activeLoc.setIndex]
              .weight
          }
          nextReps={
            state.exercises[activeLoc.exerciseIndex].sets[activeLoc.setIndex]
              .reps
          }
          nextDurationSeconds={
            state.exercises[activeLoc.exerciseIndex].sets[activeLoc.setIndex]
              .durationSeconds ?? null
          }
          onExtend={handleExtendRest}
          onSkip={dismissRest}
        />
      ) : activeLoc && activeIsTimed ? (
        <HoldActionBar
          phase={holdPhase}
          setNumber={activeLoc.setIndex + 1}
          exerciseName={state.exercises[activeLoc.exerciseIndex].exerciseName}
          targetSeconds={holdTargetSeconds}
          onStart={handleStartHold}
          onPause={handlePauseHold}
          onResume={handleResumeHold}
          onDoneEarly={handleDoneEarly}
        />
      ) : activeLoc ? (
        <LogActionBar
          setNumber={activeLoc.setIndex + 1}
          exerciseName={state.exercises[activeLoc.exerciseIndex].exerciseName}
          weight={
            state.exercises[activeLoc.exerciseIndex].sets[activeLoc.setIndex]
              .weight
          }
          reps={
            state.exercises[activeLoc.exerciseIndex].sets[activeLoc.setIndex]
              .reps
          }
          onLog={() => handleLogSet(activeLoc.exerciseIndex, activeLoc.setIndex)}
        />
      ) : null}

      {/* Weight and reps edit inline (SetRow inputs); the sheet is for holds
          and for the trailing check's Skip/Unlog actions. */}
      {editor && editorSet && !editor.inline ? (
        <InlineSetEditor
          visible
          field={editor.field}
          setNumber={editor.setIndex + 1}
          status={editorSet.status}
          value={
            editor.field === 'duration'
              ? editorSet.durationSeconds ?? 0
              : editorSet.reps
          }
          prefillBase={
            editor.field === 'duration'
              ? editorBaseSet?.durationSeconds ?? editorSet.durationSeconds ?? 0
              : editorBaseSet?.reps ?? 0
          }
          onChange={handleEditorChange}
          onDone={handleEditorDone}
          onSecondary={handleEditorSecondary}
        />
      ) : null}

      <ConfirmationModal
        visible={showEndConfirmation}
        title="End workout?"
        message={`${pendingSetsCount} sets remaining will be marked as skipped.`}
        confirmLabel="End Workout"
        cancelLabel="Keep Going"
        onConfirm={confirmEnd}
        onCancel={cancelEnd}
      />
    </View>
  )
}

export default function ProgramSession() {
  const params = useLocalSearchParams()
  const id = params.id as string
  const index = Number(params.index)

  const persisted = useMemo(() => readPersistedWorkout(), [])
  const persistedState =
    persisted &&
    !persisted.isCompleted &&
    persisted.programSlug === id &&
    persisted.sessionIndex === index
      ? persisted
      : null

  // A finished Session whose Log never landed is still in MMKV. Record it
  // before this one can replace it there; if that fails, don't start.
  const localStore = useLocalStoreState()
  const logs = localStore.repositories?.logs
  const [pending, setPending] = useState<'recording' | 'recorded' | Error>(
    persisted?.isCompleted ? 'recording' : 'recorded'
  )
  useEffect(() => {
    if (pending !== 'recording' || !logs) return
    recordPendingSession(logs).then(
      () => setPending('recorded'),
      (error: Error) => {
        console.error('[Logs] failed to record a finished Session', error)
        setPending(error)
      }
    )
  }, [logs, pending])

  const { data: programs, loading: programsLoading } = usePrograms()
  const { loading: exercisesLoading } = useExercises()

  const program = useMemo(
    () => programs?.find((p: Program) => p.id === id) ?? null,
    [programs, id]
  )

  const exerciseIds = useMemo(
    () =>
      program?.blocks
        .filter(b => b.type === 'exercise')
        .map(b => b.exerciseId) ?? [],
    [program]
  )

  const exerciseNameById = useExerciseNames()

  const { prefillMap, isLoading: prefillLoading } = usePrefill(exerciseIds)

  const freshState = useMemo(() => {
    if (persistedState) return null
    if (!program || prefillLoading) return null
    return buildInitialState(program, index, exerciseNameById, prefillMap)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- exerciseNameById excluded: initial state should only be built once when program/index/prefill change
  }, [program, index, prefillLoading, prefillMap, persistedState])

  const initialState = persistedState ?? freshState

  if (
    pending instanceof Error ||
    (pending === 'recording' && localStore.error)
  ) {
    return (
      <ErrorScreen
        title="Couldn't save your last workout"
        message="It's still on this device. Go back and try again."
      />
    )
  }

  if (localStore.error && !persistedState) {
    return (
      <ErrorScreen
        title="Couldn't start this session"
        message="Your library couldn't be read on this device."
      />
    )
  }

  if (
    pending === 'recording' ||
    (!persistedState && (programsLoading || exercisesLoading || prefillLoading))
  ) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading…</Text>
      </View>
    )
  }

  if (!initialState) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Session unavailable.</Text>
      </View>
    )
  }

  return (
    <WorkoutExecutionProvider initialState={initialState}>
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <WorkoutSessionContent />
      </SafeAreaView>
    </WorkoutExecutionProvider>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.session.appBg
  },
  sessionRoot: {
    flex: 1
  },
  scrollWrapper: {
    flex: 1
  },
  scroll: {
    flex: 1
  },
  content: {
    paddingTop: theme.spacing.sm
  },
  overallTrack: {
    height: 4,
    marginHorizontal: 22,
    backgroundColor: theme.colors.session.trackBg,
    borderRadius: 2,
    overflow: 'hidden'
  },
  overallFill: {
    height: '100%',
    backgroundColor: theme.colors.session.lime,
    borderRadius: 2
  },
  list: {
    paddingTop: 14,
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 10
  },
  loadingText: {
    ...theme.typography.body,
    color: theme.colors.subtext,
    textAlign: 'center',
    marginTop: theme.spacing.xxl
  },
  errorText: {
    ...theme.typography.body,
    color: theme.colors.danger,
    textAlign: 'center',
    marginTop: theme.spacing.xxl
  }
})
