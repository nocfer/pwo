package dev.nocfer.pwo.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import dev.nocfer.pwo.R
import dev.nocfer.pwo.domain.*

private val idSet = listSaver<Set<String>, String>({ it.toList() }, { it.toSet() })

@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
fun LibraryScreen(nav: Nav) {
    val app = rememberApp()
    val data = rememberData()
    val res = LocalResources.current
    val haptics = rememberHaptics()
    val scan = rememberScanner(nav)
    var showExercises by rememberSaveable { mutableStateOf(false) }
    var query by rememberSaveable { mutableStateOf("") }
    var category by rememberSaveable { mutableStateOf<Category?>(null) }
    var selected by rememberSaveable(stateSaver = idSet) { mutableStateOf(emptySet()) }
    var deleting by rememberSaveable { mutableStateOf(false) }
    var adding by rememberSaveable { mutableStateOf(false) }
    BackHandler(selected.isNotEmpty()) { selected = emptySet() }
    BackHandler(adding) { adding = false }
    fun toggle(id: String) { haptics.tick(); selected = if (id in selected) selected - id else selected + id }

    Screen(
        if (selected.isEmpty()) stringResource(R.string.library_title) else pluralStringResource(R.plurals.library_selected, selected.size, selected.size),
        actions = {
            if (selected.isNotEmpty()) {
                IconButton({ selected = emptySet() }) { Icon(Icons.Rounded.Close, stringResource(R.string.library_clear_selection)) }
                IconButton({ deleting = true }) { Icon(Icons.Rounded.Delete, stringResource(R.string.library_delete_selected), tint = Pwo.Rose) }
            }
        },
        floating = {
            if (selected.isEmpty()) FloatingActionButtonMenu(adding, button = {
                ToggleFloatingActionButton(adding, { adding = it; haptics.tick() }, containerColor = { Pwo.Lime }) {
                    Icon(if (checkedProgress > 0.5f) Icons.Rounded.Close else Icons.Rounded.Add, if (adding) stringResource(R.string.close) else stringResource(R.string.library_add), tint = Pwo.Ink)
                }
            }) {
                FloatingActionButtonMenuItem({ adding = false; nav.open(ProgramEdit()) }, { Text(stringResource(R.string.library_new_program)) }, { Icon(Icons.Rounded.ListAlt, null) })
                FloatingActionButtonMenuItem({ adding = false; nav.open(CatalogueList) }, { Text(stringResource(R.string.library_catalogue)) }, { Icon(Icons.Rounded.TravelExplore, null) })
                FloatingActionButtonMenuItem({ adding = false; nav.open(ExerciseEdit()) }, { Text(stringResource(R.string.library_new_exercise)) }, { Icon(Icons.Rounded.FitnessCenter, null) })
                FloatingActionButtonMenuItem({ adding = false; scan() }, { Text(stringResource(R.string.library_scan_program)) }, { Icon(Icons.Rounded.QrCodeScanner, null) })
            }
        },
        spacing = 3.dp
    ) {
        item {
            Column(Modifier.padding(bottom = 9.dp), Arrangement.spacedBy(12.dp)) {
                Choice(listOf(false to stringResource(R.string.library_programs), true to stringResource(R.string.library_exercises)), showExercises) { showExercises = it; selected = emptySet() }
                SearchField(query, if (showExercises) stringResource(R.string.library_search_exercises) else stringResource(R.string.library_search_programs)) { query = it }
                if (showExercises) CategoryFilter(category) { category = it }
            }
        }
        if (data == null) return@Screen
        fun matches(name: String) = name.contains(query.trim(), ignoreCase = true)
        if (showExercises) {
            if (data.exercises.isNotEmpty()) item {
                GroupedRow(0, 1, stringResource(R.string.library_catalogue), Modifier.padding(bottom = 9.dp), stringResource(R.string.library_catalogue_hint), { nav.open(CatalogueList) },
                    { IconTile(Icons.Rounded.TravelExplore, Pwo.Lime) }, { Icon(Icons.Rounded.ChevronRight, null, tint = Pwo.Muted) })
            }
            val shown = data.exercises.filter { matches(it.name) && (category == null || it.category == category) }
            if (shown.isEmpty()) item {
                if (data.exercises.isEmpty()) Empty(Icons.Rounded.FitnessCenter, stringResource(R.string.library_no_exercises), stringResource(R.string.library_no_exercises_hint), stringResource(R.string.library_browse_catalogue)) { nav.open(CatalogueList) }
                else Empty(Icons.Rounded.SearchOff, stringResource(R.string.library_nothing_matches), stringResource(R.string.library_try_name_or_category))
            }
            itemsIndexed(shown, key = { _, e -> e.id }) { i, e ->
                SelectableRow(i, shown.size, e.name, stringResource(e.category?.label ?: R.string.library_no_category), e.id in selected, selected.isNotEmpty(), Modifier.animateItem(), { toggle(e.id) }, { nav.open(ExerciseEdit(e.id)) }) { ExerciseTile(e) }
            }
        } else {
            val shown = data.programs.filter { matches(it.name) }
            if (shown.isEmpty()) item {
                if (data.programs.isEmpty()) Empty(Icons.Rounded.ListAlt, stringResource(R.string.library_no_programs), stringResource(R.string.library_no_programs_hint), stringResource(R.string.library_new_program)) { nav.open(ProgramEdit()) }
                else Empty(Icons.Rounded.SearchOff, stringResource(R.string.library_nothing_matches), stringResource(R.string.library_try_name))
            }
            itemsIndexed(shown, key = { _, p -> p.id }) { i, p ->
                SelectableRow(i, shown.size, p.name, res.size(p), p.id in selected, selected.isNotEmpty(), Modifier.animateItem(), { toggle(p.id) }, { nav.open(ProgramDetail(p.id)) }) { IconTile(Icons.Rounded.ListAlt, Pwo.Lime) }
            }
        }
        item { Spacer(Modifier.height(72.dp)) }
    }

    if (deleting) Confirm(stringResource(R.string.library_delete_named, res.count(if (showExercises) R.plurals.exercises else R.plurals.programs, selected.size)), stringResource(R.string.library_delete_hint), stringResource(R.string.delete), onDismiss = { deleting = false }, onConfirm = {
        val ids = selected
        nav.save({ selected = emptySet() }) { if (showExercises) app.store.deleteExercises(ids) else app.store.deletePrograms(ids) }
    })
}

