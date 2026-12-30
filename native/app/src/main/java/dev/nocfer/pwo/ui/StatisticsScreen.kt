package dev.nocfer.pwo.ui

import android.content.res.Resources
import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLocale
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import dev.nocfer.pwo.R
import dev.nocfer.pwo.domain.*
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.TextStyle

/** Read each time, so it follows a change of language. */
private val dayMonth get() = dateFormat("MMMd")

@Composable
fun StatisticsScreen() {
    val data = rememberData()
    val context = LocalContext.current
    val resources = LocalResources.current
    val zone = ZoneId.systemDefault()
    val today = LocalDate.now(zone)
    var allRecords by rememberSaveable { mutableStateOf(false) }
    val logs = data?.logs.orEmpty()
    val week = logs.inWeekOf(today, zone)

    Screen(stringResource(R.string.workout_tab_statistics), spacing = 16.dp, actions = {
        if (logs.isNotEmpty()) IconButton({
            shareText(context, buildString {
                appendLine(resources.getString(R.string.workout_share_title, today.format(dateFormat("yMMMMd"))))
                appendLine(resources.getString(R.string.workout_share_week, resources.count(R.plurals.workouts, week.size), resources.minutes(week.sumOf { it.seconds })))
                appendLine(resources.getString(R.string.workout_share_all, resources.count(R.plurals.workouts, logs.size), "%,d".format(logs.sumOf { it.reps })) + (logs.sumOf { it.volume }.takeIf { it > 0 }?.let { ", %,.0f kg".format(it) } ?: ""))
                data!!.prs.take(5).forEach { appendLine("★ ${it.exerciseName}: ${resources.getString(it.kind.label).lowercase()} ${resources.prValue(it)}") }
            }.trim())
        }) { Icon(Icons.Rounded.Share, stringResource(R.string.workout_share_report)) }
    }) {
        if (data == null) return@Screen
        if (logs.isEmpty()) { item { Empty(Icons.Rounded.BarChart, stringResource(R.string.workout_empty_title), stringResource(R.string.workout_empty_text)) }; return@Screen }
        item { WeekPanel(logs, today, zone) }
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), Arrangement.spacedBy(8.dp)) {
                    val streak = logs.streak(today, zone)
                    StatTile(Icons.Rounded.MonitorHeart, Pwo.Lime, "${logs.size}", pluralStringResource(R.plurals.workout_total_workouts, logs.size), Modifier.weight(1f))
                    StatTile(Icons.Rounded.LocalFireDepartment, Pwo.Amber, "$streak", pluralStringResource(R.plurals.workout_day_streak, streak), Modifier.weight(1f))
                }
                Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), Arrangement.spacedBy(8.dp)) {
                    val reps = logs.sumOf { it.reps }
                    StatTile(Icons.Rounded.Repeat, Pwo.Green, "%,d".format(reps), pluralStringResource(R.plurals.workout_total_reps, reps), Modifier.weight(1f))
                    val volume = logs.sumOf { it.volume }
                    if (volume > 0) StatTile(Icons.Rounded.FitnessCenter, Pwo.Cyan, "%,.0f".format(volume), stringResource(R.string.workout_kg_lifted), Modifier.weight(1f))
                }
            }
        }
        item { Progression(logs, today, zone) }
        item { Consistency(logs, today, zone) }
        if (data.prs.isNotEmpty()) {
            item { SectionTitle(stringResource(R.string.workout_records), stringResource(R.string.workout_records_in_all, data.prs.size)) }
            item {
                val shown = if (allRecords) data.prs else data.prs.take(4)
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    shown.forEachIndexed { i, pr ->
                        GroupedRow(i, shown.size, pr.exerciseName, subtitle = "${stringResource(pr.kind.label)} · ${shortDate(pr.achievedAt)}",
                            leading = { IconTile(Icons.Rounded.EmojiEvents, Pwo.Amber) }, trailing = { Text(resources.prValue(pr), style = Numerals) })
                    }
                    if (data.prs.size > 4) TextButton({ allRecords = !allRecords }, Modifier.fillMaxWidth()) { Text(stringResource(if (allRecords) R.string.workout_show_fewer else R.string.workout_show_all)) }
                }
            }
        }
    }
}

private val PRKind.label get() = when (this) {
    PRKind.Weight -> R.string.workout_pr_weight
    PRKind.OneRepMax -> R.string.workout_pr_one_rep_max
    PRKind.Volume -> R.string.workout_pr_volume
    PRKind.Reps -> R.string.workout_pr_reps
    PRKind.LongestHold -> R.string.workout_pr_hold
}

private fun Resources.prValue(pr: PR) = when (pr.kind) {
    PRKind.LongestHold -> formatClock(pr.value.toLong() * 1000)
    PRKind.Reps -> getString(R.string.workout_reps_short, pr.value.toInt())
    else -> "${formatKg(pr.value)} kg"
}

