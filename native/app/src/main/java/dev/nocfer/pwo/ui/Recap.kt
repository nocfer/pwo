package dev.nocfer.pwo.ui

import android.content.Intent
import android.content.res.Resources
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import dev.nocfer.pwo.R
import dev.nocfer.pwo.data.Data
import dev.nocfer.pwo.domain.*
import kotlin.random.Random

@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
fun Recap(workout: WorkoutState, data: Data?, nav: Nav, onDone: () -> Unit) {
    val app = rememberApp()
    val context = LocalContext.current
    val resources = LocalResources.current
    // Compared with every earlier Workout; this one's own Log would hide its PRs.
    val rows = remember(workout.id, data == null) { workout.recap(data?.logs.orEmpty().filter { it.id != workout.id }.prs()) }
    val prs = rows.count { it.isPR }
    // Follows the store, so it is null again once the Program is updated.
    val program = data?.programs?.find { it.id == workout.programId }
    val updated = program?.withRepsOf(workout)
    var asked by rememberSaveable(workout.id) { mutableStateOf(false) }
    val seconds = ((workout.completedAt ?: workout.startedAt) - workout.startedAt) / 1000
    androidx.activity.compose.BackHandler(onBack = onDone)
    Box(Modifier.fillMaxSize().background(Pwo.Ink)) {
        Screen("", onBack = onDone, bottomBar = {
            Row(Modifier.background(Pwo.Ink).navigationBarsPadding().padding(16.dp), Arrangement.spacedBy(8.dp)) {
                QuietButton(stringResource(R.string.share), {
                    val total = if (workout.volume > 0) "%,.0f kg".format(workout.volume) else workout.reps.takeIf { it > 0 }?.let { resources.getString(R.string.workout_reps_short, it) }
                    val text = (listOf("${workout.programName}: " + listOfNotNull(resources.minutes(seconds), resources.count(R.plurals.sets, workout.doneSets), total).joinToString()) +
                        rows.map { (if (it.isPR) "★ " else "• ") + "${it.exercise.name}: ${resources.detail(it)}" }).joinToString("\n")
                    shareText(context, text)
                }, Modifier.heightIn(min = 56.dp), Icons.Rounded.Share)
                BigButton(stringResource(R.string.done), onDone, Modifier.weight(1f))
            }
        }) {
            item {
                val grow = remember { Animatable(0f) }
                val spec = MaterialTheme.motionScheme.slowSpatialSpec<Float>()
                LaunchedEffect(Unit) { grow.animateTo(1f, spec) }
                Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp), Alignment.CenterHorizontally) {
                    Box(Modifier.size(136.dp).scale(grow.value.coerceAtLeast(0f)), Alignment.Center) {
                        Box(Modifier.fillMaxSize().rotate(grow.value * 90).clip(MaterialShapes.Cookie12Sided.toShape()).background(Pwo.Lime))
                        Icon(if (prs > 0) Icons.Rounded.EmojiEvents else Icons.Rounded.Check, null, Modifier.size(64.dp), Pwo.Ink)
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(if (prs > 0) resources.count(R.plurals.workout_new_records, prs) else stringResource(R.string.workout_finished), style = MaterialTheme.typography.headlineLarge, textAlign = TextAlign.Center)
                    Text(workout.programName, color = Pwo.Subtext, style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center)
                }
            }
            item {
                Row(Modifier.fillMaxWidth().padding(vertical = 12.dp).height(IntrinsicSize.Min), Arrangement.spacedBy(8.dp)) {
                    StatTile(Icons.Rounded.Schedule, Pwo.Cyan, resources.minutes(seconds), stringResource(R.string.workout_time), Modifier.weight(1f))
                    if (workout.volume == 0.0 && workout.reps > 0) StatTile(Icons.Rounded.Repeat, Pwo.Lime, "${workout.reps}", pluralStringResource(R.plurals.workout_total_reps, workout.reps), Modifier.weight(1f))
                    if (workout.volume > 0) StatTile(Icons.Rounded.FitnessCenter, Pwo.Lime, "%,.0f".format(workout.volume), stringResource(R.string.workout_kg_lifted), Modifier.weight(1f))
                    StatTile(Icons.Rounded.Check, Pwo.Green, "${workout.doneSets}", pluralStringResource(R.plurals.workout_sets_label, workout.doneSets), Modifier.weight(1f))
                }
            }
            item {
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    rows.forEachIndexed { i, row ->
                        GroupedRow(i, rows.size, row.exercise.name, subtitle = resources.detail(row), trailing = if (row.isPR) ({ PRBadge() }) else null)
                    }
                }
            }
        }
        if (prs > 0) Confetti()
    }
    if (updated != null && !asked) Confirm(
        stringResource(R.string.workout_update_program),
        stringResource(R.string.workout_update_program_text, program.name) + "\n\n" + program.blocks.zip(updated.blocks).withIndex().filter { (_, b) -> b.first != b.second }
            .joinToString("\n") { (i, b) -> "${workout.ofBlock(i)?.name}: ${resources.summary(b.first)} → ${resources.summary(b.second)}" },
        stringResource(R.string.workout_update),
        onConfirm = { nav.save { app.store.save(updated.copy(updatedAt = System.currentTimeMillis())) } }, onDismiss = { asked = true },
        destructive = false, dismiss = stringResource(R.string.workout_leave_program)
    )
}