@Composable
private fun SelectableRow(i: Int, n: Int, title: String, subtitle: String, selected: Boolean, selecting: Boolean, modifier: Modifier, onToggle: () -> Unit, onOpen: () -> Unit, tile: @Composable () -> Unit) =
    GroupedRow(i, n, title, modifier, subtitle, if (selecting) onToggle else onOpen, tile,
        { if (selecting) Checkbox(selected, null) else Icon(Icons.Rounded.ChevronRight, null, tint = Pwo.Muted) }, selected, onToggle)

@Composable
fun ExerciseTile(e: Exercise) = if (e.media != null) MediaThumbnail(e.media, 40.dp) else IconTile(exerciseIcon(e.icon), e.category.color)

@Composable
fun SearchField(query: String, placeholder: String, onChange: (String) -> Unit) = TextField(
    query, onChange, Modifier.fillMaxWidth(), singleLine = true, shape = androidx.compose.foundation.shape.CircleShape,
    placeholder = { Text(placeholder) }, leadingIcon = { Icon(Icons.Rounded.Search, null) },
    trailingIcon = if (query.isEmpty()) null else ({ IconButton({ onChange("") }) { Icon(Icons.Rounded.Close, stringResource(R.string.library_clear_search)) } }),
    colors = TextFieldDefaults.colors(focusedContainerColor = Pwo.Surface, unfocusedContainerColor = Pwo.Surface, focusedIndicatorColor = androidx.compose.ui.graphics.Color.Transparent, unfocusedIndicatorColor = androidx.compose.ui.graphics.Color.Transparent)
)

@Composable
fun CategoryFilter(selected: Category?, onSelect: (Category?) -> Unit) = LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    items(listOf(null) + Category.entries) { c -> FilterChip(c == selected, { onSelect(c) }, { Text(stringResource(c?.label ?: R.string.library_all)) }) }
}

