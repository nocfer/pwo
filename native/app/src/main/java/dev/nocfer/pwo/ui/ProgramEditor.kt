package dev.nocfer.pwo.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import dev.nocfer.pwo.R
import dev.nocfer.pwo.data.Data
import dev.nocfer.pwo.domain.*

private val programSaver = Saver<MutableState<Program>, String>({ json.encodeToString(Program.serializer(), it.value) }, { mutableStateOf(json.decodeFromString(Program.serializer(), it)) })

@Composable
fun ProgramEditor(id: String?, nav: Nav) {
    val data = rememberData() ?: return
    val original = remember(id) { data.programs.find { it.id == id } ?: Program(name = "", blocks = emptyList()) }
    ProgramEditor(original, data, nav)
}

@Composable
private fun ProgramEditor(original: Program, data: Data, nav: Nav) {
    val app = rememberApp()
    val res = LocalResources.current
    var draft by rememberSaveable(saver = programSaver) { mutableStateOf(original) }
    /** One for each Block, because the same Exercise can be in a Program twice. */
    var keys by rememberSaveable { mutableStateOf(List(original.blocks.size) { it }) }
    var open by rememberSaveable { mutableIntStateOf(-1) }
    // A new Program starts from its Exercises; the form waits behind.
    var picking by rememberSaveable { mutableStateOf(original.id.isEmpty()) }
    var discarding by remember { mutableStateOf(false) }
    var saving by remember { mutableStateOf(false) }
    val dirty = draft != original
    val leave = { if (dirty) discarding = true else nav.back() }
    BackHandler(dirty) { discarding = true }
    fun change(i: Int, block: Block) { draft = draft.copy(blocks = draft.blocks.toMutableList().also { it[i] = block }) }
    fun <T> List<T>.moved(from: Int, to: Int) = toMutableList().also { it.add(to, it.removeAt(from)) }
    fun move(from: Int, to: Int) { draft = draft.copy(blocks = draft.blocks.moved(from, to)); keys = keys.moved(from, to) }
    val haptics = rememberHaptics()
    val list = rememberLazyListState()
    val scope = rememberCoroutineScope()
    val reorder = remember { Reorder(list, scope, { keys }) { from, to -> haptics.tick(); move(from, to) } }

    Screen(
        if (original.id.isEmpty()) stringResource(R.string.library_new_program) else stringResource(R.string.library_edit_program), onBack = leave,
        actions = {
            Button({
                val now = System.currentTimeMillis()
                val ready = draft.copy(name = draft.name.trim(), id = original.id.ifEmpty { newId() }, createdAt = if (original.id.isEmpty()) now else original.createdAt, updatedAt = now,
                    blocks = draft.blocks.map { it.copy(note = it.note?.trim()?.ifEmpty { null }) })
                val problem = programProblem(ready)
                if (problem != null) nav.say(problem) else if (!saving) {
                    saving = true
                    nav.save(onEnd = { saving = false }) { app.store.save(ready); nav.back() }
                }
            }, ButtonDefaults.shapes(), Modifier.padding(end = 8.dp)) { Text(stringResource(R.string.save)) }
        },
        list = list
    ) {
        item {
            OutlinedTextField(draft.name, { draft = draft.copy(name = it) }, Modifier.fillMaxWidth(), label = { Text(stringResource(R.string.library_name)) }, placeholder = { Text(stringResource(R.string.library_program_example)) }, singleLine = true,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words), shape = MaterialTheme.shapes.medium)
        }
        item {
            Panel {
                SwitchRow(stringResource(R.string.library_warmup), draft.initialWarmup != null, stringResource(R.string.library_warmup_hint)) { draft = draft.copy(initialWarmup = if (it) Warmup(300) else null) }
                AnimatedVisibility(draft.initialWarmup != null) {
                    val s = draft.initialWarmup?.seconds ?: 300
                    TimeStepper(stringResource(R.string.library_length), s, 30, 30) { draft = draft.copy(initialWarmup = Warmup(it)) }
                }
                SwitchRow(stringResource(R.string.library_own_rest), draft.defaultRestBetweenExercises != null, stringResource(R.string.library_own_rest_hint)) { draft = draft.copy(defaultRestBetweenExercises = if (it) 60 else null) }
                AnimatedVisibility(draft.defaultRestBetweenExercises != null) {
                    TimeStepper(stringResource(R.string.library_rest), draft.defaultRestBetweenExercises ?: 60, 15) { draft = draft.copy(defaultRestBetweenExercises = it) }
                }
            }
        }
        item { GroupLabel(if (draft.blocks.isEmpty()) stringResource(R.string.library_exercises) else res.size(draft)) }
        itemsIndexed(draft.blocks, key = { i, _ -> keys[i] }) { i, block ->
            val key = keys[i]
            BlockEditor(
                data.names[block.exerciseId] ?: stringResource(R.string.library_unknown_exercise), block, draft.usesRestOf(block), open == key, { open = if (open == key) -1 else key }, { change(i, it) },
                onUp = if (i > 0) ({ move(i, i - 1) }) else null, onDown = if (i < draft.blocks.lastIndex) ({ move(i, i + 1) }) else null,
                onRemove = { draft = draft.copy(blocks = draft.blocks.filterIndexed { j, _ -> j != i }); keys = keys - key; open = -1 },
                with(reorder) { row(key) }, remember(reorder, key) { reorder.handle(key) }, lifted = reorder.dragged == key
            )
        }
        item { QuietButton(stringResource(R.string.library_add_exercises), { picking = true }, Modifier.fillMaxWidth().heightIn(min = 56.dp), Icons.Rounded.Add) }
    }
    if (picking) ExercisePicker(data, nav, { picking = false }) { added ->
        val next = (keys.maxOrNull() ?: -1) + 1
        draft = draft.copy(blocks = draft.blocks + added)
        keys = keys + added.indices.map { next + it }
        picking = false
    }
    if (discarding) Confirm(stringResource(R.string.library_discard_title), stringResource(R.string.library_discard_hint), stringResource(R.string.discard), onConfirm = nav::back, onDismiss = { discarding = false })
}

