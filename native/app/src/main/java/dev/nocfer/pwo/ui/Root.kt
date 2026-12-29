package dev.nocfer.pwo.ui

import androidx.compose.animation.*
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.ui.NavDisplay
import dev.nocfer.pwo.R
import dev.nocfer.pwo.data.Data
import dev.nocfer.pwo.domain.*
import dev.nocfer.pwo.workout.nextUp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable

@Serializable data object Home : NavKey
@Serializable data object Library : NavKey
@Serializable data object Statistics : NavKey
@Serializable data object Profile : NavKey
@Serializable data object Workout : NavKey
@Serializable data class ProgramDetail(val id: String) : NavKey
@Serializable data class ProgramEdit(val id: String? = null) : NavKey
@Serializable data class ExerciseEdit(val id: String? = null) : NavKey
@Serializable data object CatalogueList : NavKey
@Serializable data class CatalogueDetail(val exerciseId: String) : NavKey
@Serializable data object CatalogueLicences : NavKey
@Serializable data class ProgramShare(val id: String) : NavKey
@Serializable data class ProgramImport(val code: String) : NavKey

private val tabs = listOf<Triple<NavKey, Int, ImageVector>>(
    Triple(Home, R.string.workout_tab_home, Icons.Rounded.Home), Triple(Library, R.string.workout_tab_library, Icons.AutoMirrored.Rounded.LibraryBooks),
    Triple(Statistics, R.string.workout_tab_statistics, Icons.Rounded.BarChart), Triple(Profile, R.string.workout_tab_profile, Icons.Rounded.Person)
)

/** What screens can do beyond themselves. */
class Nav(private val stack: MutableList<NavKey>, private val message: (String) -> Unit, private val app: dev.nocfer.pwo.App) {
    fun back() { if (stack.size > 1) stack.removeAt(stack.lastIndex) }
    /** Closes [key] if it's still showing: a screen on its way out must not take the next one with it. */
    fun close(key: NavKey) { if (stack.lastOrNull() == key) back() }
    /** Goes back to [key] if it is already open further down: a notification opens the Workout from any screen. */
    fun open(key: NavKey) {
        val at = stack.indexOf(key)
        if (at < 0) stack.add(key) else while (stack.lastIndex > at) stack.removeAt(stack.lastIndex)
    }
    /** Back from a tab goes Home first, then out. */
    fun tab(key: NavKey) { stack.clear(); stack.add(Home); if (key != Home) stack.add(key) }
    fun replace(key: NavKey) { stack[stack.lastIndex] = key }
    fun say(text: String) = message(text)
    fun say(text: Message) = message(text.text(app.resources))

    /** Starts [program], unless a Workout is already going: then opens that, so it can't be lost. */
    fun start(program: Program, data: Data) {
        if (app.workout.state.value == null) {
            app.workout.closeRecap()
            app.workout.start(startWorkout(program, data.names, data.prefill, System.currentTimeMillis()))
        } else say(Message(R.string.workout_finish_first))
        open(Workout)
    }

    /** Runs a write that outlives the screen, showing why if it's refused. [onEnd] runs either way. */
    fun save(done: () -> Unit = {}, onEnd: () -> Unit = {}, write: suspend () -> Unit) {
        app.scope.launch {
            try { write(); done() }
            catch (e: CancellationException) { throw e }
            catch (e: UserError) { say(e.text) }
            catch (e: Exception) { say(e.message ?: app.getString(dev.nocfer.pwo.R.string.something_went_wrong)) }
            finally { onEnd() }
        }
    }
}

@Composable
fun rememberData(): Data? = rememberApp().data.collectAsStateWithLifecycle().value

@Composable
fun rememberWorkout(): WorkoutState? = rememberApp().workout.state.collectAsStateWithLifecycle().value

/** The time now, refreshed on every multiple of [everyMs]. */
@Composable
fun rememberNow(everyMs: Long, anchor: Long = 0): Long {
    val now by produceState(System.currentTimeMillis(), everyMs, anchor) {
        while (true) {
            delay(everyMs - Math.floorMod(System.currentTimeMillis() - anchor, everyMs))
            value = System.currentTimeMillis()
        }
    }
    return now
}