@Composable
fun ProgramDetailScreen(id: String, nav: Nav) {
    val app = rememberApp()
    val data = rememberData()
    val workout = rememberWorkout()
    val found = data?.programs?.find { it.id == id }
    LaunchedEffect(data != null && found == null) { if (data != null && found == null) nav.back() }
    // A deleted Program stays drawn while the screen leaves.
    var last by remember { mutableStateOf(found) }
    if (found != null) last = found
    val program = last
    var menu by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf(false) }
    if (data == null || program == null) return

    Screen(
        program.name, onBack = nav::back,
        actions = {
            IconButton({ nav.open(ProgramEdit(id)) }) { Icon(Icons.Rounded.Edit, stringResource(R.string.edit)) }
            IconButton({ menu = true }) { Icon(Icons.Rounded.MoreVert, stringResource(R.string.more)) }
            DropdownMenu(menu, { menu = false }) {
                DropdownMenuItem({ Text(stringResource(R.string.library_share_qr)) }, { menu = false; nav.open(ProgramShare(id)) }, leadingIcon = { Icon(Icons.Rounded.QrCode, null) })
                DropdownMenuItem({ Text(stringResource(R.string.delete), color = Pwo.Rose) }, { menu = false; deleting = true }, leadingIcon = { Icon(Icons.Rounded.Delete, null, tint = Pwo.Rose) })
            }
        },
        bottomBar = {
            BigButton(if (workout == null) stringResource(R.string.library_start_workout) else stringResource(R.string.library_resume_workout), { if (workout == null) nav.start(program, data) else nav.open(Workout) }, Modifier.fillMaxWidth().navigationBarsPadding().padding(16.dp), Icons.Rounded.PlayArrow)
        }
    ) {
        program.description?.takeIf { it.isNotBlank() }?.let { item { Text(it, color = Pwo.Subtext, style = MaterialTheme.typography.bodyLarge) } }
        item {
            val last = data.logs.filter { it.programId == id }.maxOfOrNull { it.completedAt }
            Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), Arrangement.spacedBy(8.dp)) {
                StatTile(Icons.Rounded.FitnessCenter, Pwo.Lime, "${program.blocks.sumOf { it.setCount }}", stringResource(R.string.library_stat_sets), Modifier.weight(1f))
                StatTile(Icons.Rounded.Schedule, Pwo.Cyan, "~${program.estimatedMinutes()}", stringResource(R.string.library_stat_minutes), Modifier.weight(1f))
                StatTile(Icons.Rounded.History, Pwo.Amber, last?.let { shortDate(it) } ?: "–", stringResource(R.string.library_stat_last_done), Modifier.weight(1f))
            }
        }
        item { ProgramBlocks(program, data.exerciseById) }
    }
    if (deleting) Confirm(stringResource(R.string.library_delete_named, program.name), stringResource(R.string.library_delete_hint), stringResource(R.string.delete), onDismiss = { deleting = false }, onConfirm = { nav.save { app.store.deletePrograms(setOf(id)) } })
}

fun shortDate(at: Long): String = dateFormat("MMMd").format(at.toLocalDate(java.time.ZoneId.systemDefault()))

/** What a Program asks for, in order; used by its own screen and the import preview. */
@Composable
fun ProgramBlocks(program: Program, exercises: Map<String, Exercise>) = Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
    val res = LocalResources.current
    fun rest(b: Block) = b.restBetweenSets?.let { r -> if (r.varies) res.getString(R.string.rest_varies) else res.getString(R.string.rest_length, formatClock(r[0] * 1000L)) }
    val warm = program.initialWarmup
    val n = program.blocks.size + if (warm != null) 1 else 0
    if (warm != null) GroupedRow(0, n, stringResource(R.string.library_warmup), subtitle = formatClock(warm.seconds * 1000L), leading = { IconTile(Icons.Rounded.LocalFireDepartment, Pwo.Amber) })
    program.blocks.forEachIndexed { i, b ->
        val e = exercises[b.exerciseId]
        GroupedRow(i + n - program.blocks.size, n, e?.name ?: b.exerciseName ?: stringResource(R.string.library_unknown_exercise),
            subtitle = listOfNotNull(res.summary(b), if (program.usesRestOf(b)) rest(b) else null, b.note).joinToString(" · "),
            leading = { if (e != null) ExerciseTile(e) else IconTile(Icons.Rounded.FitnessCenter, Pwo.Lime) })
    }
    program.defaultRestBetweenExercises?.let { Text(stringResource(R.string.library_rest_between_length, formatClock(it * 1000L)), Modifier.padding(start = 4.dp, top = 8.dp), color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall) }
}