@Composable
private fun TimeStepper(label: String, seconds: Int, step: Int, min: Int = 0, onChange: (Int) -> Unit) =
    Stepper(label, formatClock(seconds * 1000L), seconds.toDouble(), { onChange(maxOf(min, seconds - step)) }, { onChange(seconds + step) }, canLess = seconds > min)

private fun PerSet.sized(n: Int) = if (varies) PerSet(List(n) { this[it] }, true) else this
private fun PerSet.with(i: Int, value: Int) = PerSet(values.toMutableList().also { it[i] = value }, true)
private fun PerSet.varying(on: Boolean, n: Int) = if (on) PerSet(List(n) { this[it] }, true) else PerSet(this[0])

/** Changes the Set count, keeping any per-Set lists the right length. A single Set still has one Rest, the one before it. */
internal fun Block.withSets(n: Int) = copy(sets = n, targetReps = targetReps?.sized(n), restBetweenSets = restBetweenSets?.let { if (n == 1) PerSet(it[0]) else it.sized(n - 1) })

@Composable
private fun BlockEditor(name: String, block: Block, usesRest: Boolean, open: Boolean, onToggle: () -> Unit, onChange: (Block) -> Unit, onUp: (() -> Unit)?, onDown: (() -> Unit)?, onRemove: () -> Unit, modifier: Modifier, handle: Modifier, lifted: Boolean) {
    val res = LocalResources.current
    val n = block.setCount
    val rest = (block.restBetweenSets ?: PerSet(60)).let { if (n == 1) PerSet(it[0]) else it }
    Surface(modifier, MaterialTheme.shapes.large, if (lifted) Pwo.Raised else Pwo.Surface, Pwo.Text) {
        Column(Modifier.animateContentSize(MaterialTheme.motionScheme.defaultSpatialSpec())) {
            Row(Modifier.fillMaxWidth().clickable(onClickLabel = if (open) stringResource(R.string.close) else stringResource(R.string.edit), onClick = onToggle).heightIn(min = 68.dp).padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(name, style = MaterialTheme.typography.titleMedium)
                    Text(res.summary(block) + if (!usesRest) "" else " · " + if (rest.varies) stringResource(R.string.rest_varies) else stringResource(R.string.rest_length, formatClock(rest[0] * 1000L)), color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall)
                }
                // An open card has buttons for this, which also work with a screen reader.
                if (!open) Box(handle.size(48.dp), Alignment.Center) { Icon(Icons.Rounded.DragHandle, null, tint = Pwo.Muted) }
                Icon(if (open) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore, null, tint = Pwo.Muted)
            }
            if (open) Column(Modifier.padding(start = 16.dp, end = 16.dp, bottom = 12.dp)) {
                Choice(listOf(false to stringResource(R.string.library_reps), true to stringResource(R.string.library_timed_hold)), block.isTimed) { timed ->
                    onChange(if (timed) block.copy(durationSeconds = 30, targetReps = null) else block.copy(durationSeconds = null, targetReps = PerSet(10)))
                }
                Spacer(Modifier.height(8.dp))
                Stepper(stringResource(R.string.library_sets), "$n", n.toDouble(), { onChange(block.withSets(n - 1)) }, { onChange(block.withSets(n + 1)) }, canLess = n > 1)
                val hold = block.durationSeconds
                val reps = block.targetReps
                if (hold != null) TimeStepper(stringResource(R.string.library_hold), hold, 5, 5) { onChange(block.copy(durationSeconds = it)) }
                else {
                    val r = reps ?: PerSet(10)
                    if (r.varies) repeat(n) { i -> Stepper(stringResource(R.string.library_set_reps, i + 1), "${r[i]}", r[i].toDouble(), { onChange(block.copy(targetReps = r.sized(n).with(i, r[i] - 1))) }, { onChange(block.copy(targetReps = r.sized(n).with(i, r[i] + 1))) }, canLess = r[i] > 1) }
                    else Stepper(stringResource(R.string.library_reps), "${r[0]}", r[0].toDouble(), { onChange(block.copy(targetReps = PerSet(r[0] - 1))) }, { onChange(block.copy(targetReps = PerSet(r[0] + 1))) }, canLess = r[0] > 1)
                }
                if (rest.varies) repeat(n - 1) { i -> TimeStepper(stringResource(R.string.library_rest_after_set, i + 1), rest[i], 15) { onChange(block.copy(restBetweenSets = rest.sized(n - 1).with(i, it))) } }
                else if (usesRest) TimeStepper(stringResource(R.string.library_rest), rest[0], 15) { onChange(block.copy(restBetweenSets = PerSet(it))) }
                if (n > 1) {
                    if (hold == null) SwitchRow(stringResource(R.string.library_reps_per_set), reps?.varies == true) { onChange(block.copy(targetReps = (reps ?: PerSet(10)).varying(it, n))) }
                    SwitchRow(stringResource(R.string.library_rest_per_set), rest.varies) { onChange(block.copy(restBetweenSets = rest.varying(it, n - 1))) }
                }
                OutlinedTextField(block.note.orEmpty(), { onChange(block.copy(note = it)) }, Modifier.fillMaxWidth().padding(vertical = 8.dp), label = { Text(stringResource(R.string.library_note)) }, placeholder = { Text(stringResource(R.string.library_note_example)) }, shape = MaterialTheme.shapes.medium,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences))
                Row {
                    IconButton({ onUp?.invoke() }, enabled = onUp != null) { Icon(Icons.Rounded.ArrowUpward, stringResource(R.string.library_move_up)) }
                    IconButton({ onDown?.invoke() }, enabled = onDown != null) { Icon(Icons.Rounded.ArrowDownward, stringResource(R.string.library_move_down)) }
                    Spacer(Modifier.weight(1f))
                    TextButton(onRemove) { Text(stringResource(R.string.library_remove), color = Pwo.Rose) }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ExercisePicker(data: Data, nav: Nav, onDismiss: () -> Unit, onPick: (List<Block>) -> Unit) {
    val app = rememberApp()
    val haptics = rememberHaptics()
    var query by rememberSaveable { mutableStateOf("") }
    var category by rememberSaveable { mutableStateOf<Category?>(null) }
    var picked by remember { mutableStateOf(emptyList<String>()) }
    var saving by remember { mutableStateOf(false) }
    val name = query.trim()
    val shown = data.exercises.filter { it.name.contains(name, ignoreCase = true) && (category == null || it.category == category) }
    val catalogue = rememberCatalogue()
    // Enough to choose from; a longer word narrows it. The whole Catalogue has its own screen.
    val found = catalogue.rememberSearch(name, kind = category).orEmpty()
    // Before any search the shortest names would lead, which nobody has heard of.
    val suggested = if (name.isEmpty() && category == null) COMMON_LIFTS.mapNotNull { catalogue?.get(it) } else found
    val more = suggested.asSequence().filter { data.own(it) == null }.take(30).toList()
    fun toggle(id: String) { haptics.tick(); picked = if (id in picked) picked - id else picked + id }
    ModalBottomSheet(onDismiss, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true), containerColor = Pwo.Ink) {
        Column(Modifier.fillMaxHeight(0.92f).padding(horizontal = 16.dp), Arrangement.spacedBy(12.dp)) {
            Text(stringResource(R.string.library_add_exercises), style = MaterialTheme.typography.headlineSmall)
            SearchField(query, stringResource(R.string.library_search_exercises)) { query = it }
            CategoryFilter(category) { category = it }
            LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                itemsIndexed(shown, key = { _, e -> e.id }) { i, e ->
                    val order = picked.indexOf(e.id)
                    GroupedRow(i, shown.size, e.name, subtitle = e.category?.let { stringResource(it.label) }, onClick = { toggle(e.id) },
                        leading = { ExerciseTile(e) }, trailing = { Checkbox(order >= 0, null) })
                }
                if (name.isNotEmpty() && data.exercises.none { it.name.equals(name, ignoreCase = true) }) item {
                    QuietButton(stringResource(R.string.library_create_named, name), {
                        val now = System.currentTimeMillis()
                        val new = Exercise(newId(), name, category, createdAt = now, updatedAt = now)
                        nav.save({ picked = picked + new.id; query = "" }) { app.store.save(new) }
                    }, Modifier.fillMaxWidth().padding(top = 8.dp), Icons.Rounded.Add)
                }
                if (more.isNotEmpty()) item { GroupLabel(stringResource(R.string.library_from_catalogue)) }
                itemsIndexed(more, key = { _, e -> e.exerciseId }) { i, e ->
                    GroupedRow(i, more.size, e.title, subtitle = e.line, onClick = { toggle(e.exerciseId) }, leading = { CatalogueTile(e) }, trailing = { Checkbox(e.exerciseId in picked, null) })
                }
            }
            BigButton(if (picked.isEmpty()) stringResource(R.string.library_pick_exercises) else stringResource(R.string.library_add_count, pluralStringResource(R.plurals.exercises, picked.size, picked.size)), {
                saving = true
                nav.save(onEnd = { saving = false }) {
                    onPick(picked.map { id ->
                        val own = data.exerciseById[id]
                        val entry = if (own != null) catalogue?.of(own) else catalogue?.get(id)
                        newBlock(own?.id ?: entry?.let { app.store.add(it, System.currentTimeMillis()).id } ?: id, entry?.isTimed == true)
                    })
                }
            }, Modifier.fillMaxWidth().padding(bottom = 12.dp), enabled = picked.isNotEmpty() && !saving)
        }
    }
}