@Composable
private fun WeekPanel(logs: List<Log>, today: LocalDate, zone: ZoneId) {
    val counts = (4L downTo 0).map { logs.inWeekOf(today.minusWeeks(it), zone).size }
    val change = counts[4] - counts[3]
    val start = today.weekStart()
    Panel {
        SectionTitle(stringResource(R.string.workout_this_week), "${start.format(dayMonth)} – ${start.plusDays(6).format(dayMonth)}")
        Row(Modifier.fillMaxWidth().padding(top = 12.dp), verticalAlignment = Alignment.Bottom) {
            Column(Modifier.weight(1f)) {
                Text("${counts[4]}", style = MaterialTheme.typography.displayMedium)
                Text(if (change == 0) stringResource(R.string.workout_same_as_last_week) else if (change > 0) stringResource(R.string.workout_more_than_last_week, change) else stringResource(R.string.workout_fewer_than_last_week, -change), color = if (change > 0) Pwo.Green else Pwo.Subtext, style = MaterialTheme.typography.bodySmall)
            }
            val spoken = stringResource(R.string.workout_five_weeks, counts.joinToString())
            Row(Modifier.semantics(mergeDescendants = true) { contentDescription = spoken }, Arrangement.spacedBy(6.dp), Alignment.Bottom) {
                counts.forEachIndexed { i, n ->
                    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("$n", color = Pwo.Subtext, style = MaterialTheme.typography.labelSmall)
                        Box(Modifier.width(20.dp).height(maxOf(4.dp, 56.dp * (n / maxOf(1, counts.max()).toFloat()))).clip(MaterialTheme.shapes.extraSmall).background(if (i == 4) Pwo.Lime else Pwo.Border))
                    }
                }
            }
        }
    }
}

@Composable
private fun Consistency(logs: List<Log>, today: LocalDate, zone: ZoneId) {
    val perDay = logs.groupingBy { it.completedAt.toLocalDate(zone) }.eachCount()
    val first = today.weekStart().minusWeeks(11)
    val active = perDay.keys.count { it >= first }
    Panel {
        SectionTitle(stringResource(R.string.workout_consistency), stringResource(R.string.workout_in_12_weeks, pluralStringResource(R.plurals.active_days, active, active)))
        val spoken = pluralStringResource(R.plurals.workout_trained_on, active, active)
        Row(Modifier.fillMaxWidth().padding(top = 14.dp).semantics(mergeDescendants = true) { contentDescription = spoken }, Arrangement.spacedBy(4.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                val locale = LocalLocale.current.platformLocale
                java.time.DayOfWeek.entries.forEach { Box(Modifier.width(16.dp).aspectRatio(16f / 22f), Alignment.Center) { Text(it.getDisplayName(TextStyle.NARROW_STANDALONE, locale), color = Pwo.Muted, style = MaterialTheme.typography.labelSmall) } }
            }
            repeat(12) { w ->
                Column(Modifier.weight(1f), Arrangement.spacedBy(4.dp)) {
                    repeat(7) { d ->
                        val day = first.plusDays(w * 7L + d)
                        val shape = androidx.compose.foundation.shape.RoundedCornerShape(5.dp)
                        Box(Modifier.fillMaxWidth().height(22.dp).clip(shape).background(if (day > today) androidx.compose.ui.graphics.Color.Transparent else Pwo.Heat[minOf(3, perDay[day] ?: 0)]).then(if (day == today) Modifier.border(1.5.dp, Pwo.Lime, shape) else Modifier))
                    }
                }
            }
        }
        Row(Modifier.padding(top = 12.dp), Arrangement.spacedBy(6.dp), Alignment.CenterVertically) {
            Text(stringResource(R.string.workout_workouts_a_day), Modifier.weight(1f), color = Pwo.Muted, style = MaterialTheme.typography.labelSmall)
            Pwo.Heat.forEachIndexed { i, c ->
                Box(Modifier.size(12.dp).clip(androidx.compose.foundation.shape.RoundedCornerShape(3.dp)).background(c))
                Text(if (i == 3) "3+" else "$i", color = Pwo.Muted, style = MaterialTheme.typography.labelSmall)
            }
        }
    }
}

