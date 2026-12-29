package dev.nocfer.pwo.ui

import androidx.compose.animation.core.animate
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.lazy.LazyItemScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.zIndex
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

/** Drags rows of [list] into another order. The rows are the items with an Int for a key, and [order] has those keys as they are now. */
class Reorder(private val list: LazyListState, private val scope: CoroutineScope, private val order: () -> List<Int>, private val onMove: (from: Int, to: Int) -> Unit) {
    var dragged by mutableStateOf<Int?>(null)
        private set
    /** Where the finger holds the row, while the list keeps a gap for it elsewhere. */
    private var top by mutableFloatStateOf(0f)
    private var job: Job? = null

    private fun row() = list.layoutInfo.visibleItemsInfo.find { it.key == dragged }

    fun LazyItemScope.row(key: Int): Modifier = when (dragged) {
        // Not animated otherwise, or the rows below a card being opened would trail behind it.
        null -> Modifier
        key -> Modifier.zIndex(1f).graphicsLayer { translationY = row()?.let { top - it.offset } ?: 0f }
        else -> Modifier.animateItem(fadeInSpec = null, fadeOutSpec = null)
    }

    fun handle(key: Int) = Modifier.pointerInput(this, key) {
        detectVerticalDragGestures({ start(key) }, ::end, ::end) { change, dy -> change.consume(); top += dy; swap() }
    }

    private fun start(key: Int) {
        job?.cancel()
        dragged = key
        top = row()?.offset?.toFloat() ?: 0f
        job = scope.launch {
            while (row() != null) { withFrameNanos {}; scrollAtEdge() }
            dragged = null
        }
    }

    private fun end() {
        job?.cancel()
        job = scope.launch {
            withFrameNanos {}
            row()?.let { animate(top, it.offset.toFloat()) { value, _ -> top = value } }
            dragged = null
        }
    }

    /** Faster the further the row is past the edge. */
    private fun scrollAtEdge() {
        val row = row() ?: return
        val info = list.layoutInfo
        val past = maxOf(0f, top + row.size - (info.viewportEndOffset - info.afterContentPadding)) + minOf(0f, top)
        if (past != 0f && list.dispatchRawDelta((past / 8).coerceIn(-24f, 24f)) != 0f) swap()
    }

    /** Trades places once an edge of the row passes another's middle, so rows of different heights don't flicker. */
    private fun swap() {
        val row = row() ?: return
        val rows = list.layoutInfo.visibleItemsInfo.filter { it.key is Int }
        // Only into a place that shows: the list drops a row it can't see, and the drag with it. Scrolling at the edge gets there.
        val other = rows.lastOrNull { it.index > row.index && top + row.size > it.offset + it.size / 2 && it.offset + it.size - row.size < list.layoutInfo.viewportEndOffset }
            ?: rows.firstOrNull { it.index < row.index && top < it.offset + it.size / 2 && it.offset + row.size > 0 } ?: return
        val from = order().indexOf(row.key)
        val to = order().indexOf(other.key)
        // The list hasn't been laid out since the last move.
        if (to - from != other.index - row.index) return
        // Or the list would follow its first row when that one moves.
        list.requestScrollToItem(list.firstVisibleItemIndex, list.firstVisibleItemScrollOffset)
        onMove(from, to)
    }
}
