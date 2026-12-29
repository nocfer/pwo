package dev.nocfer.pwo.ui

import android.content.Intent
import android.media.AudioManager
import android.net.Uri
import android.provider.MediaStore
import android.widget.VideoView
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.FileProvider
import dev.nocfer.pwo.data.VIDEO_MAX_SECONDS
import dev.nocfer.pwo.domain.*
import java.io.File

private val mediaSaver = listSaver<Media?, Any>({ if (it == null) emptyList() else listOf(it.fileName, it.isVideo) }, { if (it.isEmpty()) null else Media(it[0] as String, it[1] as Boolean) })

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ExerciseEditor(id: String?, nav: Nav) {
    val app = rememberApp()
    val data = rememberData() ?: return
    val original = remember(id) { data.exerciseById[id] }
    val catalogue = rememberCatalogue()
    val entry = original?.let { catalogue?.of(it) }
    var name by rememberSaveable { mutableStateOf(original?.name.orEmpty()) }
    var category by rememberSaveable { mutableStateOf(original?.category) }
    var icon by rememberSaveable { mutableStateOf(original?.icon ?: "barbell") }
    var media by rememberSaveable(stateSaver = mediaSaver) { mutableStateOf(original?.media) }
    var saving by remember { mutableStateOf(false) }
    var discarding by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf(false) }
    val dirty = name != original?.name.orEmpty() || category != original?.category || icon != (original?.icon ?: "barbell") || media != original?.media
    BackHandler(dirty) { discarding = true }

    Screen(
        if (original == null) "New exercise" else "Edit exercise", onBack = { if (dirty) discarding = true else nav.back() },
        actions = {
            if (original != null) IconButton({ deleting = true }) { Icon(Icons.Rounded.Delete, "Delete", tint = Pwo.Rose) }
            Button({
                val problem = exerciseProblem(name.trim(), icon)
                if (problem != null) nav.say(problem) else if (!saving) {
                    saving = true
                    val now = System.currentTimeMillis()
                    app.scope.launchSave(nav, { saving = false }) {
                        app.store.save(Exercise(original?.id ?: newId(), name.trim(), category, icon.takeIf { it != "barbell" || original?.icon != null || original == null }, original?.createdAt ?: now, now, media))
                        nav.back()
                    }
                }
            }, ButtonDefaults.shapes(), Modifier.padding(end = 8.dp)) { Text("Save") }
        },
        spacing = 16.dp
    ) {
        item {
            OutlinedTextField(name, { name = it }, Modifier.fillMaxWidth(), label = { Text("Name") }, placeholder = { Text("Barbell Back Squat") }, singleLine = true, shape = MaterialTheme.shapes.medium,
                keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(capitalization = KeyboardCapitalization.Words))
        }
        item { MediaField(media, nav) { media = it } }
        if (entry != null) item {
            GroupedRow(0, 1, "How to do it", subtitle = "From the exercise catalogue", onClick = { nav.open(CatalogueDetail(entry.exerciseId)) },
                leading = { IconTile(Icons.Rounded.MenuBook, Pwo.Lime) }, trailing = { Icon(Icons.Rounded.ChevronRight, null, tint = Pwo.Muted) })
        }
        item {
            GroupLabel("Category")
            FlowRow(Modifier.padding(top = 8.dp), Arrangement.spacedBy(8.dp)) {
                Category.entries.forEach { c -> FilterChip(category == c, { category = if (category == c) null else c }, { Text(c.name) }) }
            }
        }
        item {
            GroupLabel("Icon")
            FlowRow(Modifier.fillMaxWidth().padding(top = 8.dp), Arrangement.spacedBy(8.dp), Arrangement.spacedBy(8.dp)) {
                EXERCISE_ICONS.forEach { i ->
                    IconToggleButton(icon == i, { icon = i }, Modifier.size(52.dp), colors = IconButtonDefaults.iconToggleButtonColors(containerColor = Pwo.Surface, contentColor = Pwo.Subtext, checkedContainerColor = category.color, checkedContentColor = Pwo.Ink), shape = MaterialTheme.shapes.medium) {
                        Icon(exerciseIcon(i), i.replace('-', ' '))
                    }
                }
            }
        }
    }
    if (discarding) Confirm("Discard changes?", "What you changed here won't be saved.", "Discard", onConfirm = nav::back, onDismiss = { discarding = false })
    if (deleting) Confirm("Delete ${original?.name}?", "This can't be undone. Your workout history is kept.", "Delete", onDismiss = { deleting = false }, onConfirm = { nav.save(nav::back) { app.store.deleteExercises(setOf(original!!.id)) } })
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun MediaField(media: Media?, nav: Nav, onChange: (Media?) -> Unit) {
    val app = rememberApp()
    val context = LocalContext.current
    var choosing by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    val add = { uri: Uri -> busy = true; app.scope.launchSave(nav, { busy = false }) { onChange(app.media.import(uri)) }; Unit }
    // The camera app writes into this file; import() then keeps its own copy.
    fun capture(name: String): Uri = FileProvider.getUriForFile(context, "${context.packageName}.files", File(context.cacheDir, "capture").apply { mkdirs() }.resolve(name))
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { it?.let(add) }
    val photo = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { if (it) add(capture("photo.jpg")) }
    val video = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { if (it.resultCode == android.app.Activity.RESULT_OK) add(capture("video.mp4")) }
    fun open(launch: () -> Unit) { choosing = false; try { launch() } catch (_: android.content.ActivityNotFoundException) { nav.say("No camera app found") } }

    Panel(onClick = if (media == null) ({ choosing = true }) else null) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            if (media != null) MediaThumbnail(media, 64.dp) else IconTile(Icons.Rounded.AddAPhoto, Pwo.Lime, 64.dp)
            Column(Modifier.weight(1f)) {
                Text(if (busy) "Adding…" else if (media == null) "Add a photo or video" else if (media.isVideo) "Video" else "Photo", style = MaterialTheme.typography.titleSmall)
                Text(if (media == null) "Videos up to $VIDEO_MAX_SECONDS s. Stays on this phone." else "Tap it to view", color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall)
            }
            if (media != null) {
                IconButton({ choosing = true }) { Icon(Icons.Rounded.Cameraswitch, "Replace") }
                IconButton({ onChange(null) }) { Icon(Icons.Rounded.Delete, "Remove", tint = Pwo.Rose) }
            }
        }
    }
    if (choosing) ModalBottomSheet({ choosing = false }, containerColor = Pwo.Ink) {
        Column(Modifier.padding(16.dp).navigationBarsPadding(), Arrangement.spacedBy(3.dp)) {
            GroupedRow(0, 3, "Take a photo", onClick = { open { photo.launch(capture("photo.jpg")) } }, leading = { IconTile(Icons.Rounded.PhotoCamera, Pwo.Lime) })
            GroupedRow(1, 3, "Record a video", subtitle = "Up to $VIDEO_MAX_SECONDS s, plays muted", leading = { IconTile(Icons.Rounded.Videocam, Pwo.Lime) }, onClick = {
                open {
                    video.launch(Intent(MediaStore.ACTION_VIDEO_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, capture("video.mp4")).putExtra(MediaStore.EXTRA_DURATION_LIMIT, VIDEO_MAX_SECONDS)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION))
                }
            })
            GroupedRow(2, 3, "Choose from your photos", onClick = { open { pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo)) } }, leading = { IconTile(Icons.Rounded.PhotoLibrary, Pwo.Lime) })
        }
    }
}

