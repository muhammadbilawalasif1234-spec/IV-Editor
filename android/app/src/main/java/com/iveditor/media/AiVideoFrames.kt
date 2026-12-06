package com.iveditor.media

import android.content.Context
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import java.io.File
import java.io.IOException
import kotlin.math.roundToInt

/** Bounded CPU inference for short SDR clips; all work runs off the UI thread. */
internal object AiVideoFrames {
    const val FRAME_MS = 100L
    const val FPS = 10
    const val MAX_INPUT_SIDE = 320
    const val MAX_DURATION_MS = 3000L
    data class Prepared(val frames: List<File>, val hasAudio: Boolean)

    fun prepare(context: Context, uri: Uri, start: Long, end: Long, dir: File,
                cancelled: () -> Boolean, progress: (Int) -> Unit): Prepared {
        require(end - start in 1000L..MAX_DURATION_MS && (end-start)%FRAME_MS == 0L)
        val retriever = MediaMetadataRetriever()
        try {
            retriever.setDataSource(context, uri)
            val duration = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()
                ?: throw IOException("Unknown video duration.")
            require(start >= 0 && end <= duration) { "Selected range exceeds the source duration." }
            val width = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull() ?: 0
            val height = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull() ?: 0
            require(width > 0 && height > 0 && width.toLong()*height <= 8_847_360) { "Select a video up to approximately 4K resolution." }
            val rotation = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
            val uprightW = if (rotation == 90 || rotation == 270) height else width
            val uprightH = if (rotation == 90 || rotation == 270) width else height
            val ratio = minOf(1.0, MAX_INPUT_SIDE.toDouble()/maxOf(uprightW,uprightH))
            fun even(n: Int) = ((n*ratio/2).roundToInt()*2).coerceIn(2,MAX_INPUT_SIDE)
            val w=even(uprightW); val h=even(uprightH)
            require(w >= 16 && h >= 16) { "Video aspect ratio is too extreme for AI enhancement." }
            val count = ((end-start)/FRAME_MS).toInt()
            val frames = ArrayList<File>(count)
            require(dir.mkdirs()) { "Cannot create temporary AI frame directory." }
            if(cancelled()) throw IOException("AI video export cancelled.")
            val started=android.os.SystemClock.elapsedRealtime()
            AiSuperResolution.open(context).use { session ->
                for(i in 0 until count) {
                    if(cancelled()) throw IOException("AI video export cancelled.")
                    val timeUs = (start+i*FRAME_MS+FRAME_MS/2)*1000
                    val raw = (if(Build.VERSION.SDK_INT >= 27) retriever.getScaledFrameAtTime(timeUs,MediaMetadataRetriever.OPTION_CLOSEST,w,h)
                               else retriever.getFrameAtTime(timeUs,MediaMetadataRetriever.OPTION_CLOSEST))
                        ?: throw IOException("Cannot decode frame ${i+1}.")
                    var prepared: Bitmap? = null
                    var rgb: Bitmap? = null
                    var enhanced: Bitmap? = null
                    try {
                        val scaled = Bitmap.createScaledBitmap(raw,w,h,true)
                        prepared=scaled
                        val input = if(scaled.config == Bitmap.Config.ARGB_8888) scaled else scaled.copy(Bitmap.Config.ARGB_8888,false)
                            ?: throw IOException("Cannot prepare AI input frame.")
                        rgb=input
                        if(cancelled()) throw IOException("AI video export cancelled.")
                        val result=AiSuperResolution.upscale(session,input)
                        enhanced=result
                        if(cancelled()) throw IOException("AI video export cancelled.")
                        val file=File(dir,"frame-${i.toString().padStart(3,'0')}.png")
                        file.outputStream().buffered().use { stream ->
                            require(result.compress(Bitmap.CompressFormat.PNG,100,stream)) { "Cannot write enhanced frame." }
                        }
                        frames.add(file)
                    } finally {
                        enhanced?.recycle()
                        if(rgb !== prepared && rgb !== raw) rgb?.recycle()
                        if(prepared !== raw) prepared?.recycle()
                        raw.recycle()
                    }
                    progress((i+1)*100/count)
                }
            }
            android.util.Log.d("IVPerformance", "AI video prepared $count frames in ${android.os.SystemClock.elapsedRealtime()-started} ms")
            return Prepared(frames,retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO)=="yes")
        } finally { retriever.release() }
    }
}
