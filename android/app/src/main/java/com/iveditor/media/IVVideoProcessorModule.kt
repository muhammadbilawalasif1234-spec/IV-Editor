package com.iveditor.media

import android.Manifest
import android.content.ContentValues
import android.content.pm.PackageManager
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import java.io.File
import java.io.IOException
import java.util.UUID

@UnstableApi
class IVVideoProcessorModule(private val context: ReactApplicationContext) :
    NativeIVVideoProcessorSpec(context) {
    companion object { const val NAME = "NativeIVVideoProcessor" }
    override fun getName(): String = NAME

    // All Transformer calls and job state changes stay on the main looper.
    private val main = Handler(Looper.getMainLooper())
    private class Job(val file: File, val promise: Promise) {
        var transformer: Transformer? = null
        var publishing = false
    }
    private var active: Job? = null

    override fun trimToGallery(uri: String, startMs: Double, endMs: Double, promise: Promise) {
        exportRanges(uri, listOf(startMs to endMs), promise)
    }

    override fun cutToGallery(uri: String, startMs: Double, endMs: Double, durationMs: Double, promise: Promise) {
        if (!validTime(durationMs) || durationMs <= 0 || !validTime(startMs) || !validTime(endMs) ||
            startMs >= endMs || endMs > durationMs || (startMs == 0.0 && endMs == durationMs)) {
            promise.reject("E_RANGE", "Select a non-empty range that does not remove the entire video.")
            return
        }
        val ranges = mutableListOf<Pair<Double, Double>>()
        if (startMs > 0) ranges.add(0.0 to startMs)
        if (endMs < durationMs) ranges.add(endMs to durationMs)
        exportRanges(uri, ranges, promise)
    }

    private fun validTime(value: Double): Boolean = value.isFinite() && value >= 0 &&
        value <= 86_400_000.0 && value == value.toLong().toDouble()

    private fun exportRanges(uri: String, ranges: List<Pair<Double, Double>>, promise: Promise) {
        main.post {
            if (active != null) {
                promise.reject("E_BUSY", "Another video export is active.")
                return@post
            }
            if (ranges.isEmpty() || ranges.size > 2 || ranges.any { (start, end) ->
                    !validTime(start) || !validTime(end) || end <= start
                }) {
                promise.reject("E_RANGE", "Select valid video ranges (maximum source duration: 24 hours).")
                return@post
            }
            val source = Uri.parse(uri)
            if (source.scheme != "content" && source.scheme != "file") {
                promise.reject("E_URI", "Select a local video file.")
                return@post
            }
            if (Build.VERSION.SDK_INT < 29 && context.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                promise.reject("E_PERMISSION", "Storage permission is required to save a video on Android 7–9.")
                return@post
            }
            val job = Job(File(context.cacheDir, "iv-trim-${UUID.randomUUID()}.mp4"), promise)
            active = job
            try {
                val items = ranges.map { (start, end) ->
                    val clipping = MediaItem.ClippingConfiguration.Builder()
                        .setStartPositionMs(start.toLong())
                        .setEndPositionMs(end.toLong())
                        .build()
                    val item = MediaItem.Builder().setUri(source).setClippingConfiguration(clipping).build()
                    EditedMediaItem.Builder(item).build()
                }
                val transformer = Transformer.Builder(context)
                    .setVideoMimeType(MimeTypes.VIDEO_H264)
                    .setAudioMimeType(MimeTypes.AUDIO_AAC)
                    .addListener(object : Transformer.Listener {
                        override fun onCompleted(composition: Composition, exportResult: ExportResult) {
                            if (active !== job) return
                            job.publishing = true
                            // Copying large files must not block the UI / Transformer thread.
                            Thread({
                                try {
                                    if (!job.file.isFile || job.file.length() == 0L || exportResult.videoFrameCount <= 0) {
                                        throw IOException("No playable video frames were exported.")
                                    }
                                    val saved = publish(job.file)
                                    main.post {
                                        if (active === job) { active = null; job.promise.resolve(saved) }
                                    }
                                } catch (e: Exception) {
                                    main.post { fail(job, "E_SAVE", e) }
                                } finally { job.file.delete() }
                            }, "IVVideoPublish").start()
                        }
                        override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) {
                            fail(job, "E_EXPORT", exportException)
                        }
                    }).build()
                job.transformer = transformer
                if (items.size == 1) {
                    transformer.start(items.first(), job.file.absolutePath)
                } else {
                    // Media3 1.8.0: consecutive clipped items, transcoded rather than transmuxed.
                    val sequence = EditedMediaItemSequence.Builder(items).build()
                    val composition = Composition.Builder(sequence)
                        .setTransmuxAudio(false)
                        .setTransmuxVideo(false)
                        .build()
                    transformer.start(composition, job.file.absolutePath)
                }
            } catch (e: Exception) { fail(job, "E_EXPORT", e) }
        }
    }

    private fun fail(job: Job, code: String, error: Exception) {
        if (active !== job) return
        active = null
        job.file.delete()
        job.promise.reject(code, error.message ?: "Video processing failed.", error)
    }

    override fun getExportProgress(promise: Promise) {
        main.post {
            val job = active
            if (job == null) { promise.resolve(-1.0); return@post }
            if (job.publishing) { promise.resolve(-2.0); return@post }
            try {
                val holder = ProgressHolder()
                val state = job.transformer?.getProgress(holder)
                promise.resolve(if (state == Transformer.PROGRESS_STATE_AVAILABLE) holder.progress.toDouble() else -1.0)
            } catch (e: Exception) { promise.reject("E_PROGRESS", e) }
        }
    }

    override fun cancelExport(promise: Promise) {
        main.post {
            val job = active
            if (job == null || job.publishing) { promise.resolve(false); return@post }
            try {
                job.transformer?.cancel()
                active = null
                job.file.delete()
                job.promise.reject("E_CANCELLED", "Video export cancelled.")
                promise.resolve(true)
            } catch (e: Exception) { promise.reject("E_CANCEL", e) }
        }
    }

    override fun invalidate() {
        main.post {
            val job = active
            if (job != null && !job.publishing) {
                try { job.transformer?.cancel() } catch (_: Exception) { }
                active = null
                job.file.delete()
                job.promise.reject("E_CANCELLED", "React Native instance closed.")
            }
        }
        super.invalidate()
    }

    private fun publish(source: File): String {
        val name = "IVEditor_${System.currentTimeMillis()}_${UUID.randomUUID().toString().take(8)}.mp4"
        if (Build.VERSION.SDK_INT >= 29) {
            val resolver = context.contentResolver
            val values = ContentValues().apply {
                put(MediaStore.Video.Media.DISPLAY_NAME, name)
                put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
                put(MediaStore.Video.Media.RELATIVE_PATH, "${Environment.DIRECTORY_MOVIES}/IVEditor")
                put(MediaStore.Video.Media.IS_PENDING, 1)
            }
            val target = resolver.insert(MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values)
                ?: throw IOException("Cannot create a gallery video.")
            try {
                val output = resolver.openOutputStream(target, "w") ?: throw IOException("Cannot open gallery output.")
                output.use { out -> source.inputStream().use { it.copyTo(out) } }
                val ready = ContentValues().apply { put(MediaStore.Video.Media.IS_PENDING, 0) }
                if (resolver.update(target, ready, null, null) <= 0) throw IOException("Cannot publish gallery video.")
                return target.toString()
            } catch (e: Exception) {
                try { resolver.delete(target, null, null) } catch (_: Exception) { }
                throw e
            }
        }
        @Suppress("DEPRECATION")
        val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES), "IVEditor")
        if (!dir.isDirectory && !dir.mkdirs()) throw IOException("Cannot create Movies/IVEditor.")
        val target = File(dir, name)
        try {
            source.copyTo(target, overwrite = false)
            MediaScannerConnection.scanFile(context, arrayOf(target.absolutePath), arrayOf("video/mp4"), null)
            return Uri.fromFile(target).toString()
        } catch (e: Exception) { target.delete(); throw e }
    }
}
