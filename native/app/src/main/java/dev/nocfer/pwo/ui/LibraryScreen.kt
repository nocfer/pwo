package dev.nocfer.pwo.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.combinedClickable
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import dev.nocfer.pwo.domain.*

private val idSet = listSaver<Set<String>, String>({ it.toList() }, { it.toSet() })

@OptIn(ExperimentalMaterial3ExpressiveApi::class)
@Composable
fun LibraryScreen(nav: Nav) {
    val app = rememberApp()
    val data = rememberData()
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
        if (selected.isEmpty()) "Library" else "${selected.size} selected",
        actions = {
            if (selected.isNotEmpty()) {
                IconButton({ selected = emptySet() }) { Icon(Icons.Rounded.Close, "Clear selection") }
                IconButton({ deleting = true }) { Icon(Icons.Rounded.Delete, "Delete selected", tint = Pwo.Rose) }
            }
        },
        floating = {
            if (selected.isEmpty()) FloatingActionButtonMenu(adding, button = {
                ToggleFloatingActionButton(adding, { adding = it; haptics.tick() }, containerColor = { Pwo.Lime }) {
                    Icon(if (checkedProgress > 0.5f) Icons.Rounded.Close else Icons.Rounded.Add, if (adding) "Close" else "Add", tint = Pwo.Ink)
                }
            }) {
                FloatingActionButtonMenuItem({ adding = false; nav.open(ProgramEdit()) }, { Text("New program") }, { Icon(Icons.Rounded.ListAlt, null) })
                FloatingActionButtonMenuItem({ adding = false; nav.open(CatalogueList) }, { Text("Exercise catalogue") }, { Icon(Icons.Rounded.TravelExplore, null) })
                FloatingActionButtonMenuItem({ adding = false; nav.open(ExerciseEdit()) }, { Text("New exercise") }, { Icon(Icons.Rounded.FitnessCenter, null) })
                FloatingActionButtonMenuItem({ adding = false; scan() }, { Text("Scan a program") }, { Icon(Icons.Rounded.QrCodeScanner, null) })
            }
        },
        spacing = 3.dp
    ) {
        item {
            Column(Modifier.padding(bottom = 9.dp), Arrangement.spacedBy(12.dp)) {
                Choice(listOf(false to "Programs", true to "Exercises"), showExercises) { showExercises = it; selected = emptySet() }
                SearchField(query, if (showExercises) "Search exercises" else "Search programs") { query = it }
                if (showExercises) CategoryFilter(category) { category = it }
            }
        }
        if (data == null) return@Screen
        fun matches(name: String) = name.contains(query.trim(), ignoreCase = true)
        if (showExercises) {
            if (data.exercises.isNotEmpty()) item {
                GroupedRow(0, 1, "Exercise catalogue", Modifier.padding(bottom = 9.dp), "Over 5,000 to add, with instructions", { nav.open(CatalogueList) },
                    { IconTile(Icons.Rounded.TravelExplore, Pwo.Lime) }, { Icon(Icons.Rounded.ChevronRight, null, tint = Pwo.Muted) })
            }
            val shown = data.exercises.filter { matches(it.name) && (category == null || it.category == category) }
            if (shown.isEmpty()) item {
                if (data.exercises.isEmpty()) Empty(Icons.Rounded.FitnessCenter, "No exercises yet", "Pick the lifts you do from the catalogue, or make your own.", "Browse the catalogue") { nav.open(CatalogueList) }
                else Empty(Icons.Rounded.SearchOff, "Nothing matches", "Try another name or category.")
            }
            itemsIndexed(shown, key = { _, e -> e.id }) { i, e ->
                SelectableRow(i, shown.size, e.name, e.category?.name ?: "No category", e.id in selected, selected.isNotEmpty(), Modifier.animateItem(), { toggle(e.id) }, { nav.open(ExerciseEdit(e.id)) }) { ExerciseTile(e) }
            }
        } else {
            val shown = data.programs.filter { matches(it.name) }
            if (shown.isEmpty()) item {
                if (data.programs.isEmpty()) Empty(Icons.Rounded.ListAlt, "No programs yet", "A program is a list of exercises with their sets and rest.", "New program") { nav.open(ProgramEdit()) }
                else Empty(Icons.Rounded.SearchOff, "Nothing matches", "Try another name.")
            }
            itemsIndexed(shown, key = { _, p -> p.id }) { i, p ->
                SelectableRow(i, shown.size, p.name, "${count(p.blocks.size, "exercise")} · about ${p.estimatedMinutes()} min", p.id in selected, selected.isNotEmpty(), Modifier.animateItem(), { toggle(p.id) }, { nav.open(ProgramDetail(p.id)) }) { IconTile(Icons.Rounded.ListAlt, Pwo.Lime) }
            }
        }
        item { Spacer(Modifier.height(72.dp)) }
    }

    if (deleting) Confirm("Delete ${count(selected.size, if (showExercises) "exercise" else "program")}?", "This can't be undone. Your workout history is kept.", "Delete", onDismiss = { deleting = false }, onConfirm = {
        val ids = selected
        nav.save({ selected = emptySet() }) { if (showExercises) app.store.deleteExercises(ids) else app.store.deletePrograms(ids) }
    })
}

@Composable
private fun SelectableRow(i: Int, n: Int, title: String, subtitle: String, selected: Boolean, selecting: Boolean, modifier: Modifier, onToggle: () -> Unit, onOpen: () -> Unit, tile: @Composable () -> Unit) {
    Surface(modifier.clip(groupedShape(i, n)).combinedClickable(onLongClickLabel = "Select", onLongClick = onToggle, onClick = if (selecting) onToggle else onOpen), color = if (selected) Pwo.LimeTint else Pwo.Surface) {
        Row(Modifier.fillMaxWidth().heightIn(min = 68.dp).padding(horizontal = 16.dp, vertical = 10.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
            tile()
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(subtitle, color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall)
            }
            if (selecting) Checkbox(selected, null) else Icon(Icons.Rounded.ChevronRight, null, tint = Pwo.Muted)
        }
    }
}

