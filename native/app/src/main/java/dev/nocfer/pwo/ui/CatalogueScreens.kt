package dev.nocfer.pwo.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import dev.nocfer.pwo.domain.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Null while it is read, which happens once, when a screen first needs it. */
@Composable
fun rememberCatalogue(): Catalogue? {
    val app = rememberApp()
    return produceState<Catalogue?>(null) { value = app.catalogue.await() }.value
}

/** Searches off the main thread. Null until the first result; a later one replaces it in place. */
@Composable
fun Catalogue?.rememberSearch(query: String, area: Area? = null, gear: Gear? = null, kind: Category? = null) =
    produceState<List<CatalogueEntry>?>(null, this, query, area, gear, kind) {
        this@rememberSearch?.let { value = withContext(Dispatchers.Default) { it.search(query, area, gear, kind) } }
    }.value

val CatalogueEntry.line get() = listOfNotNull(area.label, equipment.replaceFirstChar(Char::uppercase), category.takeIf { kind != Category.Strength }?.replaceFirstChar(Char::uppercase)).distinct().joinToString(" · ")

@Composable
fun CatalogueTile(entry: CatalogueEntry) = IconTile(exerciseIcon(entry.toExercise(0).icon), entry.kind.color)

@Composable
fun CatalogueScreen(nav: Nav) {
    val app = rememberApp()
    val data = rememberData()
    val haptics = rememberHaptics()
    var query by rememberSaveable { mutableStateOf("") }
    var area by rememberSaveable { mutableStateOf<Area?>(null) }
    var gear by rememberSaveable { mutableStateOf<Gear?>(null) }
    val found = rememberCatalogue().rememberSearch(query, area, gear)

    // Its own Screen, so that coming back restores the scroll position against the full list.
    if (found == null || data == null) return Screen("Exercise catalogue", onBack = nav::back) {}
    Screen("Exercise catalogue", onBack = nav::back, spacing = 3.dp) {
        item {
            Column(Modifier.padding(bottom = 9.dp), Arrangement.spacedBy(8.dp)) {
                SearchField(query, "Bench press, hamstrings, band…") { query = it }
                Chips(Area.entries, area, Area::label) { area = it }
                Chips(Gear.entries, gear, Gear::label) { gear = it }
                Text("%,d %s".format(found.size, if (found.size == 1) "exercise" else "exercises"), Modifier.padding(start = 4.dp), color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall)
            }
        }
        if (found.isEmpty()) item { Empty(Icons.Rounded.SearchOff, "Nothing matches", "Try fewer words or another filter.", "New exercise") { nav.open(ExerciseEdit()) } }
        itemsIndexed(found, key = { _, e -> e.id }) { i, e ->
            GroupedRow(i, found.size, e.title, subtitle = e.line, onClick = { nav.open(CatalogueDetail(e.exerciseId)) }, leading = { CatalogueTile(e) }, trailing = {
                if (data.own(e) != null) Icon(Icons.Rounded.CheckCircle, "In your exercises", Modifier.padding(12.dp), tint = Pwo.Green)
                else IconButton({ haptics.confirm(); nav.save { app.store.add(e, System.currentTimeMillis()) } }) { Icon(Icons.Rounded.Add, "Add ${e.title}", tint = Pwo.Lime) }
            })
        }
    }
}

@Composable
private fun <T> Chips(options: List<T>, selected: T?, label: (T) -> String, onSelect: (T?) -> Unit) = LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    items(options) { o -> FilterChip(o == selected, { onSelect(if (o == selected) null else o) }, { Text(label(o)) }) }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CatalogueDetailScreen(exerciseId: String, nav: Nav) {
    val app = rememberApp()
    val data = rememberData()
    val haptics = rememberHaptics()
    val catalogue = rememberCatalogue()
    val entry = catalogue?.get(exerciseId)
    LaunchedEffect(catalogue) { if (catalogue != null && entry == null) nav.back() }
    if (data == null || entry == null) return
    val own = data.own(entry)

    Screen(entry.title, onBack = nav::back, spacing = 16.dp, bottomBar = {
        Box(Modifier.fillMaxWidth().background(Pwo.Ink).navigationBarsPadding().padding(16.dp).heightIn(min = 56.dp), Alignment.Center) {
            if (own == null) BigButton("Add to my exercises", { haptics.confirm(); nav.save { app.store.add(entry, System.currentTimeMillis()) } }, Modifier.fillMaxWidth(), Icons.Rounded.Add)
            else Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.CheckCircle, null, tint = Pwo.Green)
                Text("In your exercises", color = Pwo.Subtext, style = MaterialTheme.typography.titleSmall)
            }
        }
    }) {
        item { Text(entry.description, color = Pwo.Subtext, style = MaterialTheme.typography.bodyLarge) }
        item {
            Panel {
                Fact("Works", entry.target)
                if (entry.secondaryMuscles.isNotEmpty()) Fact("Also", entry.secondaryMuscles.joinToString(", "))
                Fact("Equipment", entry.equipment)
            }
        }
        item {
            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                GroupLabel("How to do it")
                Spacer(Modifier.height(4.dp))
                entry.instructions.forEachIndexed { i, step ->
                    Surface(shape = groupedShape(i, entry.instructions.size), color = Pwo.Surface) {
                        Row(Modifier.fillMaxWidth().padding(16.dp), Arrangement.spacedBy(14.dp)) {
                            Text("${i + 1}", Modifier.widthIn(min = 16.dp), color = Pwo.Lime, style = Numerals)
                            Text(step, style = MaterialTheme.typography.bodyLarge)
                        }
                    }
                }
            }
        }
        item { TextButton({ nav.open(CatalogueLicences) }) { Text("Text from openGym · Licences", color = Pwo.Muted, style = MaterialTheme.typography.bodySmall) } }
    }
}

@Composable
private fun Fact(label: String, value: String) = Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), Arrangement.spacedBy(16.dp)) {
    Text(label, Modifier.width(88.dp), color = Pwo.Subtext, style = MaterialTheme.typography.bodyMedium)
    Text(value.replaceFirstChar(Char::uppercase), Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
}

/** The Catalogue's text is not PWO's own, so its notices and licences travel with it. */
@Composable
fun CatalogueLicencesScreen(nav: Nav) {
    val context = LocalContext.current
    val paragraphs by produceState(emptyList<String>()) {
        value = withContext(Dispatchers.IO) {
            listOf("NOTICES.md", "OPENGYM-NOTICE.md", "EXERCISEDB-MIT.txt", "AGPL-3.0.txt").flatMap { name ->
                context.assets.open("catalogue/$name").bufferedReader().use { it.readText() }.trim().split(Regex("\\n\\s*\\n"))
                    // The files break their lines at a fixed width; a phone breaks its own.
                    .map { it.replace(Regex("\\n(?![\\s\\-*|#>])"), " ") }
            }
        }
    }
    Screen("Catalogue licences", onBack = nav::back) {
        items(paragraphs) { Text(it, color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall) }
    }
}
