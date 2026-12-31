package dev.nocfer.pwo.ui

import android.Manifest
import android.content.Intent
import android.content.res.Resources
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.*
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.nocfer.pwo.R
import dev.nocfer.pwo.data.Data
import dev.nocfer.pwo.domain.*
import dev.nocfer.pwo.workout.RestAlerts
import dev.nocfer.pwo.workout.nextUp

@Composable
fun WorkoutScreen(nav: Nav) {
    val app = rememberApp()
    val data = rememberData()
    val state = rememberWorkout()
    val finished by app.workout.finished.collectAsStateWithLifecycle()
    // Nothing going and nothing to recap: it was discarded, or this screen was restored too late.
    LaunchedEffect(state == null && finished == null) {
        app.workout.load().join()
        if (app.workout.state.value == null && app.workout.finished.value == null) nav.close(Workout)
    }
    // The last Workout, with the history it was compared to, and its recap stay drawn while the screen leaves.
    var shown by remember { mutableStateOf(state to data) }
    if (state != null) shown = state to data
    var recap by remember { mutableStateOf(finished) }
    if (finished != null) recap = finished else if (state != null) recap = null
    AnimatedContent(recap, transitionSpec = { fadeIn() + scaleIn(initialScale = 0.94f) togetherWith fadeOut() }, label = "recap") { done ->
        if (done != null) Recap(done, data, nav) { nav.close(Workout); app.workout.closeRecap() }
        else shown.first?.let { InWorkout(it, shown.second, nav) } ?: Box(Modifier.fillMaxSize())
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun InWorkout(state: WorkoutState, data: Data?, nav: Nav) {
    val app = rememberApp()
    val catalogue = rememberCatalogue()
    val haptics = rememberHaptics()
    val dispatch: (Action) -> Unit = { app.workout.dispatch(it) }
    var ending by rememberSaveable { mutableStateOf(false) }
    var discarding by rememberSaveable { mutableStateOf(false) }
    // The last Set never ends the Workout by itself: it asks, and asks again on the way back in.
    LifecycleResumeEffect(state.isAllDone) { if (state.isAllDone) ending = true; onPauseOrDispose {} }
    val list = rememberLazyListState()
    LaunchedEffect(state.exerciseIndex) { list.animateScrollToItem(if (state.exerciseIndex == 0) 0 else state.exerciseIndex + 1) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(state.programName, style = MaterialTheme.typography.titleMedium, maxLines = 2, overflow = TextOverflow.Ellipsis) },
                navigationIcon = { IconButton(nav::back) { Icon(Icons.Rounded.KeyboardArrowDown, stringResource(R.string.workout_leave_running)) } },
                actions = {
                    val elapsed = stringResource(R.string.workout_elapsed)
                    Text(formatClock(rememberNow(1000, state.startedAt) - state.startedAt), Modifier.padding(horizontal = 12.dp).semantics { contentDescription = elapsed }, color = Pwo.Subtext, style = Numerals)
                    FilledTonalButton({ ending = true }, ButtonDefaults.shapes(), Modifier.padding(end = 12.dp), colors = ButtonDefaults.filledTonalButtonColors(Pwo.RoseTint, Pwo.Rose)) { Text(stringResource(R.string.workout_end)) }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Pwo.Ink, scrolledContainerColor = Pwo.Ink)
            )
        },
        bottomBar = {
            AnimatedVisibility(state.rest != null, enter = slideInVertically(MaterialTheme.motionScheme.defaultSpatialSpec()) { it } + expandVertically(), exit = slideOutVertically { it } + shrinkVertically()) {
                // Keeps the last Rest drawn while the bar slides away.
                var rest by remember { mutableStateOf(state.rest) }
                if (state.rest != null) rest = state.rest
                rest?.let { RestBar(it, state, onPause = {
                    haptics.tick()
                    val now = System.currentTimeMillis()
                    dispatch(if (it.isPaused) Action.ResumeRest(now) else Action.PauseRest(now))
                }, onExtend = { haptics.tick(); dispatch(Action.ExtendRest(System.currentTimeMillis())) }, onSkip = { haptics.tick(); dispatch(Action.EndRest) }) }
            }
        }
    ) { padding ->
        LazyColumn(
            Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding).imePadding(),
            state = list,
            contentPadding = PaddingValues(12.dp, 0.dp, 12.dp, 24.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            item { Column { Progress(state); AlertWarning(state) } }
            // The same Exercise can appear twice in a Program, so its place among its own kind is part of the key.
            itemsIndexed(state.exercises, key = { i, e -> e.exerciseId + state.exercises.take(i).count { it.exerciseId == e.exerciseId } }) { i, exercise ->
                val entry = data?.exerciseById?.get(exercise.exerciseId)?.let { catalogue?.of(it) }
                fun canMove(to: Int) = i != state.exerciseIndex && exercise.isUntouched && to != state.exerciseIndex && state.exercises.getOrNull(to)?.isUntouched == true
                ExerciseCard(i, exercise, state.takeIf { i == it.exerciseIndex }, canMove(i - 1), canMove(i + 1), data, dispatch, entry?.let { { nav.open(CatalogueDetail(it.exerciseId)) } }, Modifier.animateItem())
            }
            if (state.isAllDone) item(key = "finish") { BigButton(stringResource(R.string.workout_finish), { ending = true }, Modifier.fillMaxWidth().animateItem()) }
        }
    }

    if (ending) AlertDialog(
        onDismissRequest = { ending = false },
        title = { Text(stringResource(R.string.workout_end_question)) },
        text = {
            Text(when {
                state.doneSets == 0 -> stringResource(R.string.workout_end_nothing)
                state.openSets > 0 -> pluralStringResource(R.plurals.workout_end_sets_left, state.openSets, state.openSets)
                else -> stringResource(R.string.workout_end_all_done)
            })
        },
        confirmButton = {
            if (state.doneSets > 0) TextButton({ ending = false; dispatch(Action.Finish(System.currentTimeMillis())) }) { Text(stringResource(R.string.workout_end)) }
        },
        dismissButton = {
            TextButton({ ending = false; if (state.doneSets > 0) discarding = true else app.workout.discard() }) { Text(stringResource(R.string.discard), color = Pwo.Rose) }
            TextButton({ ending = false }) { Text(stringResource(R.string.workout_keep_going)) }
        }
    )
    if (discarding) Confirm(
        stringResource(R.string.workout_discard_question), pluralStringResource(R.plurals.workout_discard_sets, state.doneSets, state.doneSets), stringResource(R.string.discard),
        onConfirm = { app.workout.discard() }, onDismiss = { discarding = false }
    )
}