@Composable
fun ExerciseTile(e: Exercise) = if (e.media != null) MediaThumbnail(e.media, 40.dp) else IconTile(exerciseIcon(e.icon), e.category.color)

@Composable
fun SearchField(query: String, placeholder: String, onChange: (String) -> Unit) = TextField(
    query, onChange, Modifier.fillMaxWidth(), singleLine = true, shape = androidx.compose.foundation.shape.CircleShape,
    placeholder = { Text(placeholder) }, leadingIcon = { Icon(Icons.Rounded.Search, null) },
    trailingIcon = if (query.isEmpty()) null else ({ IconButton({ onChange("") }) { Icon(Icons.Rounded.Close, "Clear search") } }),
    colors = TextFieldDefaults.colors(focusedContainerColor = Pwo.Surface, unfocusedContainerColor = Pwo.Surface, focusedIndicatorColor = androidx.compose.ui.graphics.Color.Transparent, unfocusedIndicatorColor = androidx.compose.ui.graphics.Color.Transparent)
)

@Composable
fun CategoryFilter(selected: Category?, onSelect: (Category?) -> Unit) = LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    items(listOf(null) + Category.entries) { c -> FilterChip(c == selected, { onSelect(c) }, { Text(c?.name ?: "All") }) }
}

@Composable
fun ProgramDetailScreen(id: String, nav: Nav) {
    val app = rememberApp()
    val data = rememberData()
    val workout = rememberWorkout()
    val program = data?.programs?.find { it.id == id }
    LaunchedEffect(data != null && program == null) { if (data != null && program == null) nav.back() }
    var menu by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf(false) }
    if (data == null || program == null) return

    Screen(
        program.name, onBack = nav::back,
        actions = {
            IconButton({ nav.open(ProgramEdit(id)) }) { Icon(Icons.Rounded.Edit, "Edit") }
            IconButton({ menu = true }) { Icon(Icons.Rounded.MoreVert, "More") }
            DropdownMenu(menu, { menu = false }) {
                DropdownMenuItem({ Text("Share as QR code") }, { menu = false; nav.open(ProgramShare(id)) }, leadingIcon = { Icon(Icons.Rounded.QrCode, null) })
                DropdownMenuItem({ Text("Delete", color = Pwo.Rose) }, { menu = false; deleting = true }, leadingIcon = { Icon(Icons.Rounded.Delete, null, tint = Pwo.Rose) })
            }
        },
        bottomBar = {
            BigButton(if (workout == null) "Start workout" else "Resume workout", { if (workout == null) nav.start(program, data) else nav.open(Workout) }, Modifier.fillMaxWidth().navigationBarsPadding().padding(16.dp), Icons.Rounded.PlayArrow)
        }
    ) {
        program.description?.takeIf { it.isNotBlank() }?.let { item { Text(it, color = Pwo.Subtext, style = MaterialTheme.typography.bodyLarge) } }
        item {
            val last = data.logs.filter { it.programId == id }.maxOfOrNull { it.completedAt }
            Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), Arrangement.spacedBy(8.dp)) {
                StatTile(Icons.Rounded.FitnessCenter, Pwo.Lime, "${program.blocks.sumOf { it.setCount }}", "sets", Modifier.weight(1f))
                StatTile(Icons.Rounded.Schedule, Pwo.Cyan, "~${program.estimatedMinutes()}", "minutes", Modifier.weight(1f))
                StatTile(Icons.Rounded.History, Pwo.Amber, last?.let { shortDate(it) } ?: "–", "last done", Modifier.weight(1f))
            }
        }
        item { ProgramBlocks(program, data.exerciseById) }
    }
    if (deleting) Confirm("Delete ${program.name}?", "This can't be undone. Your workout history is kept.", "Delete", onDismiss = { deleting = false }, onConfirm = { nav.save { app.store.deletePrograms(setOf(id)) } })
}

fun shortDate(at: Long): String = java.time.format.DateTimeFormatter.ofPattern("MMM d").format(at.toLocalDate(java.time.ZoneId.systemDefault()))

/** What a Program asks for, in order; used by its own screen and the import preview. */
@Composable
fun ProgramBlocks(program: Program, exercises: Map<String, Exercise>) = Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
    fun rest(b: Block) = b.restBetweenSets?.let { r -> if (r.varies) "rest varies" else "${formatClock(r[0] * 1000L)} rest" }
    val warm = program.initialWarmup
    val n = program.blocks.size + if (warm != null) 1 else 0
    if (warm != null) GroupedRow(0, n, "Warm-up", subtitle = formatClock(warm.seconds * 1000L), leading = { IconTile(Icons.Rounded.LocalFireDepartment, Pwo.Amber) })
    program.blocks.forEachIndexed { i, b ->
        val e = exercises[b.exerciseId]
        GroupedRow(i + n - program.blocks.size, n, e?.name ?: b.exerciseName ?: "Unknown exercise",
            subtitle = listOfNotNull(b.summary(), rest(b), b.note).joinToString(" · "),
            leading = { if (e != null) ExerciseTile(e) else IconTile(Icons.Rounded.FitnessCenter, Pwo.Lime) })
    }
    program.defaultRestBetweenExercises?.let { Text("${formatClock(it * 1000L)} rest between exercises", Modifier.padding(start = 4.dp, top = 8.dp), color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall) }
}
