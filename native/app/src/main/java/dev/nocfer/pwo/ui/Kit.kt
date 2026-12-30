package dev.nocfer.pwo.ui

import android.view.HapticFeedbackConstants
import android.view.View
import androidx.annotation.StringRes
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.SizeTransform
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import dev.nocfer.pwo.App
import dev.nocfer.pwo.R
import dev.nocfer.pwo.app
import dev.nocfer.pwo.domain.Category

@Composable fun rememberApp(): App = LocalContext.current.app

/** Haptics through the view, so they follow the system setting as well as the app's own. */
class Haptics(private val view: View) {
    private fun play(effect: Int) { if (view.context.app.prefs.getBoolean("haptics", true)) view.performHapticFeedback(effect) }
    fun tick() = play(HapticFeedbackConstants.CLOCK_TICK)
    fun confirm() = play(HapticFeedbackConstants.CONFIRM)
    fun reject() = play(HapticFeedbackConstants.REJECT)
}

@Composable fun rememberHaptics(): Haptics = LocalView.current.let { remember(it) { Haptics(it) } }

/** A scrolling screen under a fixed title, clear of the system bars. */
@Composable
fun Screen(
    title: String,
    onBack: (() -> Unit)? = null,
    actions: @Composable RowScope.() -> Unit = {},
    bottomBar: @Composable () -> Unit = {},
    floating: @Composable () -> Unit = {},
    spacing: Dp = 12.dp,
    list: LazyListState = rememberLazyListState(),
    content: LazyListScope.() -> Unit
) {
    val scroll = TopAppBarDefaults.pinnedScrollBehavior()
    val barColors = TopAppBarDefaults.topAppBarColors(containerColor = Pwo.Ink, scrolledContainerColor = Pwo.Ink)
    Scaffold(
        modifier = Modifier.nestedScroll(scroll.nestedScrollConnection),
        topBar = {
            // One row everywhere. Material's two-row bars leave an empty strip above the title.
            TopAppBar(
                { Text(title, Modifier.semantics { heading() }, style = if (onBack == null) MaterialTheme.typography.headlineMedium else MaterialTheme.typography.titleLarge, maxLines = if (onBack == null) 1 else 2, overflow = TextOverflow.Ellipsis) },
                navigationIcon = { if (onBack != null) BackButton(onBack) }, actions = actions, scrollBehavior = scroll, colors = barColors
            )
        },
        bottomBar = bottomBar,
        floatingActionButton = floating
    ) { padding ->
        LazyColumn(
            Modifier.fillMaxSize().consumeWindowInsets(padding).imePadding(), list,
            contentPadding = PaddingValues(16.dp, padding.calculateTopPadding() + 4.dp, 16.dp, padding.calculateBottomPadding() + 24.dp),
            verticalArrangement = Arrangement.spacedBy(spacing),
            content = content
        )
    }
}

@Composable
fun BackButton(onBack: () -> Unit) = IconButton(onBack) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, stringResource(R.string.back)) }

@Composable
fun Panel(modifier: Modifier = Modifier, onClick: (() -> Unit)? = null, color: Color = Pwo.Surface, padding: Dp = 16.dp, content: @Composable ColumnScope.() -> Unit) {
    val body: @Composable () -> Unit = { Column(Modifier.fillMaxWidth().padding(padding), content = content) }
    if (onClick == null) Surface(modifier, MaterialTheme.shapes.large, color, content = body)
    else Surface(onClick, modifier, shape = MaterialTheme.shapes.large, color = color, content = body)
}

@Composable
fun SectionTitle(text: String, trailing: String? = null) = Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
    Text(text, Modifier.weight(1f).semantics { heading() }, style = MaterialTheme.typography.titleMedium)
    if (trailing != null) Text(trailing, color = Pwo.Muted, style = MaterialTheme.typography.bodySmall)
}

@Composable
fun GroupLabel(text: String) = Text(text, Modifier.padding(start = 4.dp, top = 12.dp).semantics { heading() }, color = Pwo.Subtext, style = MaterialTheme.typography.labelMedium)

@Composable
fun IconTile(icon: ImageVector, tint: Color, size: Dp = 40.dp, shape: Shape = MaterialTheme.shapes.small) =
    Box(Modifier.size(size).clip(shape).background(tint.copy(alpha = 0.14f)), Alignment.Center) {
        Icon(icon, null, Modifier.size(size * 0.52f), tint)
    }