/** A still of [media]; tapping opens it full screen. */
@Composable
fun MediaThumbnail(media: Media, size: Dp) {
    val app = rememberApp()
    var viewing by remember { mutableStateOf(false) }
    val bitmap by produceState<android.graphics.Bitmap?>(null, media) { value = app.media.bitmap(media, 256) }
    Box(Modifier.size(size).clip(MaterialTheme.shapes.small).background(Pwo.Raised).clickable(onClickLabel = "View") { viewing = true }, Alignment.Center) {
        bitmap?.let { Image(it.asImageBitmap(), if (media.isVideo) "Video" else "Photo", Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
        if (media.isVideo) Icon(Icons.Rounded.PlayArrow, null, tint = Color.White)
    }
    if (viewing) Dialog({ viewing = false }, DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(Color.Black).clickable(onClickLabel = "Close") { viewing = false }, Alignment.Center) {
            if (media.isVideo) AndroidView({ context ->
                VideoView(context).apply {
                    // Leaves the user's music alone.
                    setAudioFocusRequest(AudioManager.AUDIOFOCUS_NONE)
                    setOnPreparedListener { it.isLooping = true; it.setVolume(0f, 0f) }
                    setVideoURI(Uri.fromFile(app.media.file(media)))
                    start()
                }
            }) else {
                val full by produceState(bitmap, media) { value = app.media.bitmap(media, 1080) ?: value }
                full?.let { Image(it.asImageBitmap(), "Photo", Modifier.fillMaxWidth(), contentScale = ContentScale.FillWidth) }
            }
        }
    }
}
