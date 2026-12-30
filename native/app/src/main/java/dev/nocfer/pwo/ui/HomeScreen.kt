package dev.nocfer.pwo.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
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
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.TextStyle
import kotlinx.coroutines.launch

@Composable
fun HomeScreen(nav: Nav) {
    val app = rememberApp()
    val data = rememberData()
    val workout = rememberWorkout()
    val resources = LocalResources.current
    val scope = rememberCoroutineScope()
    val zone = ZoneId.systemDefault()
    val today = LocalDate.now(zone)
    val name = app.displayName
    val greeting = when (LocalTime.now().hour) {
        in 5..11 -> if (name.isEmpty()) R.string.catalogue_morning_no_name else R.string.catalogue_morning
        in 12..17 -> if (name.isEmpty()) R.string.catalogue_afternoon_no_name else R.string.catalogue_afternoon
        else -> if (name.isEmpty()) R.string.catalogue_evening_no_name else R.string.catalogue_evening
    }
    var askName by remember { mutableStateOf(app.prefs.getBoolean("askName", true)) }
    var naming by remember { mutableStateOf(false) }

    // Being read while they look around, so that opening a starter has its exercises' names at once.
    if (data?.programs?.isEmpty() == true) rememberCatalogue()

    if (naming) NameDialog { naming = false }
    Screen(stringResource(greeting, name), spacing = 16.dp) {
        item { Text(today.format(dateFormat("EEEEMMMMd")).replaceFirstChar(Char::uppercase), color = Pwo.Subtext, style = MaterialTheme.typography.bodyMedium) }
        if (data == null) return@Screen
        if (name.isEmpty() && askName) item {
            GroupedRow(0, 1, stringResource(R.string.library_add_name), subtitle = stringResource(R.string.catalogue_add_name_hint), onClick = { naming = true },
                leading = { IconTile(Icons.Rounded.Person, Pwo.Lime) },
                trailing = { IconButton({ askName = false; app.prefs.edit().putBoolean("askName", false).apply() }) { Icon(Icons.Rounded.Close, stringResource(R.string.close), tint = Pwo.Muted) } })
        }
        if (data.programs.isEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(stringResource(R.string.catalogue_pick_program), style = MaterialTheme.typography.headlineSmall)
                    Text(stringResource(R.string.catalogue_pick_program_hint), color = Pwo.Subtext, style = MaterialTheme.typography.bodyLarge)
                }
            }
            item {
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    STARTERS.forEachIndexed { i, starter ->
                        val p = Program(name = stringResource(starter.name), description = stringResource(starter.description), blocks = starter.blocks)
                        GroupedRow(i, STARTERS.size, p.name, subtitle = "${p.description}\n${resources.size(p)}",
                            onClick = { scope.launch { nav.open(ProgramImport(encodeShare(p, app.catalogue.await().names(p)))) } },
                            leading = { IconTile(Icons.Rounded.FitnessCenter, Pwo.Lime) }, trailing = { Icon(Icons.Rounded.ChevronRight, null, tint = Pwo.Muted) })
                    }
                }
            }
            item { QuietButton(stringResource(R.string.catalogue_create_program), { nav.open(ProgramEdit()) }, Modifier.fillMaxWidth().heightIn(min = 56.dp), Icons.Rounded.Add) }
            item { TextButton({ nav.tab(Profile) }, Modifier.fillMaxWidth()) { Text(stringResource(R.string.catalogue_restore_backup)) } }
            return@Screen
        }
        val first = data.byUse.first()
        val used = data.logs.any { it.programId == first.id }
        item {
            if (workout != null) Hero(stringResource(R.string.catalogue_in_progress), workout.programName, pluralStringResource(R.plurals.catalogue_sets_done, workout.totalSets, workout.doneSets, workout.totalSets)) { nav.open(Workout) }
            else Hero(stringResource(if (used) R.string.catalogue_last_used else R.string.catalogue_ready), first.name, resources.size(first)) { nav.start(first, data) }
        }
        item {
            val streak = data.logs.streak(today, zone)
            val week = data.logs.inWeekOf(today, zone)
            Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), Arrangement.spacedBy(8.dp)) {
                StatTile(Icons.Rounded.MonitorHeart, Pwo.Lime, "${data.logs.size}", pluralStringResource(R.plurals.catalogue_workouts, data.logs.size), Modifier.weight(1f))
                StatTile(Icons.Rounded.LocalFireDepartment, Pwo.Amber, "$streak", pluralStringResource(R.plurals.catalogue_streak, streak), Modifier.weight(1f))
                StatTile(Icons.Rounded.Schedule, Pwo.Cyan, "${week.sumOf { it.seconds } / 60}", stringResource(R.string.catalogue_minutes_this_week), Modifier.weight(1f))
            }
        }
        item { LastSevenDays(data.logs, today, zone) }
        val others = data.byUse.filter { workout != null || it.id != first.id }.take(4)
        if (others.isNotEmpty()) {
            item { GroupLabel(stringResource(if (workout == null) R.string.catalogue_start_another else R.string.catalogue_your_programs)) }
            item {
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    others.forEachIndexed { i, p ->
                        GroupedRow(i, others.size, p.name, subtitle = resources.size(p), onClick = { nav.open(ProgramDetail(p.id)) },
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
        SectionTitle(stringResource(R.string.catalogue_last_seven_days), days.count { it in minutes }.let { pluralStringResource(R.plurals.active_days, it, it) })
        Spacer(Modifier.height(16.dp))
        Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.Bottom) {
            days.forEach { day ->
                val trained = minutes[day]
                val name = day.dayOfWeek.getDisplayName(TextStyle.FULL, LocalLocale.current.platformLocale)
                val spoken = if (trained == null) stringResource(R.string.catalogue_day_without_workout, name) else pluralStringResource(R.plurals.catalogue_day_minutes, trained, name, trained)
                Column(Modifier.weight(1f).semantics(mergeDescendants = true) { contentDescription = spoken }, Arrangement.spacedBy(6.dp), Alignment.CenterHorizontally) {
                    Text(if (trained != null) "$trained" else "", color = Pwo.Subtext, style = MaterialTheme.typography.labelSmall)
                    Box(Modifier.width(26.dp).height(64.dp), Alignment.BottomCenter) {
                        // A workout under a minute still shows as one.
                        Box(Modifier.fillMaxWidth().height(if (trained == null) 4.dp else maxOf(10.dp, 64.dp * (trained / most.toFloat()))).clip(MaterialTheme.shapes.extraSmall).background(if (trained == null) Pwo.Raised else Pwo.Lime))
                    }
                    Text(name.take(1).uppercase(), color = if (day == today) Pwo.Lime else Pwo.Muted, style = MaterialTheme.typography.labelMedium)
                }
            }
        }
    }
}