/** One of several rows drawn as a single rounded group, the Expressive list style. */
fun groupedShape(index: Int, count: Int): Shape {
    val (outer, inner) = 20.dp to 6.dp
    val top = if (index == 0) outer else inner
    val bottom = if (index == count - 1) outer else inner
    return androidx.compose.foundation.shape.RoundedCornerShape(top, top, bottom, bottom)
}

@Composable
fun GroupedRow(
    index: Int, count: Int, title: String, modifier: Modifier = Modifier, subtitle: String? = null,
    onClick: (() -> Unit)? = null, leading: (@Composable () -> Unit)? = null, trailing: (@Composable () -> Unit)? = null,
    selected: Boolean = false, onLongClick: (() -> Unit)? = null
) {
    val body: @Composable () -> Unit = {
        Row(Modifier.fillMaxWidth().heightIn(min = 64.dp).padding(horizontal = 16.dp, vertical = 10.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
            leading?.invoke()
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
                if (subtitle != null) Text(subtitle, color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall)
            }
            trailing?.invoke()
        }
    }
    val shape = groupedShape(index, count)
    val color = if (selected) Pwo.LimeTint else Pwo.Surface
    if (onClick == null) Surface(modifier, shape, color, content = body)
    else if (onLongClick == null) Surface(onClick, modifier, shape = shape, color = color, content = body)
    else Surface(modifier.clip(shape).combinedClickable(onLongClickLabel = stringResource(R.string.library_select), onLongClick = onLongClick, onClick = onClick), color = color, content = body)
}

/** The app's one big action per screen. Its corners tighten while pressed. */
@Composable
fun BigButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null, enabled: Boolean = true) =
    Button(onClick, ButtonDefaults.shapes(), modifier.heightIn(min = 56.dp), enabled = enabled) {
        if (icon != null) { Icon(icon, null, Modifier.size(22.dp)); Spacer(Modifier.width(8.dp)) }
        Text(text, style = MaterialTheme.typography.titleMedium)
    }

@Composable
fun QuietButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null) =
    FilledTonalButton(onClick, ButtonDefaults.shapes(), modifier.heightIn(min = 48.dp),
        colors = ButtonDefaults.filledTonalButtonColors(Pwo.Raised, Pwo.Text)) {
        if (icon != null) { Icon(icon, null, Modifier.size(20.dp)); Spacer(Modifier.width(8.dp)) }
        Text(text, maxLines = 1)
    }

/** A number that rolls up or down when it changes. */
@Composable
fun RollingNumber(value: String, order: Double, style: TextStyle, modifier: Modifier = Modifier, color: Color = Color.Unspecified) {
    val motion = MaterialTheme.motionScheme.fastSpatialSpec<androidx.compose.ui.unit.IntOffset>()
    AnimatedContent(value to order, modifier, transitionSpec = {
        val up = if (targetState.second >= initialState.second) 1 else -1
        (slideInVertically(motion) { it * up } togetherWith slideOutVertically(motion) { -it * up }) using SizeTransform(clip = true)
    }, contentKey = { it.first }, label = "number") { (text, _) -> Text(text, style = style, color = color, maxLines = 1) }
}