@Composable
private fun Progression(logs: List<Log>, today: LocalDate, zone: ZoneId) {
    val trained = remember(logs) { logs.trainedExercises() }
    if (trained.isEmpty()) return
    var picked by rememberSaveable { mutableStateOf(trained.first().first) }
    val id = if (trained.any { it.first == picked }) picked else trained.first().first
    var byWeight by rememberSaveable(id) { mutableStateOf(logs.any { log -> log.sets.any { it.exerciseId == id && (it.weight ?: 0.0) > 0 } }) }
    var days by rememberSaveable { mutableIntStateOf(30) }
    var choosing by remember { mutableStateOf(false) }
    val points = remember(logs, id, byWeight, days) { logs.progression(id, days, today, zone).mapNotNull { p -> (if (byWeight) p.topWeight else p.reps.toDouble())?.let { p.date to it } } }
    Panel {
        Box {
            Row(Modifier.fillMaxWidth().heightIn(min = 48.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(trained.first { it.first == id }.second, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                TextButton({ choosing = true }) { Text(stringResource(R.string.workout_change)); Icon(Icons.Rounded.ArrowDropDown, null) }
            }
            DropdownMenu(choosing, { choosing = false }) { trained.forEach { (eid, name) -> DropdownMenuItem({ Text(name) }, { picked = eid; choosing = false }) } }
        }
        // Side by side, their labels are cut off on narrow phones and with larger text.
        Column(Modifier.padding(vertical = 8.dp)) {
            Choice(listOf(true to stringResource(R.string.workout_weight), false to stringResource(R.string.workout_reps)), byWeight) { byWeight = it }
            Choice(listOf(7, 30, 90).map { it to stringResource(R.string.workout_days, it) }, days) { days = it }
        }
        if (points.isEmpty()) Text(stringResource(if (byWeight) R.string.workout_no_weight else R.string.workout_no_reps, days), Modifier.padding(vertical = 32.dp), color = Pwo.Subtext)
        else key(id, byWeight, days) { LineChart(points, if (byWeight) "kg" else stringResource(R.string.workout_reps_unit)) }
    }
}

/** One lime line. Touch or drag to read any day; otherwise it reads the latest. */
@Composable
private fun LineChart(points: List<Pair<LocalDate, Double>>, unit: String) {
    var touched by remember { mutableStateOf<Int?>(null) }
    val at = touched ?: points.lastIndex
    val change = trend(points.map { it.second })
    val span = maxOf(1L, points.last().first.toEpochDay() - points.first().first.toEpochDay()).toFloat()
    val low = points.minOf { it.second }
    val high = points.maxOf { it.second }
    // Room above and below, and a flat line sits in the middle.
    val pad = if (high > low) (high - low) * 0.15 else maxOf(1.0, high * 0.1)
    fun fx(i: Int) = if (points.size == 1) 0.5f else (points[i].first.toEpochDay() - points.first().first.toEpochDay()) / span
    val reveal = remember { Animatable(0f) }
    val spec = MaterialTheme.motionScheme.slowEffectsSpec<Float>()
    LaunchedEffect(Unit) { reveal.animateTo(1f, spec) }

    Row(verticalAlignment = Alignment.Bottom) {
        Text(formatKg(points[at].second), style = MaterialTheme.typography.headlineLarge)
        Text(" $unit", Modifier.padding(bottom = 4.dp), color = Pwo.Subtext)
        Spacer(Modifier.weight(1f))
        Text(if (touched != null) points[at].first.format(dayMonth) else change?.let { stringResource(R.string.workout_over_period, "%+.1f%%".format(it)) } ?: points[at].first.format(dayMonth), Modifier.padding(bottom = 4.dp), color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall)
    }
    fun nearest(x: Float, width: Int) = points.indices.minBy { kotlin.math.abs(fx(it) * width - x) }
    val spoken = stringResource(R.string.workout_chart, formatKg(points.first().second), formatKg(points.last().second), unit, formatKg(high))
    Canvas(
        Modifier.fillMaxWidth().height(170.dp).padding(horizontal = 6.dp, vertical = 8.dp)
            .semantics { contentDescription = spoken }
            .pointerInput(points) { detectTapGestures(onPress = { touched = nearest(it.x, size.width); tryAwaitRelease(); touched = null }) }
            .pointerInput(points) { detectHorizontalDragGestures(onDragEnd = { touched = null }, onDragCancel = { touched = null }) { change, _ -> touched = nearest(change.position.x, size.width) } }
    ) {
        fun p(i: Int) = Offset(fx(i) * size.width, ((high + pad - points[i].second) / (high - low + 2 * pad) * size.height).toFloat())
        for (g in 0..3) drawLine(Pwo.Raised, Offset(0f, size.height * g / 3), Offset(size.width, size.height * g / 3), 1.dp.toPx())
        val line = Path().apply { points.indices.forEach { i -> p(i).let { if (i == 0) moveTo(it.x, it.y) else lineTo(it.x, it.y) } } }
        val area = Path().apply { addPath(line); lineTo(p(points.lastIndex).x, size.height); lineTo(p(0).x, size.height); close() }
        drawPath(area, Brush.verticalGradient(listOf(Pwo.Lime.copy(alpha = 0.22f * reveal.value), Pwo.Lime.copy(alpha = 0f))))
        drawPath(line, Pwo.Lime, alpha = reveal.value, style = Stroke(2.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round))
        if (touched != null) drawLine(Pwo.Muted, Offset(p(at).x, 0f), Offset(p(at).x, size.height), 1.dp.toPx())
        drawCircle(Pwo.Surface, 7.dp.toPx(), p(at))
        drawCircle(Pwo.Lime, 5.dp.toPx(), p(at))
    }
    Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) {
        listOf(points.first(), points.last()).distinct().forEach { Text(it.first.format(dayMonth), color = Pwo.Muted, style = MaterialTheme.typography.labelSmall) }
    }
}