// The waves here stand still: a moving one draws the screen 120 times a second for as long as it's shown.
@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
private fun Progress(state: WorkoutState) = Column(Modifier.padding(start = 4.dp, end = 4.dp, bottom = 12.dp), Arrangement.spacedBy(10.dp)) {
    val done by animateFloatAsState(1f - state.openSets / maxOf(1, state.totalSets).toFloat(), MaterialTheme.motionScheme.slowSpatialSpec(), label = "progress")
    LinearWavyProgressIndicator({ done.coerceIn(0f, 1f) }, Modifier.fillMaxWidth(), trackColor = Pwo.Raised, waveSpeed = 0.dp)
    Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) {
        Text(pluralStringResource(R.plurals.workout_done_of, state.doneSets, state.doneSets, state.totalSets), color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall)
        if (state.volume > 0) Text(stringResource(R.string.workout_lifted, "%,.0f".format(state.volume)), color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall)
    }
}

/** Asks once for notifications, then says plainly when a Rest would end in silence. */
@Composable
private fun AlertWarning(state: WorkoutState) {
    val app = rememberApp()
    val context = LocalContext.current
    var ok by remember { mutableStateOf(RestAlerts.canAlert(context)) }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
        ok = RestAlerts.canAlert(context)
        app.alerts.refresh(app.workout.state.value)
    }
    LaunchedEffect(state.id) { if (!RestAlerts.canNotify(context)) ask.launch(Manifest.permission.POST_NOTIFICATIONS) }
    LifecycleResumeEffect(Unit) {
        val before = ok
        ok = RestAlerts.canAlert(context)
        if (ok && !before) app.alerts.refresh(app.workout.state.value)
        onPauseOrDispose {}
    }
    AnimatedVisibility(!ok) {
        Panel(Modifier.padding(bottom = 12.dp), color = Pwo.RoseTint, padding = 12.dp) {
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                Icon(Icons.Rounded.NotificationsOff, null, tint = Pwo.Rose)
                Text(stringResource(R.string.workout_alerts_off), Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
                TextButton({ context.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)) }) { Text(stringResource(R.string.workout_turn_on)) }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
private fun RestBar(rest: RestTimer, state: WorkoutState, onPause: () -> Unit, onExtend: () -> Unit, onSkip: () -> Unit) {
    val left = rest.leftMs(if (rest.isPaused) 0 else rememberNow(1000, rest.endsAt ?: 0))
    Surface(color = Color(0xFF0F1A1E), shape = RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp), border = BorderStroke(1.dp, Color(0xFF163038))) {
        Column(Modifier.navigationBarsPadding().padding(start = 20.dp, end = 16.dp, top = 16.dp, bottom = 12.dp), Arrangement.spacedBy(10.dp)) {
            LinearWavyProgressIndicator({ (left / rest.durationMs.toFloat()).coerceIn(0f, 1f) }, Modifier.fillMaxWidth(), color = Pwo.Cyan, trackColor = Pwo.CyanTint, waveSpeed = 0.dp)
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(formatCountdown(left), color = if (rest.isPaused) Pwo.Subtext else Pwo.Cyan, style = MaterialTheme.typography.displaySmall)
                val next = state.nextUp(LocalResources.current)
                Text(when {
                    rest.isPaused -> stringResource(if (rest.isWarmup) R.string.workout_bar_warmup_paused else R.string.workout_bar_paused, next)
                    rest.isWarmup -> stringResource(R.string.workout_bar_warmup, next)
                    else -> next
                }, Modifier.weight(1f), color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                val button = Modifier.weight(1f).heightIn(min = 52.dp)
                val tonal = ButtonDefaults.filledTonalButtonColors(Pwo.CyanTint, Pwo.Cyan)
                FilledTonalButton(onPause, ButtonDefaults.shapes(), button, colors = tonal, contentPadding = PaddingValues(horizontal = 12.dp)) { Text(stringResource(if (rest.isPaused) R.string.workout_resume else R.string.workout_pause), maxLines = 1) }
                FilledTonalButton(onExtend, ButtonDefaults.shapes(), button, colors = tonal, contentPadding = PaddingValues(horizontal = 12.dp)) { Text("+15s", maxLines = 1) }
                Button(onSkip, ButtonDefaults.shapes(), button, colors = ButtonDefaults.buttonColors(Pwo.Cyan, Pwo.Ink), contentPadding = PaddingValues(horizontal = 12.dp)) { Text(stringResource(R.string.workout_skip), maxLines = 1) }
            }
        }
    }
}

