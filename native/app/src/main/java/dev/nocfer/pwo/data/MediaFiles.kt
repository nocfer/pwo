package dev.nocfer.pwo.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.util.LruCache
import dev.nocfer.pwo.R
import dev.nocfer.pwo.domain.Media
import dev.nocfer.pwo.domain.Message
import dev.nocfer.pwo.domain.newId
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import kotlin.math.roundToInt

const val VIDEO_MAX_SECONDS = 15
private const val PHOTO_EDGE = 1080

/** Exercise photos and videos, as files in the app's own storage. */
class MediaFiles(private val context: Context) {
    private val folder = File(context.filesDir, "media").apply { mkdirs() }
    private val cache = LruCache<String, Bitmap>(48)

    fun file(media: Media) = File(folder, media.fileName)
    /** A photo is its own still; a video's sits next to it. */
    private fun still(media: Media) = if (media.isVideo) File(folder, media.fileName.substringBeforeLast('.') + ".jpg") else file(media)

    /** Copies a picked or captured file in: photos resized, videos refused past 15 s. */
    suspend fun import(uri: Uri): Media = withContext(Dispatchers.IO) {
        val id = newId()
        if (context.contentResolver.getType(uri)?.startsWith("video") == true) {
            val poster = MediaMetadataRetriever().use { video ->
                video.setDataSource(context, uri)
                val ms = video.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0
                if ((ms / 1000.0).roundToInt() > VIDEO_MAX_SECONDS) throw StoreError(Message(R.string.library_video_too_long, VIDEO_MAX_SECONDS))
                video.getScaledFrameAtTime(0, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, 480, 480)
            }
            val target = File(folder, "$id.mp4")
            try {
                context.contentResolver.openInputStream(uri)!!.use { from -> target.outputStream().use { from.copyTo(it) } }
            } catch (e: java.io.IOException) { target.delete(); throw e }
            poster?.save(File(folder, "$id.jpg"))
            Media(target.name, isVideo = true)
        } else {
            decode(ImageDecoder.createSource(context.contentResolver, uri), PHOTO_EDGE).save(File(folder, "$id.jpg"))
            Media("$id.jpg", isVideo = false)
        }
    }

    suspend fun bitmap(media: Media, edge: Int): Bitmap? {
        val key = "${media.fileName}@$edge"
        cache.get(key)?.let { return it }
        return withContext(Dispatchers.IO) {
            try { decode(ImageDecoder.createSource(still(media)), edge) } catch (_: java.io.IOException) { null }
        }?.also { cache.put(key, it) }
    }

    fun delete(media: Media) { file(media).delete(); still(media).delete() }

    /** Removes files left by edits that were never saved. A day's grace spares one still open. */
    suspend fun sweep(used: List<Media>) = withContext(Dispatchers.IO) {
        val keep = used.flatMapTo(HashSet()) { listOf(file(it), still(it)) }
        val cutoff = System.currentTimeMillis() - 86_400_000
        folder.listFiles()?.forEach { if (it !in keep && it.lastModified() < cutoff) it.delete() }
    }

    private fun decode(source: ImageDecoder.Source, edge: Int) = ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
        val scale = edge.toFloat() / maxOf(info.size.width, info.size.height)
        if (scale < 1) decoder.setTargetSize(maxOf(1, (info.size.width * scale).toInt()), maxOf(1, (info.size.height * scale).toInt()))
        decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
    }

    private fun Bitmap.save(to: File) { to.outputStream().use { compress(Bitmap.CompressFormat.JPEG, 85, it) } }
}