@Composable
fun Root(openWorkout: Boolean, onOpened: () -> Unit) {
    val app = rememberApp()
    val stack = rememberNavBackStack(Home)
    val snackbar = remember { SnackbarHostState() }
    val nav = remember(stack) {
        Nav(stack, { text -> app.scope.launch { snackbar.currentSnackbarData?.dismiss(); snackbar.showSnackbar(text) } }, app)
    }
    val workout = rememberWorkout()
    LaunchedEffect(openWorkout) {
        if (openWorkout) { app.workout.load().join(); if (app.workout.state.value != null || app.workout.finished.value != null) nav.open(Workout); onOpened() }
    }
    val current = stack.lastOrNull()
    val onTab = tabs.any { it.first == current }
    val effects = MaterialTheme.motionScheme.defaultEffectsSpec<Float>()
    val spatial = MaterialTheme.motionScheme.defaultSpatialSpec<androidx.compose.ui.unit.IntOffset>()

    Scaffold(
        contentWindowInsets = WindowInsets(0),
        snackbarHost = { SnackbarHost(snackbar, if (onTab) Modifier else Modifier.navigationBarsPadding().padding(bottom = 72.dp)) },
        bottomBar = {
            AnimatedVisibility(onTab, enter = expandVertically() + fadeIn(), exit = shrinkVertically() + fadeOut()) {
                Column {
                    // Home already leads with it, so there it only adds the countdown.
                    AnimatedVisibility(workout != null && (current != Home || workout.rest != null)) { workout?.let { ActiveWorkoutBar(it) { nav.open(Workout) } } }
                    ShortNavigationBar(containerColor = Pwo.Surface) {
                        tabs.forEach { (key, label, icon) ->
                            ShortNavigationBarItem(current == key, { nav.tab(key) }, { Icon(icon, null) }, { Text(stringResource(label)) })
                        }
                    }
                }
            }
        }
    ) { padding ->
        NavDisplay(
            backStack = stack,
            modifier = Modifier.padding(padding).consumeWindowInsets(padding),
            onBack = { nav.back() },
            transitionSpec = { (slideInHorizontally(spatial) { it / 8 } + fadeIn(effects)) togetherWith fadeOut(effects) },
            popTransitionSpec = { fadeIn(effects) togetherWith (slideOutHorizontally(spatial) { it / 8 } + fadeOut(effects)) },
            entryProvider = entryProvider {
                entry<Home> { HomeScreen(nav) }
                entry<Library> { LibraryScreen(nav) }
                entry<Statistics> { StatisticsScreen() }
                entry<Profile> { ProfileScreen(nav) }
                entry<Workout> { WorkoutScreen(nav) }
                entry<ProgramDetail> { ProgramDetailScreen(it.id, nav) }
                entry<ProgramEdit> { ProgramEditor(it.id, nav) }
                entry<ExerciseEdit> { ExerciseEditor(it.id, nav) }
                entry<CatalogueList> { CatalogueScreen(nav) }
                entry<CatalogueDetail> { CatalogueDetailScreen(it.exerciseId, nav) }
                entry<CatalogueLicences> { CatalogueLicencesScreen(nav) }
                entry<ProgramShare> { ProgramShareScreen(it.id, nav) }
                entry<ProgramImport> { ProgramImportScreen(it.code, nav) }
            }
        )
    }
}

/** The Workout in progress, one tap away from every tab. */
@Composable
private fun ActiveWorkoutBar(workout: WorkoutState, onClick: () -> Unit) {
    val rest = workout.rest
    Surface(onClick, Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp), shape = MaterialTheme.shapes.large, color = if (rest != null) Pwo.CyanTint else Pwo.LimeTint) {
        Row(Modifier.padding(horizontal = 16.dp, vertical = 10.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(when {
                    rest == null -> workout.programName
                    rest.isWarmup -> stringResource(if (rest.isPaused) R.string.workout_warmup_paused else R.string.workout_warmup)
                    else -> stringResource(if (rest.isPaused) R.string.workout_resting_paused else R.string.workout_resting)
                }, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(workout.nextUp(LocalResources.current), color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            val now = rememberNow(1000, rest?.endsAt ?: workout.startedAt)
            Text(if (rest != null) formatCountdown(rest.leftMs(now)) else formatClock(now - workout.startedAt), color = if (rest != null) Pwo.Cyan else Pwo.Lime, style = Numerals)
        }
    }
}