/** [state] only for the open one, so that a change in it leaves the others alone. */
@Composable
private fun ExerciseCard(index: Int, exercise: WorkoutExercise, state: WorkoutState?, canUp: Boolean, canDown: Boolean, data: Data?, dispatch: (Action) -> Unit, onHowTo: (() -> Unit)?, modifier: Modifier) {
    val open = state != null
    val allDone = exercise.sets.none { it.isOpen }
    var menu by remember { mutableStateOf(false) }
    Surface(
        modifier.fillMaxWidth(), MaterialTheme.shapes.large, Pwo.Surface,
        border = if (open) BorderStroke(1.dp, Color(0xFF4A5626)) else null
    ) {
        Column(Modifier.animateContentSize(MaterialTheme.motionScheme.defaultSpatialSpec())) {
            Row(
                Modifier.fillMaxWidth().then(if (open) Modifier else Modifier.clickable { dispatch(Action.Expand(index)) }).heightIn(min = 64.dp).padding(start = 16.dp, end = 4.dp, top = 8.dp, bottom = 8.dp),
                Arrangement.spacedBy(12.dp), Alignment.CenterVertically
            ) {
                data?.exerciseById?.get(exercise.exerciseId)?.media?.let { MediaThumbnail(it, 44.dp) }
                Column(Modifier.weight(1f)) {
                    Text(exercise.name, style = if (open) MaterialTheme.typography.titleLarge else MaterialTheme.typography.titleMedium, color = if (open || !allDone) Pwo.Text else Pwo.Subtext, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    if (!open) Text(LocalResources.current.collapsedLine(exercise), color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall)
                    else exercise.note?.let { Text(it, color = Pwo.Subtext, style = MaterialTheme.typography.bodyMedium) }
                }
                if (!open && allDone) Icon(Icons.Rounded.CheckCircle, stringResource(R.string.done), tint = Pwo.Green)
                val current = if (state?.set?.isOpen == true) SetRef(index, state.setIndex) else null
                if (current != null || onHowTo != null || canUp || canDown) Box {
                    IconButton({ menu = true }) { Icon(Icons.Rounded.MoreVert, stringResource(R.string.workout_more_for, exercise.name), tint = Pwo.Subtext) }
                    DropdownMenu(menu, { menu = false }) {
                        if (onHowTo != null) DropdownMenuItem({ Text(stringResource(R.string.workout_how_to)) }, { menu = false; onHowTo() })
                        if (current != null) DropdownMenuItem({ Text(stringResource(R.string.workout_skip_set, current.set + 1)) }, { menu = false; dispatch(Action.Skip(current)) })
                        if (canUp) DropdownMenuItem({ Text(stringResource(R.string.workout_move_up)) }, { menu = false; dispatch(Action.Move(index, index - 1)) })
                        if (canDown) DropdownMenuItem({ Text(stringResource(R.string.workout_move_down)) }, { menu = false; dispatch(Action.Move(index, index + 1)) })
                    }
                } else Spacer(Modifier.width(12.dp))
            }
            if (state != null) Sets(index, exercise, state, data?.lastSets?.get(exercise.exerciseId).orEmpty(), dispatch)
        }
    }
}

private fun Resources.collapsedLine(exercise: WorkoutExercise): String {
    val done = exercise.completed.size
    val top = when {
        done > 0 -> top(exercise)
        else -> exercise.sets.firstOrNull()?.let { s -> s.durationSeconds?.let { getString(R.string.hold_length, formatClock(it * 1000L)) } ?: effort(s.weight, s.reps) }
    }
    return listOfNotNull(getQuantityString(R.plurals.workout_of_sets, exercise.sets.size, done, exercise.sets.size), top).joinToString(" · ")
}

@Composable
private fun Sets(index: Int, exercise: WorkoutExercise, state: WorkoutState, last: List<LogSet>, dispatch: (Action) -> Unit) {
    val haptics = rememberHaptics()
    val timed = exercise.isTimed
    Column(Modifier.padding(start = 8.dp, end = 8.dp, bottom = 8.dp)) {
        Row(Modifier.fillMaxWidth().padding(start = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            @Composable fun Label(text: String, modifier: Modifier) = Text(text, modifier, color = Pwo.Muted, style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center)
            Label(stringResource(R.string.workout_col_set), Modifier.width(32.dp))
            Label(stringResource(R.string.workout_col_previous), Modifier.weight(1f))
            if (timed) Label(stringResource(R.string.workout_col_seconds), Modifier.width(96.dp)) else { Label(stringResource(R.string.workout_col_kg), Modifier.width(80.dp)); Label(stringResource(R.string.workout_col_reps), Modifier.width(64.dp)) }
            Spacer(Modifier.width(52.dp))
        }
        Spacer(Modifier.height(4.dp))
        exercise.sets.forEachIndexed { i, set ->
            val at = SetRef(index, i)
            SetRow(i, set, last.getOrNull(i), dispatch, at) {
                val now = System.currentTimeMillis()
                when (set.status) {
                    SetStatus.Completed, SetStatus.Skipped -> { haptics.reject(); dispatch(Action.Reopen(at)) }
                    else -> { haptics.confirm(); dispatch(Action.Confirm(at, now, set.durationSeconds)) }
                }
            }
        }
        val active = state.set
        if (timed && active?.status == SetStatus.Active) key(state.id, index, state.setIndex) {
            HoldTimer(active.durationSeconds ?: 0) { held -> haptics.confirm(); dispatch(Action.Confirm(SetRef(index, state.setIndex), System.currentTimeMillis(), held)) }
        }
        TextButton({ haptics.tick(); dispatch(Action.AddSet(index)) }, Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
            Icon(Icons.Rounded.Add, null, Modifier.size(20.dp)); Spacer(Modifier.width(6.dp)); Text(stringResource(R.string.workout_add_set))
        }
        // Looking back at a finished Exercise must not be a dead end.
        val next = state.current?.exercise
        if (next != null && next != index && exercise.sets.all { it.isLocked }) QuietButton(stringResource(R.string.workout_next_exercise), { haptics.tick(); dispatch(Action.Expand(next)) }, Modifier.fillMaxWidth().heightIn(min = 48.dp))
    }
}

@Composable
private fun SetRow(i: Int, set: WorkoutSet, last: LogSet?, dispatch: (Action) -> Unit, at: SetRef, onCheck: () -> Unit) {
    val current = set.status == SetStatus.Active || set.status == SetStatus.Editing
    val shape = RoundedCornerShape(12.dp)
    val tint by androidx.compose.animation.animateColorAsState(if (current) Pwo.LimeTint else Color.Transparent, label = "row")
    Row(
        Modifier.fillMaxWidth().height(52.dp).clip(shape).background(tint)
            .then(if (current) Modifier.border(1.5.dp, Pwo.Lime, shape) else Modifier)
            // A logged Set opens for correction; the numbers become fields.
            .then(if (set.status == SetStatus.Completed) Modifier.clickable(onClickLabel = stringResource(R.string.workout_correct_set, i + 1)) {
                dispatch(Action.Edit(at)); set.confirmedDurationSeconds?.let { dispatch(Action.ChangeHold(at, it)) }
            } else Modifier),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.width(4.dp).fillMaxHeight().background(if (current) Pwo.Lime else Color.Transparent))
        Text("${i + 1}", Modifier.width(36.dp), color = if (current) Pwo.Lime else Pwo.Muted, style = Numerals, textAlign = TextAlign.Center)
        Text(
            last?.let { l -> l.durationSeconds?.let { formatClock(it * 1000L) } ?: l.weight?.takeIf { it > 0 }?.let { "${formatKg(it)} × ${l.reps}" } ?: LocalResources.current.effort(0.0, l.reps ?: 0) } ?: "–",
            Modifier.weight(1f), color = Pwo.Muted, style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.Center, maxLines = 1
        )
        val focus = { if (set.status == SetStatus.Pending) dispatch(Action.Expand(at.exercise, at.set)) }
        val shown = set.status == SetStatus.Completed
        if (set.isTimed) {
            NumberField(((if (shown) set.confirmedDurationSeconds else null) ?: set.durationSeconds ?: 0).toDouble(), stringResource(R.string.workout_set_seconds, i + 1), !set.isLocked, false, 96, focus) { if (it >= 1) dispatch(Action.ChangeHold(at, it.toInt())) }
        } else {
            NumberField((if (shown) set.confirmedWeight else null) ?: set.weight, stringResource(R.string.workout_set_weight, i + 1), !set.isLocked, true, 80, focus) { dispatch(Action.Change(at, set.reps, it)) }
            NumberField(((if (shown) set.confirmedReps else null) ?: set.reps).toDouble(), stringResource(R.string.workout_set_reps, i + 1), !set.isLocked, false, 64, focus) { dispatch(Action.Change(at, it.toInt(), set.weight)) }
        }
        Check(set.status, i + 1, onCheck)
    }
}

/** A number edited in place. An empty field keeps the last value. */
@Composable
private fun NumberField(value: Double, label: String, editable: Boolean, decimal: Boolean, width: Int, onFocus: () -> Unit, onChange: (Double) -> Unit) {
    // No weight reads as none, not as a lift of 0 kg.
    val resting = if (decimal && value == 0.0) "–" else formatKg(value)
    val box = Modifier.width(width.dp).padding(horizontal = 4.dp).height(44.dp)
    if (!editable) {
        Box(box, Alignment.Center) { Text(resting, color = Pwo.Subtext, style = Numerals, maxLines = 1) }
        return
    }
    val focusManager = LocalFocusManager.current
    var focused by remember { mutableStateOf(false) }
    var text by remember { mutableStateOf(TextFieldValue(formatKg(value))) }
    // Selected whole on focus, so typing replaces it. After a frame, or the tap's own cursor wins.
    LaunchedEffect(focused) { if (focused) { withFrameNanos {}; text = text.copy(selection = TextRange(0, text.text.length)) } }
    BasicTextField(
        if (focused) text else TextFieldValue(resting),
        { next ->
            val clean = next.text.replace(Regex("[.,]"), decimalMark().toString())
            val valid = if (decimal) Regex("\\d{0,4}([.,]\\d{0,2})?") else Regex("\\d{0,4}")
            if (focused && valid.matches(clean)) {
                val changed = clean != text.text
                text = next.copy(text = clean)
                if (changed) clean.replace(',', '.').toDoubleOrNull()?.let(onChange)
            }
        },
        box.onFocusChanged {
            if (it.isFocused && !focused) { text = TextFieldValue(formatKg(value)); onFocus() }
            focused = it.isFocused
        }.semantics { contentDescription = label },
        textStyle = Numerals.copy(color = Pwo.Text, textAlign = TextAlign.Center),
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = if (decimal) KeyboardType.Decimal else KeyboardType.Number, imeAction = if (decimal) ImeAction.Next else ImeAction.Done),
        keyboardActions = KeyboardActions(onDone = { focusManager.clearFocus() }),
        cursorBrush = SolidColor(Pwo.Lime),
        decorationBox = { field ->
            Box(Modifier.fillMaxSize().clip(RoundedCornerShape(10.dp)).background(Pwo.Raised).then(if (focused) Modifier.border(1.5.dp, Pwo.Lime, RoundedCornerShape(10.dp)) else Modifier), Alignment.Center) { field() }
        }
    )
}

