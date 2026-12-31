package dev.nocfer.pwo.ui

import androidx.compose.animation.*
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.repeatOnLifecycle
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.scene.Scene
import androidx.navigation3.ui.NavDisplay
import androidx.navigationevent.NavigationEvent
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

private val isTab = mapOf<String, Any>("tab" to true)
private val AnimatedContentTransitionScope<Scene<NavKey>>.betweenTabs get() = listOf(initialState, targetState).all { "tab" in it.entries.last().metadata }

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
            catch (e: Exception) { android.util.Log.w("PWO", e); say(Message(R.string.something_went_wrong)) }
            finally { onEnd() }
        }
    }
}

@Composable
fun rememberData(): Data? = rememberApp().data.collectAsStateWithLifecycle().value

@Composable
fun rememberWorkout(): WorkoutState? = rememberApp().workout.state.collectAsStateWithLifecycle().value

/** The time now, refreshed on every multiple of [everyMs]. Stands still while the screen is off or covered. */
@Composable
fun rememberNow(everyMs: Long, anchor: Long = 0): Long {
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    val now by produceState(System.currentTimeMillis(), lifecycle, everyMs, anchor) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                value = System.currentTimeMillis()
                delay(everyMs - Math.floorMod(System.currentTimeMillis() - anchor, everyMs))
            }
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
    // The last tab and its bar's height stay as they were while a screen covers them, so nothing moves on the way there and back.
    var tab by remember { mutableStateOf<NavKey?>(Home) }
    if (onTab) tab = current
    var barHeight by remember { mutableStateOf(0.dp) }
    val effects = MaterialTheme.motionScheme.defaultEffectsSpec<Float>()
    val spatial = MaterialTheme.motionScheme.defaultSpatialSpec<androidx.compose.ui.unit.IntOffset>()

    Scaffold(
        // Every screen paints its own background, for the fades between them.
        containerColor = Color.Transparent, contentColor = Pwo.Text,
        contentWindowInsets = WindowInsets(0),
        snackbarHost = { SnackbarHost(snackbar, if (onTab) Modifier else Modifier.navigationBarsPadding().padding(bottom = 72.dp)) },
        bottomBar = {
            AnimatedVisibility(onTab, enter = slideInVertically(spatial) { it }, exit = slideOutVertically(spatial) { it }) {
                Column {
                    // Home already leads with it, so there it only adds the countdown.
                    AnimatedVisibility(workout != null && (tab != Home || workout.rest != null), enter = slideInVertically(spatial) { it } + fadeIn(effects)) { workout?.let { ActiveWorkoutBar(it) { nav.open(Workout) } } }
                    ShortNavigationBar(containerColor = Pwo.Surface) {
                        tabs.forEach { (key, label, icon) ->
                            ShortNavigationBarItem(tab == key, { nav.tab(key) }, { Icon(icon, null) }, { Text(stringResource(label)) })
                        }
                    }
                }
            }
        }
    ) { padding ->
        if (onTab) barHeight = padding.calculateBottomPadding()
        // Only the tabs make room for the bar; it slides away over the other screens. A tab on its way out keeps the room it had.
        val aboveBar: @Composable (NavKey, @Composable () -> Unit) -> Unit = { key, screen ->
            var height by remember { mutableStateOf(barHeight) }
            if (tab == key) height = barHeight
            val room = PaddingValues(bottom = height)
            Box(Modifier.padding(room).consumeWindowInsets(room)) { screen() }
        }
        NavDisplay(
            backStack = stack,
            onBack = { nav.back() },
            // The tabs are side by side, not one inside another, so between them nothing slides.
            transitionSpec = { (if (betweenTabs) fadeIn(effects) else slideInHorizontally(spatial) { it / 8 } + fadeIn(effects)) togetherWith fadeOut(effects) },
            popTransitionSpec = { fadeIn(effects) togetherWith (if (betweenTabs) fadeOut(effects) else slideOutHorizontally(spatial) { it / 8 } + fadeOut(effects)) },
            // The finger can hold this one anywhere, so it never shows two screens through each other.
            predictivePopTransitionSpec = { edge ->
                EnterTransition.None togetherWith slideOutHorizontally(tween(300, easing = LinearEasing)) { if (edge == NavigationEvent.EDGE_RIGHT) -it else it }
            },
            entryProvider = entryProvider {
                entry<Home>(metadata = isTab) { aboveBar(it) { HomeScreen(nav) } }
                entry<Library>(metadata = isTab) { aboveBar(it) { LibraryScreen(nav) } }
                entry<Statistics>(metadata = isTab) { aboveBar(it) { StatisticsScreen() } }
                entry<Profile>(metadata = isTab) { aboveBar(it) { ProfileScreen(nav) } }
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