@Composable
fun Stepper(label: String, value: String, order: Double, onLess: () -> Unit, onMore: () -> Unit, modifier: Modifier = Modifier, canLess: Boolean = true) {
    val haptics = rememberHaptics()
    Row(modifier.fillMaxWidth().heightIn(min = 52.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
        FilledTonalIconButton({ haptics.tick(); onLess() }, IconButtonDefaults.shapes(), enabled = canLess) { Icon(Icons.Rounded.Remove, stringResource(R.string.library_less, label)) }
        Box(Modifier.widthIn(min = 64.dp), Alignment.Center) { RollingNumber(value, order, Numerals.copy(textAlign = TextAlign.Center)) }
        FilledTonalIconButton({ haptics.tick(); onMore() }, IconButtonDefaults.shapes()) { Icon(Icons.Rounded.Add, stringResource(R.string.library_more, label)) }
    }
}

@Composable
fun SwitchRow(label: String, checked: Boolean, subtitle: String? = null, onChange: (Boolean) -> Unit) =
    Row(Modifier.fillMaxWidth().heightIn(min = 52.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(label, style = MaterialTheme.typography.bodyLarge)
            if (subtitle != null) Text(subtitle, color = Pwo.Subtext, style = MaterialTheme.typography.bodySmall)
        }
        Switch(checked, onChange)
    }

/** One choice of a few, as connected buttons. */
@Composable
fun <T> Choice(options: List<Pair<T, String>>, selected: T, modifier: Modifier = Modifier, onSelect: (T) -> Unit) {
    val haptics = rememberHaptics()
    SingleChoiceSegmentedButtonRow(modifier.fillMaxWidth()) {
        options.forEachIndexed { i, (value, label) ->
            SegmentedButton(value == selected, { haptics.tick(); onSelect(value) }, SegmentedButtonDefaults.itemShape(i, options.size), icon = {}) { Text(label, maxLines = 1) }
        }
    }
}

@Composable
fun Empty(icon: ImageVector, title: String, text: String, action: String? = null, onAction: () -> Unit = {}) =
    Column(Modifier.fillMaxWidth().padding(vertical = 40.dp, horizontal = 16.dp), Arrangement.spacedBy(8.dp), Alignment.CenterHorizontally) {
        IconTile(icon, Pwo.Lime, 72.dp, CircleShape)
        Spacer(Modifier.height(4.dp))
        Text(title, style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
        Text(text, color = Pwo.Subtext, style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center)
        if (action != null) BigButton(action, onAction, Modifier.padding(top = 8.dp))
    }

@Composable
fun Confirm(title: String, text: String, action: String, onConfirm: () -> Unit, onDismiss: () -> Unit, destructive: Boolean = true, dismiss: String = stringResource(R.string.cancel)) = AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text(title) },
    text = { Text(text, Modifier.verticalScroll(rememberScrollState())) },
    confirmButton = { TextButton({ onDismiss(); onConfirm() }) { Text(action, color = if (destructive) Pwo.Rose else Pwo.Lime) } },
    dismissButton = { TextButton(onDismiss) { Text(dismiss) } }
)

/** Stored Ionicons names, drawn with Material's icons. */
fun exerciseIcon(name: String?): ImageVector = when (name) {
    "fitness" -> Icons.Rounded.MonitorHeart
    "walk" -> Icons.AutoMirrored.Rounded.DirectionsWalk
    "bicycle" -> Icons.AutoMirrored.Rounded.DirectionsBike
    "body" -> Icons.Rounded.Accessibility
    "heart" -> Icons.Rounded.Favorite
    "timer" -> Icons.Rounded.Timer
    "flash" -> Icons.Rounded.Bolt
    "trending-up" -> Icons.AutoMirrored.Rounded.TrendingUp
    "medal" -> Icons.Rounded.MilitaryTech
    "trophy" -> Icons.Rounded.EmojiEvents
    "star" -> Icons.Rounded.Star
    "checkmark-circle" -> Icons.Rounded.CheckCircle
    "play-circle" -> Icons.Rounded.PlayCircle
    "pause-circle" -> Icons.Rounded.PauseCircle
    "stop-circle" -> Icons.Rounded.StopCircle
    else -> Icons.Rounded.FitnessCenter
}

/** What [exerciseIcon] draws, for a screen reader. */
@StringRes
fun exerciseIconLabel(name: String): Int = when (name) {
    "fitness" -> R.string.library_icon_fitness
    "walk" -> R.string.library_icon_walk
    "bicycle" -> R.string.library_icon_bicycle
    "body" -> R.string.library_icon_body
    "heart" -> R.string.library_icon_heart
    "timer" -> R.string.library_icon_timer
    "flash" -> R.string.library_icon_flash
    "trending-up" -> R.string.library_icon_trending_up
    "medal" -> R.string.library_icon_medal
    "trophy" -> R.string.library_icon_trophy
    "star" -> R.string.library_icon_star
    "checkmark-circle" -> R.string.library_icon_checkmark
    "play-circle" -> R.string.library_icon_play
    "pause-circle" -> R.string.library_icon_pause
    "stop-circle" -> R.string.library_icon_stop
    else -> R.string.library_icon_barbell
}

val Category?.color get() = when (this) {
    Category.Cardio -> Pwo.Cyan
    Category.Flexibility -> Pwo.Amber
    Category.Skill -> Pwo.Green
    else -> Pwo.Lime
}