@Composable
private fun Check(status: SetStatus, number: Int, onClick: () -> Unit) {
    val done = status == SetStatus.Completed
    val scale by animateFloatAsState(if (done) 1f else 0.86f, MaterialTheme.motionScheme.fastSpatialSpec(), label = "check")
    IconButton(onClick, Modifier.padding(horizontal = 2.dp).size(48.dp)) {
        val label = stringResource(when (status) {
            SetStatus.Completed -> R.string.workout_set_done_undo
            SetStatus.Skipped -> R.string.workout_set_skipped_restore
            else -> R.string.workout_log_set_number
        }, number)
        val current = status == SetStatus.Active || status == SetStatus.Editing
        Box(
            Modifier.size(32.dp).scale(scale).clip(CircleShape).background(if (done) Pwo.Green else Color.Transparent)
                .border(if (done) 0.dp else 2.dp, if (done) Color.Transparent else if (current) Pwo.Lime else Pwo.Border, CircleShape),
            Alignment.Center
        ) {
            Icon(if (status == SetStatus.Skipped) Icons.Rounded.Remove else Icons.Rounded.Check, label, Modifier.size(20.dp), if (done) Pwo.Ink else if (current) Pwo.Lime else Pwo.Muted)
        }
    }
}

/** Counts a hold up to its target, then logs it. "Done" logs what was held so far. */
@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
private fun HoldTimer(target: Int, onDone: (Int) -> Unit) {
    val haptics = rememberHaptics()
    val context = LocalContext.current
    var since by rememberSaveable { mutableStateOf<Long?>(null) }
    var banked by rememberSaveable { mutableLongStateOf(0) }
    var finished by remember { mutableStateOf(false) }
    val now = if (since != null) rememberNow(50) else 0
    val held = banked + (since?.let { maxOf(0, now - it) } ?: 0)
    fun finish(seconds: Int) { if (!finished) { finished = true; onDone(seconds) } }

    LaunchedEffect(since != null && held >= target * 1000L) {
        if (since != null && held >= target * 1000L) {
            // Heard, because nobody is looking at the screen in a plank.
            MediaPlayer.create(context, Uri.parse("android.resource://${context.packageName}/${R.raw.rest_over}"), null,
                AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT).build(), 0)?.apply { setOnCompletionListener { it.release() }; start() }
            finish(target)
        }
    }
    val view = LocalView.current
    DisposableEffect(since != null) { view.keepScreenOn = since != null; onDispose { view.keepScreenOn = false } }

    Column(Modifier.fillMaxWidth().padding(vertical = 16.dp), Arrangement.spacedBy(16.dp), Alignment.CenterHorizontally) {
        Box(contentAlignment = Alignment.Center) {
            CircularWavyProgressIndicator({ (held / (maxOf(1, target) * 1000f)).coerceIn(0f, 1f) }, Modifier.size(168.dp), trackColor = Pwo.Raised, waveSpeed = 0.dp)
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(if (held > 0) formatClock(held) else formatClock(target * 1000L), style = MaterialTheme.typography.displaySmall)
                Text(if (held > 0) stringResource(R.string.workout_hold_of, formatClock(target * 1000L)) else stringResource(R.string.workout_to_hold), color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall)
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (since == null) BigButton(stringResource(if (banked > 0) R.string.workout_resume else R.string.workout_start_hold), { haptics.tick(); since = System.currentTimeMillis() }, icon = Icons.Rounded.PlayArrow)
            else BigButton(stringResource(R.string.workout_pause), { haptics.tick(); banked += System.currentTimeMillis() - since!!; since = null }, icon = Icons.Rounded.Pause)
            if (held >= 1000) QuietButton(stringResource(R.string.done), { finish((held / 1000.0).let(Math::round).toInt()) }, Modifier.heightIn(min = 56.dp))
        }
    }
}
