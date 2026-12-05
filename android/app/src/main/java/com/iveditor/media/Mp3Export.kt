package com.iveditor.media

import android.content.ContentValues
import android.content.Context
import android.media.MediaScannerConnection
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import java.io.File
import java.io.IOException
import java.util.UUID

/** Local-only input staging and atomic publishing. No FFmpeg command shell is used. */
internal object Mp3Export {
    private const val MAX_INPUT_BYTES = 2L * 1024 * 1024 * 1024
    fun stage(context: Context, source: Uri, target: File, cancelled: () -> Boolean) {
        require(source.scheme == "content" || source.scheme == "file") { "Select a local video." }
        val input = context.contentResolver.openInputStream(source)
            ?: throw IOException("Cannot open the selected video.")
        input.use { stream ->
            target.outputStream().buffered().use { out ->
                val buffer = ByteArray(128 * 1024)
                var total = 0L
                while (true) {
                    if (cancelled()) throw IOException("Conversion cancelled.")
                    val read = stream.read(buffer)
                    if (read < 0) break
                    total += read
                    if (total > MAX_INPUT_BYTES) throw IOException("MP3 conversion supports input files up to 2 GiB.")
                    out.write(buffer, 0, read)
                }
                if (total == 0L) throw IOException("The selected file is empty.")
            }
        }
    }
    fun publish(context: Context, source: File): String {
        require(source.isFile && source.length() > 0L) { "No MP3 data was generated." }
        val extractor = MediaExtractor()
        try {
            extractor.setDataSource(source.absolutePath)
            val track = (0 until extractor.trackCount).firstOrNull { i ->
                extractor.getTrackFormat(i).getString(MediaFormat.KEY_MIME) == "audio/mpeg"
            } ?: throw IOException("The encoder produced no MP3 audio track.")
            extractor.selectTrack(track)
            require(extractor.sampleTime >= 0L) { "No playable MP3 audio samples were generated." }
        } finally { extractor.release() }
        val name = "IVEditor_${System.currentTimeMillis()}_${UUID.randomUUID().toString().take(8)}.mp3"
        if (Build.VERSION.SDK_INT >= 29) {
            val resolver = context.contentResolver
            val values = ContentValues().apply {
                put(MediaStore.Audio.Media.DISPLAY_NAME, name)
                put(MediaStore.Audio.Media.MIME_TYPE, "audio/mpeg")
                put(MediaStore.Audio.Media.RELATIVE_PATH, "${Environment.DIRECTORY_MUSIC}/IVEditor")
                put(MediaStore.Audio.Media.IS_MUSIC, 1)
                put(MediaStore.Audio.Media.IS_PENDING, 1)
            }
            val target = resolver.insert(MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values)
                ?: throw IOException("Cannot create the audio file.")
            try {
                val output = resolver.openOutputStream(target, "w") ?: throw IOException("Cannot open audio output.")
                output.use { out -> source.inputStream().use { it.copyTo(out) } }
                val ready = ContentValues().apply { put(MediaStore.Audio.Media.IS_PENDING, 0) }
                if (resolver.update(target, ready, null, null) <= 0) throw IOException("Cannot publish audio.")
                return target.toString()
            } catch (e: Exception) {
                try { resolver.delete(target, null, null) } catch (_: Exception) {}
                throw e
            }
        }
        @Suppress("DEPRECATION")
        val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MUSIC), "IVEditor")
        if (!dir.isDirectory && !dir.mkdirs()) throw IOException("Cannot create Music/IVEditor.")
        val target = File(dir, name)
        try {
            source.copyTo(target, overwrite = false)
            MediaScannerConnection.scanFile(context, arrayOf(target.absolutePath), arrayOf("audio/mpeg"), null)
            return Uri.fromFile(target).toString()
        } catch (e: Exception) { target.delete(); throw e }
    }
}
