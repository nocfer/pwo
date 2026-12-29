package dev.nocfer.pwo.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalLocale
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import dev.nocfer.pwo.domain.*
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle

@Composable
fun HomeScreen(nav: Nav) {
    val app = rememberApp()
    val data = rememberData()
    val workout = rememberWorkout()
    val zone = ZoneId.systemDefault()
    val today = LocalDate.now(zone)
    val greeting = when (LocalTime.now().hour) { in 5..11 -> "Morning"; in 12..17 -> "Afternoon"; else -> "Evening" }

    Screen("$greeting, ${app.displayName}", spacing = 16.dp) {
        item { Text(today.format(DateTimeFormatter.ofPattern("EEEE, MMMM d")), color = Pwo.Subtext, style = MaterialTheme.typography.bodyMedium) }
        if (data == null) return@Screen
        if (data.programs.isEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("Pick a program to start", style = MaterialTheme.typography.headlineSmall)
                    Text("Have a look inside, add it, and change anything you like.", color = Pwo.Subtext, style = MaterialTheme.typography.bodyLarge)
                }
            }
            item {
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    STARTERS.forEachIndexed { i, p ->
                        GroupedRow(i, STARTERS.size, p.name, subtitle = "${p.description}\n${count(p.blocks.size, "exercise")} · about ${p.estimatedMinutes()} min",
                            onClick = { nav.open(ProgramImport(encodeShare(p, p.blocks.associate { it.exerciseId to it.exerciseName!! }))) },
                            leading = { IconTile(Icons.Rounded.FitnessCenter, Pwo.Lime) }, trailing = { Icon(Icons.Rounded.ChevronRight, null, tint = Pwo.Muted) })
                    }
                }
            }
            item { QuietButton("Create your own", { nav.open(ProgramEdit()) }, Modifier.fillMaxWidth().heightIn(min = 56.dp), Icons.Rounded.Add) }
            item { TextButton({ nav.tab(Profile) }, Modifier.fillMaxWidth()) { Text("Restore a backup") } }
            return@Screen
        }
        val first = data.byUse.first()
        val used = data.logs.any { it.programId == first.id }
        item {
            if (workout != null) Hero("IN PROGRESS", workout.programName, "${workout.doneSets} of ${count(workout.totalSets, "set")} done") { nav.open(Workout) }
            else Hero(if (used) "LAST USED" else "READY TO START", first.name, "${count(first.blocks.size, "exercise")} · about ${first.estimatedMinutes()} min") { nav.start(first, data) }
        }
        item {
            val week = data.logs.inWeekOf(today, zone)
            Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), Arrangement.spacedBy(8.dp)) {
                StatTile(Icons.Rounded.MonitorHeart, Pwo.Lime, "${data.logs.size}", if (data.logs.size == 1) "workout" else "workouts", Modifier.weight(1f))
                StatTile(Icons.Rounded.LocalFireDepartment, Pwo.Amber, "${data.logs.streak(today, zone)}", "day streak", Modifier.weight(1f))
                StatTile(Icons.Rounded.Schedule, Pwo.Cyan, "${week.sumOf { it.seconds } / 60}", "min this week", Modifier.weight(1f))
            }
        }
        item { LastSevenDays(data.logs, today, zone) }
        val others = data.byUse.filter { workout != null || it.id != first.id }.take(4)
        if (others.isNotEmpty()) {
            item { GroupLabel(if (workout == null) "Or start another" else "Your programs") }
            item {
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    others.forEachIndexed { i, p ->
                        GroupedRow(i, others.size, p.name, subtitle = "${count(p.blocks.size, "exercise")} · about ${p.estimatedMinutes()} min", onClick = { nav.open(ProgramDetail(p.id)) },
                            trailing = { Icon(Icons.Rounded.ChevronRight, null, tint = Pwo.Muted) })
                    }
                }
            }
        }
    }
}

@Composable
private fun Hero(label: String, title: String, detail: String, onClick: () -> Unit) =
    Surface(onClick, Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.extraLarge, color = Pwo.Lime, contentColor = Pwo.Ink) {
        Row(Modifier.padding(20.dp), Arrangement.spacedBy(16.dp), Alignment.CenterVertically) {
            Column(Modifier.weight(1f), Arrangement.spacedBy(4.dp)) {
                Text(label, style = MaterialTheme.typography.labelSmall)
                Text(title, style = MaterialTheme.typography.headlineMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(detail, style = MaterialTheme.typography.bodyMedium)
            }
            Box(Modifier.size(64.dp).clip(CircleShape).background(Pwo.Ink), Alignment.Center) { Icon(Icons.Rounded.PlayArrow, null, Modifier.size(36.dp), Pwo.Lime) }
        }
    }

/** One bar a day, as tall as the minutes trained. */
@Composable
private fun LastSevenDays(logs: List<Log>, today: LocalDate, zone: ZoneId) {
    val minutes = logs.groupBy { it.completedAt.toLocalDate(zone) }.mapValues { (_, day) -> (day.sumOf { it.seconds } / 60).toInt() }
    val days = (6L downTo 0).map { today.minusDays(it) }
    val most = maxOf(1, days.maxOf { minutes[it] ?: 0 })
    Panel {
        SectionTitle("Last 7 days", count(days.count { it in minutes }, "active day"))
        Spacer(Modifier.height(16.dp))
        Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.Bottom) {
            days.forEach { day ->
                val trained = minutes[day]
                val name = day.dayOfWeek.getDisplayName(TextStyle.FULL, LocalLocale.current.platformLocale)
                Column(Modifier.weight(1f).semantics(mergeDescendants = true) { contentDescription = "$name, ${if (trained == null) "no workout" else "$trained minutes"}" }, Arrangement.spacedBy(6.dp), Alignment.CenterHorizontally) {
                    Text(if (trained != null) "$trained" else "", color = Pwo.Subtext, style = MaterialTheme.typography.labelSmall)
                    Box(Modifier.width(26.dp).height(64.dp), Alignment.BottomCenter) {
                        // A workout under a minute still shows as one.
                        Box(Modifier.fillMaxWidth().height(if (trained == null) 4.dp else maxOf(10.dp, 64.dp * (trained / most.toFloat()))).clip(MaterialTheme.shapes.extraSmall).background(if (trained == null) Pwo.Raised else Pwo.Lime))
                    }
                    Text(name.take(1), color = if (day == today) Pwo.Lime else Pwo.Muted, style = MaterialTheme.typography.labelMedium)
                }
            }
        }
    }
}