/** "3 sets · top 100 kg · 1 skipped", or "top 12 reps" at bodyweight */
private fun Resources.detail(row: RecapRow): String =
    if (row.done == 0) count(R.plurals.workout_sets_skipped, row.skipped)
    else listOfNotNull(
        count(R.plurals.sets, row.done), top(row.exercise),
        if (row.skipped > 0) count(R.plurals.workout_skipped, row.skipped) else null
    ).joinToString(" · ")

@Composable
fun PRBadge() = Surface(shape = MaterialTheme.shapes.small, color = Pwo.Lime, contentColor = Pwo.Ink) {
    Text("PR", Modifier.padding(horizontal = 10.dp, vertical = 3.dp), style = MaterialTheme.typography.labelMedium)
}

@Composable
fun StatTile(icon: androidx.compose.ui.graphics.vector.ImageVector, tint: androidx.compose.ui.graphics.Color, value: String, label: String, modifier: Modifier = Modifier) =
    Surface(modifier.fillMaxHeight(), MaterialTheme.shapes.large, Pwo.Surface) {
        Column(Modifier.padding(horizontal = 8.dp, vertical = 14.dp), Arrangement.spacedBy(2.dp), Alignment.CenterHorizontally) {
            IconTile(icon, tint, 36.dp, androidx.compose.foundation.shape.CircleShape)
            Spacer(Modifier.height(4.dp))
            Text(value, style = MaterialTheme.typography.headlineSmall, maxLines = 1)
            Text(label, color = Pwo.Subtext, style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center)
        }
    }

fun shareText(context: android.content.Context, text: String) =
    context.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null))

/** One burst, then gone. Skipped entirely when the system's animations are off. */
@Composable
private fun Confetti() {
    class Piece(val x: Float, val vx: Float, val vy: Float, val spin: Float, val size: Float, val color: androidx.compose.ui.graphics.Color)
    val colors = listOf(Pwo.Lime, Pwo.Cyan, Pwo.Amber, Pwo.Green)
    val pieces = remember { List(70) { Piece(Random.nextFloat(), Random.nextFloat() - 0.5f, 0.5f + Random.nextFloat() * 0.9f, Random.nextFloat() * 900, 5 + Random.nextFloat() * 6, colors.random()) } }
    val time = remember { Animatable(0f) }
    LaunchedEffect(Unit) { time.animateTo(1f, tween(2600, easing = LinearEasing)) }
    if (time.value < 1f) Canvas(Modifier.fillMaxSize()) {
        val t = time.value
        pieces.forEach {
            val at = Offset((it.x + it.vx * t * 0.4f) * size.width, (-0.1f + it.vy * t * (0.4f + t)) * size.height)
            rotate(it.spin * t, at) { drawRect(it.color, at, Size(it.size.dp.toPx(), it.size.dp.toPx() * 0.5f), alpha = (1 - t) * 0.9f) }
        }
    }
}
