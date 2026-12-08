package com.iveditor.media

import android.app.Activity
import android.graphics.Bitmap
import android.util.Base64
import java.io.ByteArrayOutputStream
import com.arthenica.ffmpegkit.FFmpegKit
import com.arthenica.ffmpegkit.ReturnCode
import android.os.Process
import android.content.Intent
import android.provider.OpenableColumns
import com.facebook.react.bridge.BaseActivityEventListener
import androidx.media3.common.audio.AudioProcessor
import org.json.JSONObject
import android.Manifest
import android.content.ContentValues
import android.content.pm.PackageManager
import android.media.MediaMetadataRetriever
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.audio.ChannelMixingAudioProcessor
import androidx.media3.common.audio.ChannelMixingMatrix
import androidx.media3.common.audio.SonicAudioProcessor
import androidx.media3.effect.Presentation
import androidx.media3.common.util.UnstableApi
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import java.io.File
import java.io.IOException
import java.util.UUID
import org.json.JSONArray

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
        var mp3 = false
        @Volatile var cancelled = false
        var ffmpegSessionId: Long? = null
        var mp3Progress = -1.0
        var stagedInput: File? = null
        var aiFrames: File? = null
        @Volatile var aiProgress = 0.0
    }
    private var active: Job? = null
    private val cameraRequest = 41727
    private var cameraResult: Promise? = null
    private val audioRequest = 41726
    private var audioPicker: Promise? = null
    private val audioListener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode == cameraRequest) {
                val pending = cameraResult ?: return
                cameraResult = null
                if (resultCode != Activity.RESULT_OK) pending.resolve("")
                else {
                    val photo = data?.getStringExtra(LiveFaceCameraActivity.PHOTO_RESULT)
                    if (photo.isNullOrBlank()) pending.reject("E_CAMERA_RESULT","No captured photo returned.")
                    else pending.resolve(photo)
                }
                return
            }
            if (requestCode != audioRequest) return
            val promise = audioPicker ?: return
            audioPicker = null
            if (resultCode != Activity.RESULT_OK) { promise.resolve(""); return }
            val uri = data?.data
            if (uri == null) { promise.reject("E_AUDIO_PICK", "No audio document returned."); return }
            Thread({
                val retriever = MediaMetadataRetriever()
                try {
                    require(uri.scheme == "content") { "Select an audio document." }
                    retriever.setDataSource(context, uri)
                    require(retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO) == "yes") { "The selected file has no audio track." }
                    val duration = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toDoubleOrNull()
                        ?: throw IOException("Cannot determine audio duration.")
                    require(validTime(duration) && duration > 0) { "Unsupported audio duration." }
                    val name = context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
                        if (cursor.moveToFirst()) cursor.getString(0) else null
                    } ?: "Selected audio"
                    promise.resolve(JSONObject().put("uri", uri.toString()).put("label", name).put("durationMs", duration.toLong()).toString())
                } catch (e: Exception) { promise.reject("E_AUDIO_METADATA", e.message ?: "Cannot read audio.", e) }
                finally { try { retriever.release() } catch (_: Exception) {} }
            }, "IVAudioMetadata").start()
        }
    }
    init { context.addActivityEventListener(audioListener) }

    override fun prepareDetectionModel(kind: String, promise: Promise) {
        if (kind != "face" && kind != "object") { promise.reject("MODEL_UNKNOWN", "Unknown detection model."); return }
        Thread({
            try {
                if (kind == "face") FaceModelAvailability.createAvailableDetector(context, FaceModelAvailability.cameraOptions()).close()
                else ObjectModelAvailability.prepare()
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("MODEL_PREPARATION", e.message ?: "Detection model could not be prepared. Please retry.", e)
            } catch (e: LinkageError) {
                promise.reject("MODEL_PREPARATION", "Detection model is unavailable in this installation.", e)
            }
        }, "IVDetectionPreparation").start()
    }

    override fun openLiveCamera(promise: Promise) {
        main.post {
            val activity = context.currentActivity
            if (activity == null || activity.isFinishing || activity.isDestroyed) {
                promise.reject("E_CAMERA_ACTIVITY", "Open IVEditor before launching the camera.")
                return@post
            }
            if (active != null || audioPicker != null || cameraResult != null) {
                promise.reject("E_BUSY", "Finish the active media operation first.")
                return@post
            }
            try {
                cameraResult = promise
                activity.startActivityForResult(Intent(activity, LiveFaceCameraActivity::class.java), cameraRequest)
            } catch (e: Exception) {
                cameraResult = null
                promise.reject("E_CAMERA_LAUNCH", e.message ?: "Unable to open camera.", e)
            }
        }
    }

    override fun pickAudio(promise: Promise) {
        main.post {
            if (active != null || audioPicker != null || cameraResult != null) { promise.reject("E_BUSY", "Another operation is active."); return@post }
            val activity = context.currentActivity
            if (activity == null) { promise.reject("E_ACTIVITY", "Open the editor before selecting audio."); return@post }
            audioPicker = promise
            try {
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "audio/*"
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                activity.startActivityForResult(intent, audioRequest)
            } catch (e: Exception) { audioPicker = null; promise.reject("E_AUDIO_PICK", e.message ?: "Cannot open audio picker.", e) }
        }
    }

    private data class AudioPlan(val originalGain: Float, val musicGain: Float, val music: Clip?, val loop: Boolean)

    override fun audioToGallery(uri: String, durationMs: Double, settingsJson: String, promise: Promise) {
        try {
            require(validTime(durationMs) && durationMs > 0) { "Invalid video duration." }
            require(settingsJson.length <= 65536) { "Audio settings are too large." }
            val settings = JSONObject(settingsJson)
            val original = settings.getDouble("originalGain")
            val music = settings.getDouble("musicGain")
            require(original.isFinite() && music.isFinite() && original in 0.0..1.0 && music in 0.0..1.0 && original + music <= 1.000001) { "Invalid audio gains." }
            val loop = settings.getBoolean("loop")
            val track = if (music > 0) {
                val item = settings.getJSONObject("music")
                val source = item.getString("uri")
                val start = item.getDouble("startMs")
                val end = item.getDouble("endMs")
                require(Uri.parse(source).scheme in listOf("content", "file") && validTime(start) && validTime(end) && end > start) { "Invalid audio range." }
                Clip(source, start, minOf(end, start + durationMs))
            } else null
            exportClips(listOf(Clip(uri, 0.0, durationMs)), null, promise,
                AudioPlan(original.toFloat(), music.toFloat(), track, loop))
        } catch (e: Exception) { promise.reject("E_AUDIO_SETTINGS", e.message ?: "Invalid audio settings.", e) }
    }

    private fun gainProcessors(gain: Float): List<AudioProcessor> {
        val mixer = ChannelMixingAudioProcessor().apply {
            putChannelMixingMatrix(ChannelMixingMatrix.createForConstantGain(1, 2).scaleBy(gain))
            putChannelMixingMatrix(ChannelMixingMatrix.createForConstantGain(2, 2).scaleBy(gain))
        }
        val resampler = SonicAudioProcessor().apply { setOutputSampleRateHz(48000) }
        return listOf(mixer, resampler)
    }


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

    private data class Clip(val uri: String, val start: Double, val end: Double)

    override fun inspectVideo(uri: String, promise: Promise) {
        // Metadata access may block on a content provider; keep it off the UI thread.
        Thread({
            val retriever = MediaMetadataRetriever()
            try {
                val source = Uri.parse(uri)
                require(source.scheme == "content" || source.scheme == "file") { "Select a local video." }
                retriever.setDataSource(context, source)
                require(retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO) == "yes") { "The selected file has no video track." }
                val duration = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toDoubleOrNull()
                    ?: throw IOException("Cannot determine video duration.")
                require(validTime(duration) && duration > 0) { "Unsupported video duration." }
                promise.resolve(duration)
            } catch (e: Exception) { promise.reject("E_METADATA", e.message ?: "Cannot read video metadata.", e) }
            finally { try { retriever.release() } catch (_: Exception) {} }
        }, "IVVideoMetadata").start()
    }

    override fun composeToGallery(clipsJson: String, canvas: String, promise: Promise) {
        try {
            require(clipsJson.length <= 262144) { "Composition data is too large." }
            val size = when (canvas) {
                "landscape" -> 1280 to 720
                "portrait" -> 720 to 1280
                "square" -> 720 to 720
                else -> throw IllegalArgumentException("Unknown output canvas.")
            }
            val array = JSONArray(clipsJson)
            require(array.length() in 1..12) { "Use 1–12 clips." }
            val clips = (0 until array.length()).map { i ->
                val item = array.getJSONObject(i)
                Clip(item.getString("uri"), item.getDouble("startMs"), item.getDouble("endMs"))
            }
            exportClips(clips, size, promise)
        } catch (e: Exception) { promise.reject("E_COMPOSITION", e.message ?: "Invalid composition.", e) }
    }

    private fun exportRanges(uri: String, ranges: List<Pair<Double, Double>>, promise: Promise) {
        exportClips(ranges.map { (start, end) -> Clip(uri, start, end) }, null, promise)
    }

    private fun exportClips(clips: List<Clip>, canvas: Pair<Int, Int>?, promise: Promise, audio: AudioPlan? = null, blur: BlurPlan? = null) {
        main.post {
            if (active != null) {
                promise.reject("E_BUSY", "Another video export is active.")
                return@post
            }
            if (clips.isEmpty() || clips.size > (if (canvas == null) 2 else 12) || clips.any {
                    !validTime(it.start) || !validTime(it.end) || it.end <= it.start
                } || clips.sumOf { it.end - it.start } > 86_400_000.0) {
                promise.reject("E_RANGE", "Select valid video ranges (maximum source duration: 24 hours).")
                return@post
            }
            if (clips.any { val scheme = Uri.parse(it.uri).scheme; scheme != "content" && scheme != "file" }) {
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
                val items = clips.map { clip ->
                    val clipping = MediaItem.ClippingConfiguration.Builder()
                        .setStartPositionMs(clip.start.toLong())
                        .setEndPositionMs(clip.end.toLong())
                        .build()
                    val itemBuilder = MediaItem.Builder().setUri(Uri.parse(clip.uri))
                    if (blur == null) itemBuilder.setClippingConfiguration(clipping)
                    val item = itemBuilder.build()
                    val builder = EditedMediaItem.Builder(item)
                    if (canvas != null) {
                        // Each clip gets fresh processors: fit without cropping and normalize mono/stereo PCM.
                        val mixer = ChannelMixingAudioProcessor().apply {
                            putChannelMixingMatrix(ChannelMixingMatrix.createForConstantGain(1, 2))
                            putChannelMixingMatrix(ChannelMixingMatrix.createForConstantGain(2, 2))
                        }
                        val resampler = SonicAudioProcessor().apply { setOutputSampleRateHz(48000) }
                        builder.setEffects(Effects(listOf(mixer, resampler), listOf(
                            Presentation.createForWidthAndHeight(canvas.first, canvas.second, Presentation.LAYOUT_SCALE_TO_FIT)
                        )))
                    }
                    if (audio != null) {
                        builder.setRemoveAudio(audio.originalGain == 0f)
                        if (audio.originalGain > 0f) builder.setEffects(Effects(gainProcessors(audio.originalGain), emptyList()))
                    }
                    if (blur != null) builder.setEffects(Effects(emptyList(), listOf(TimedRegionBlur(blur, true), TimedRegionBlur(blur, false))))
                    builder.build()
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
                if (audio?.music != null) {
                    val track = audio.music
                    val clipping = MediaItem.ClippingConfiguration.Builder()
                        .setStartPositionMs(track.start.toLong()).setEndPositionMs(track.end.toLong()).build()
                    val musicItem = EditedMediaItem.Builder(MediaItem.Builder().setUri(Uri.parse(track.uri)).setClippingConfiguration(clipping).build())
                        .setRemoveVideo(true)
                        .setEffects(Effects(gainProcessors(audio.musicGain), emptyList()))
                        .build()
                    val videoSequence = EditedMediaItemSequence.Builder(items).build()
                    val musicSequence = EditedMediaItemSequence.Builder(musicItem).setIsLooping(audio.loop).build()
                    val composition = Composition.Builder(videoSequence, musicSequence)
                        .setTransmuxAudio(false).setTransmuxVideo(false).build()
                    transformer.start(composition, job.file.absolutePath)
                } else if (items.size == 1 && canvas == null) {
                    transformer.start(items.first(), job.file.absolutePath)
                } else {
                    // Media3 1.8.0: consecutive clipped items, transcoded rather than transmuxed.
                    val sequenceBuilder = EditedMediaItemSequence.Builder(items)
                    if (canvas != null) sequenceBuilder.experimentalSetForceAudioTrack(true)
                    val sequence = sequenceBuilder.build()
                    val composition = Composition.Builder(sequence)
                        .setTransmuxAudio(false)
                        .setTransmuxVideo(false)
                        .build()
                    transformer.start(composition, job.file.absolutePath)
                }
            } catch (e: Exception) { fail(job, "E_EXPORT", e) }
        }
    }

    override fun blurToGallery(uri: String, durationMs: Double, settingsJson: String, promise: Promise) {
        try {
            require(validTime(durationMs) && durationMs > 0 && settingsJson.length <= 4096) { "Invalid blur settings." }
            val settings = JSONObject(settingsJson)
            val start = settings.getDouble("startMs")
            val end = settings.getDouble("endMs")
            val strength = settings.getDouble("strength")
            require(validTime(start) && validTime(end) && end > start && end <= durationMs && strength in 1.0..100.0 && strength == strength.toInt().toDouble()) { "Invalid blur range or strength." }
            val region = settings.getJSONObject("region")
            val plan = BlurPlan(start.toLong()*1000, end.toLong()*1000,
                region.getDouble("left").toFloat(), region.getDouble("top").toFloat(),
                region.getDouble("right").toFloat(), region.getDouble("bottom").toFloat(), strength.toInt())
            exportClips(listOf(Clip(uri, 0.0, durationMs)), null, promise, blur = plan)
        } catch (e: Exception) { promise.reject("E_BLUR", e.message ?: "Invalid blur settings.", e) }
    }

    override fun blurFrame(uri: String, positionMs: Double, promise: Promise) {
        Thread({
            val retriever = MediaMetadataRetriever()
            var original: Bitmap? = null
            var scaled: Bitmap? = null
            try {
                val source = Uri.parse(uri)
                require(source.scheme in listOf("file", "content") && validTime(positionMs)) { "Invalid local video or position." }
                retriever.setDataSource(context, source)
                val duration = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: throw IOException("Unknown video duration.")
                require(positionMs < duration) { "Frame position outside video." }
                val width = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull() ?: 0
                val height = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull() ?: 0
                require(width > 0 && height > 0 && width.toLong()*height <= 33_554_432) { "Unsupported video frame size." }
                val rotation = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
                val uprightW = if (rotation == 90 || rotation == 270) height else width
                val uprightH = if (rotation == 90 || rotation == 270) width else height
                val scale = minOf(1.0, 720.0 / maxOf(uprightW, uprightH))
                val targetW = maxOf(1, (uprightW * scale).toInt())
                val targetH = maxOf(1, (uprightH * scale).toInt())
                original = if (Build.VERSION.SDK_INT >= 27) retriever.getScaledFrameAtTime(positionMs.toLong()*1000, MediaMetadataRetriever.OPTION_CLOSEST, targetW, targetH)
                    else {
                        require(width.toLong()*height <= 8_847_360) { "This Android version cannot safely preview such a large frame." }
                        retriever.getFrameAtTime(positionMs.toLong()*1000, MediaMetadataRetriever.OPTION_CLOSEST)
                    }
                val frame = original ?: throw IOException("Cannot decode preview frame.")
                val ratio = minOf(1.0, 720.0 / maxOf(frame.width, frame.height))
                val preview = Bitmap.createScaledBitmap(frame, maxOf(1,(frame.width*ratio).toInt()), maxOf(1,(frame.height*ratio).toInt()), true)
                scaled = preview
                val output = ByteArrayOutputStream()
                require(preview.compress(Bitmap.CompressFormat.JPEG, 82, output)) { "Cannot encode preview frame." }
                promise.resolve(JSONObject().put("uri", "data:image/jpeg;base64,"+Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)).put("width",preview.width).put("height",preview.height).toString())
            } catch (e: Exception) { promise.reject("E_BLUR_FRAME", e.message ?: "Cannot read video frame.", e) }
            finally { if (scaled !== original) scaled?.recycle(); original?.recycle(); try { retriever.release() } catch (_: Exception) {} }
        }, "IVBlurFrame").start()
    }

    override fun mp3ToMusic(uri: String, startMs: Double, endMs: Double, bitrate: Double, channels: Double, promise: Promise) {
        main.post {
            if (active != null || audioPicker != null || cameraResult != null) { promise.reject("E_BUSY", "Another operation is active."); return@post }
            if (!Process.is64Bit()) { promise.reject("E_ABI", "MP3 encoding requires a supported 64-bit Android device in this build."); return@post }
            if (!validTime(startMs) || !validTime(endMs) || endMs <= startMs ||
                bitrate !in listOf(128.0, 192.0, 256.0, 320.0) || channels !in listOf(1.0, 2.0)) {
                promise.reject("E_RANGE", "Invalid MP3 range, bitrate or channel count."); return@post
            }
            val source = Uri.parse(uri)
            if (source.scheme !in listOf("content", "file")) { promise.reject("E_URI", "Select a local video."); return@post }
            if (Build.VERSION.SDK_INT < 29 && context.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                promise.reject("E_PERMISSION", "Storage permission is required on Android 7–9."); return@post
            }
            val job = Job(File(context.cacheDir, "iv-audio-${UUID.randomUUID()}.mp3"), promise)
            job.mp3 = true
            val input = File(context.cacheDir, "iv-source-${UUID.randomUUID()}.media")
            job.stagedInput = input
            active = job
            Thread({
                try {
                    Mp3Export.stage(context, source, input) { job.cancelled }
                    main.post startEncoding@{
                        if (active !== job) { input.delete(); return@startEncoding }
                        if (job.cancelled) { finishMp3Failure(job, "E_CANCELLED", "Conversion cancelled."); return@startEncoding }
                        try {
                            val args = Mp3Arguments.arguments(input, job.file, startMs.toLong(), endMs.toLong(), bitrate.toInt(), channels.toInt())
                            val session = FFmpegKit.executeWithArgumentsAsync(args, { completed ->
                                main.post completeEncoding@{
                                    if (active !== job) return@completeEncoding
                                    if (job.cancelled || ReturnCode.isCancel(completed.returnCode)) {
                                        finishMp3Failure(job, "E_CANCELLED", "Conversion cancelled.")
                                    } else if (!ReturnCode.isSuccess(completed.returnCode)) {
                                        finishMp3Failure(job, "E_MP3", "MP3 conversion failed. Check that the video contains a supported audio track.")
                                    } else {
                                        job.publishing = true
                                        Thread({
                                            try {
                                                val result = Mp3Export.publish(context, job.file)
                                                main.post { if (active === job) { active = null; job.promise.resolve(result) } }
                                            } catch (e: Exception) {
                                                main.post { finishMp3Failure(job, "E_SAVE", e.message ?: "Cannot save MP3.") }
                                            } finally { job.file.delete(); input.delete() }
                                        }, "IVMp3Publish").start()
                                    }
                                }
                            }, { _ -> }, { statistics ->
                                val value = (100.0 * statistics.time.toDouble() / (endMs - startMs)).coerceIn(0.0, 99.0)
                                main.post { if (active === job && !job.publishing && value.isFinite()) job.mp3Progress = value }
                            })
                            job.ffmpegSessionId = session.sessionId
                        } catch (e: Exception) { finishMp3Failure(job, "E_MP3", e.message ?: "Cannot start MP3 encoder.") }
                        catch (e: LinkageError) {
                            android.util.Log.e(
                                "IVMp3Encoder",
                                "FFmpegKit initialization failed; SDK=${Build.VERSION.SDK_INT}; " +
                                    "ABIs=${Build.SUPPORTED_ABIS.joinToString()}; " +
                                    "process64Bit=${Process.is64Bit()}; " +
                                    "nativeLibraryDir=${context.applicationInfo.nativeLibraryDir}",
                                e
                            )
                            finishMp3Failure(job, "E_ENCODER", "MP3 encoder native libraries could not be loaded. Check IVMp3Encoder in logcat.")
                        }
                    }
                } catch (e: Exception) {
                    main.post { finishMp3Failure(job, if (job.cancelled) "E_CANCELLED" else "E_MP3_INPUT", if (job.cancelled) "Conversion cancelled." else e.message ?: "Cannot read the source video.") }
                }
            }, "IVMp3Input").start()
        }
    }

    override fun aiVideoToGallery(uri: String, startMs: Double, endMs: Double, promise: Promise) {
        main.post {
            if (active != null || audioPicker != null || cameraResult != null) { promise.reject("E_BUSY", "Another operation is active."); return@post }
            if (!validTime(startMs) || !validTime(endMs) || endMs-startMs !in 1000.0..3000.0 || (endMs-startMs)%100.0 != 0.0) {
                promise.reject("E_RANGE", "Select a 1–3 second AI video segment in 100 ms steps."); return@post
            }
            val source=Uri.parse(uri)
            if (source.scheme !in listOf("content","file")) { promise.reject("E_URI","Select a local video."); return@post }
            if (Build.VERSION.SDK_INT < 29 && context.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                promise.reject("E_PERMISSION","Storage permission is required on Android 7–9."); return@post
            }
            val job=Job(File(context.cacheDir,"iv-ai-${UUID.randomUUID()}.mp4"),promise)
            val dir=File(context.cacheDir,"iv-ai-frames-${UUID.randomUUID()}")
            job.aiFrames=dir
            active=job
            Thread({
                try {
                    val prepared=AiVideoFrames.prepare(context,source,startMs.toLong(),endMs.toLong(),dir,{job.cancelled}) { p -> job.aiProgress=p*0.75 }
                    main.post finishPreparation@{
                        if(active !== job) { dir.deleteRecursively(); return@finishPreparation }
                        if(job.cancelled) { fail(job,"E_CANCELLED",IOException("AI video export cancelled.")); return@finishPreparation }
                        try {
                            val items=prepared.frames.map { frame ->
                                val item=MediaItem.Builder().setUri(Uri.fromFile(frame)).setMimeType(MimeTypes.IMAGE_PNG)
                                    .setImageDurationMs(AiVideoFrames.FRAME_MS).build()
                                EditedMediaItem.Builder(item).setFrameRate(AiVideoFrames.FPS).build()
                            }
                            val video=EditedMediaItemSequence.Builder(items).build()
                            val composition=if(prepared.hasAudio) {
                                val clipping=MediaItem.ClippingConfiguration.Builder().setStartPositionMs(startMs.toLong()).setEndPositionMs(endMs.toLong()).build()
                                val audioItem=EditedMediaItem.Builder(MediaItem.Builder().setUri(source).setClippingConfiguration(clipping).build()).setRemoveVideo(true).build()
                                Composition.Builder(video,EditedMediaItemSequence.Builder(audioItem).build()).setTransmuxAudio(false).setTransmuxVideo(false).build()
                            } else Composition.Builder(video).setTransmuxVideo(false).build()
                            val transformer=Transformer.Builder(context).setVideoMimeType(MimeTypes.VIDEO_H264).setAudioMimeType(MimeTypes.AUDIO_AAC)
                                .addListener(object:Transformer.Listener {
                                    override fun onCompleted(composition: Composition, exportResult: ExportResult) {
                                        if(active !== job) return
                                        job.publishing=true
                                        Thread({
                                            try {
                                                require(job.file.isFile && job.file.length()>0 && exportResult.videoFrameCount>0) { "No playable AI video was exported." }
                                                val result=publish(job.file)
                                                main.post { if(active === job) { active=null; job.promise.resolve(result) } }
                                            } catch(e:Exception) { main.post { fail(job,"E_SAVE",e) } }
                                            finally { job.file.delete(); dir.deleteRecursively() }
                                        },"IVAiPublish").start()
                                    }
                                    override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) {
                                        fail(job,"E_AI_VIDEO",exportException)
                                    }
                                }).build()
                            job.transformer=transformer
                            transformer.start(composition,job.file.absolutePath)
                        } catch(e:Exception) { fail(job,"E_AI_VIDEO",e) }
                    }
                } catch(e:Throwable) {
                    dir.deleteRecursively()
                    main.post { fail(job,if(job.cancelled) "E_CANCELLED" else "E_AI_VIDEO",IOException(e.message ?: "AI video processing failed.",e)) }
                }
            },"IVAiFrames").start()
        }
    }

    override fun faceBlurToGallery(uri: String, startMs: Double, endMs: Double, strength: Double, padding: Double, cover: Boolean, coverEmpty: Boolean, promise: Promise) {
        main.post {
            if (active != null || audioPicker != null || cameraResult != null) { promise.reject("E_BUSY", "Another operation is active."); return@post }
            if (!validTime(startMs) || !validTime(endMs) || endMs-startMs !in 1000.0..5000.0 || (endMs-startMs)%100.0 != 0.0) {
                promise.reject("E_RANGE", "Select a 1–5 second face blur segment in 100 ms steps."); return@post
            }
            if (!strength.isFinite() || strength !in 1.0..100.0 || strength%1.0!=0.0 || !padding.isFinite() || padding !in 0.0..60.0 || padding%1.0!=0.0) {
                promise.reject("E_SETTINGS","Invalid face blur strength or padding."); return@post
            }
            val source=Uri.parse(uri)
            if (source.scheme !in listOf("content","file")) { promise.reject("E_URI","Select a local video."); return@post }
            if (Build.VERSION.SDK_INT < 29 && context.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                promise.reject("E_PERMISSION","Storage permission is required on Android 7–9."); return@post
            }
            val job=Job(File(context.cacheDir,"iv-face-${UUID.randomUUID()}.mp4"),promise)
            val dir=File(context.cacheDir,"iv-face-frames-${UUID.randomUUID()}")
            job.aiFrames=dir
            active=job
            Thread({
                try {
                    val prepared=FaceBlurFrames.prepare(context,source,startMs.toLong(),endMs.toLong(),strength.toInt(),padding.toInt(),cover,coverEmpty,dir,{job.cancelled}) { p -> job.aiProgress=p*0.75 }
                    main.post finishPreparation@{
                        if(active !== job) { dir.deleteRecursively(); return@finishPreparation }
                        if(job.cancelled) { fail(job,"E_CANCELLED",IOException("Face blur export cancelled.")); return@finishPreparation }
                        try {
                            val items=prepared.frames.map { frame ->
                                val item=MediaItem.Builder().setUri(Uri.fromFile(frame)).setMimeType(MimeTypes.IMAGE_PNG)
                                    .setImageDurationMs(FaceBlurFrames.FRAME_MS).build()
                                EditedMediaItem.Builder(item).setFrameRate(FaceBlurFrames.FPS).build()
                            }
                            val video=EditedMediaItemSequence.Builder(items).build()
                            val composition=if(prepared.hasAudio) {
                                val clipping=MediaItem.ClippingConfiguration.Builder().setStartPositionMs(startMs.toLong()).setEndPositionMs(endMs.toLong()).build()
                                val audioItem=EditedMediaItem.Builder(MediaItem.Builder().setUri(source).setClippingConfiguration(clipping).build()).setRemoveVideo(true).build()
                                Composition.Builder(video,EditedMediaItemSequence.Builder(audioItem).build()).setTransmuxAudio(false).setTransmuxVideo(false).build()
                            } else Composition.Builder(video).setTransmuxVideo(false).build()
                            val transformer=Transformer.Builder(context).setVideoMimeType(MimeTypes.VIDEO_H264).setAudioMimeType(MimeTypes.AUDIO_AAC)
                                .addListener(object:Transformer.Listener {
                                    override fun onCompleted(composition: Composition, exportResult: ExportResult) {
                                        if(active !== job) return
                                        job.publishing=true
                                        Thread({
                                            try {
                                                require(job.file.isFile && job.file.length()>0 && exportResult.videoFrameCount>0) { "No playable face-blurred video was exported." }
                                                val result=publish(job.file)
                                                main.post { if(active === job) { active=null; job.promise.resolve(result) } }
                                            } catch(e:Exception) { main.post { fail(job,"E_SAVE",e) } }
                                            finally { job.file.delete(); dir.deleteRecursively() }
                                        },"IVFacePublish").start()
                                    }
                                    override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) {
                                        fail(job,"E_FACE_BLUR",exportException)
                                    }
                                }).build()
                            job.transformer=transformer
                            transformer.start(composition,job.file.absolutePath)
                        } catch(e:Exception) { fail(job,"E_FACE_BLUR",e) }
                    }
                } catch(e:Throwable) {
                    android.util.Log.e("IVFaceBlur", "Face blur processing failed", e)
                    dir.deleteRecursively()
                    main.post { fail(job,if(job.cancelled) "E_CANCELLED" else "E_FACE_BLUR",IOException(e.message ?: "Face blur processing failed.",e)) }
                }
            },"IVFaceFrames").start()
        }
    }

    override fun objectBlurToGallery(uri: String, startMs: Double, endMs: Double, strength: Double, padding: Double, cover: Boolean, coverEmpty: Boolean, category: String, confidence: Double, promise: Promise) {
        main.post {
            if (active != null || audioPicker != null || cameraResult != null) { promise.reject("E_BUSY", "Another operation is active."); return@post }
            if (!validTime(startMs) || !validTime(endMs) || endMs-startMs !in 1000.0..5000.0 || (endMs-startMs)%100.0 != 0.0) {
                promise.reject("E_RANGE", "Select a 1–5 second object blur segment in 100 ms steps."); return@post
            }
            if (!strength.isFinite() || strength !in 1.0..100.0 || strength%1.0!=0.0 || !padding.isFinite() || padding !in 0.0..60.0 || padding%1.0!=0.0) {
                promise.reject("E_SETTINGS","Invalid object blur strength or padding."); return@post
            }
            if (!confidence.isFinite() || confidence%1.0!=0.0 || confidence !in 0.0..100.0 || !ObjectBlurSelection.valid(category,confidence.toInt())) {
                promise.reject("E_SETTINGS","Invalid object category or classification confidence."); return@post
            }
            val source=Uri.parse(uri)
            if (source.scheme !in listOf("content","file")) { promise.reject("E_URI","Select a local video."); return@post }
            if (Build.VERSION.SDK_INT < 29 && context.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                promise.reject("E_PERMISSION","Storage permission is required on Android 7–9."); return@post
            }
            val job=Job(File(context.cacheDir,"iv-object-${UUID.randomUUID()}.mp4"),promise)
            val dir=File(context.cacheDir,"iv-object-frames-${UUID.randomUUID()}")
            job.aiFrames=dir
            active=job
            Thread({
                try {
                    val prepared=ObjectBlurFrames.prepare(context,source,startMs.toLong(),endMs.toLong(),strength.toInt(),padding.toInt(),cover,coverEmpty,category,confidence.toInt(),dir,{job.cancelled}) { p -> job.aiProgress=p*0.75 }
                    main.post finishPreparation@{
                        if(active !== job) { dir.deleteRecursively(); return@finishPreparation }
                        if(job.cancelled) { fail(job,"E_CANCELLED",IOException("Object blur export cancelled.")); return@finishPreparation }
                        try {
                            val items=prepared.frames.map { frame ->
                                val item=MediaItem.Builder().setUri(Uri.fromFile(frame)).setMimeType(MimeTypes.IMAGE_PNG)
                                    .setImageDurationMs(ObjectBlurFrames.FRAME_MS).build()
                                EditedMediaItem.Builder(item).setFrameRate(ObjectBlurFrames.FPS).build()
                            }
                            val video=EditedMediaItemSequence.Builder(items).build()
                            val composition=if(prepared.hasAudio) {
                                val clipping=MediaItem.ClippingConfiguration.Builder().setStartPositionMs(startMs.toLong()).setEndPositionMs(endMs.toLong()).build()
                                val audioItem=EditedMediaItem.Builder(MediaItem.Builder().setUri(source).setClippingConfiguration(clipping).build()).setRemoveVideo(true).build()
                                Composition.Builder(video,EditedMediaItemSequence.Builder(audioItem).build()).setTransmuxAudio(false).setTransmuxVideo(false).build()
                            } else Composition.Builder(video).setTransmuxVideo(false).build()
                            val transformer=Transformer.Builder(context).setVideoMimeType(MimeTypes.VIDEO_H264).setAudioMimeType(MimeTypes.AUDIO_AAC)
                                .addListener(object:Transformer.Listener {
                                    override fun onCompleted(composition: Composition, exportResult: ExportResult) {
                                        if(active !== job) return
                                        job.publishing=true
                                        Thread({
                                            try {
                                                require(job.file.isFile && job.file.length()>0 && exportResult.videoFrameCount>0) { "No playable object-blurred video was exported." }
                                                val result=publish(job.file)
                                                main.post { if(active === job) { active=null; job.promise.resolve(result) } }
                                            } catch(e:Exception) { main.post { fail(job,"E_SAVE",e) } }
                                            finally { job.file.delete(); dir.deleteRecursively() }
                                        },"IVObjectPublish").start()
                                    }
                                    override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) {
                                        fail(job,"E_OBJECT_BLUR",exportException)
                                    }
                                }).build()
                            job.transformer=transformer
                            transformer.start(composition,job.file.absolutePath)
                        } catch(e:Exception) { fail(job,"E_OBJECT_BLUR",e) }
                    }
                } catch(e:Throwable) {
                    android.util.Log.e("IVObjectBlur", "Object blur processing failed", e)
                    dir.deleteRecursively()
                    main.post { fail(job,if(job.cancelled) "E_CANCELLED" else "E_OBJECT_BLUR",IOException(e.message ?: "Object blur processing failed.",e)) }
                }
            },"IVObjectFrames").start()
        }
    }

    // Development-only USB reverse tunnel; no provider credentials enter Android.
    override fun saveGeneratedVideo(jobId: String, token: String, promise: Promise) {
        if ((context.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) == 0) {
            promise.reject("E_GENERATED", "AI generation is available only in debug builds."); return
        }
        if (!jobId.matches(Regex("[a-f0-9-]{36}")) || !token.matches(Regex("[a-f0-9]{64}"))) {
            promise.reject("E_GENERATED", "Invalid generation session."); return
        }
        Thread({
            var temp: File? = null
            var connection: java.net.HttpURLConnection? = null
            try {
                val file = File.createTempFile("generated_", ".mp4", context.cacheDir)
                temp = file
                val conn = java.net.URL("http://127.0.0.1:8787/jobs/$jobId/video").openConnection() as java.net.HttpURLConnection
                connection = conn
                conn.instanceFollowRedirects = false
                conn.connectTimeout = 15000
                conn.readTimeout = 30000
                conn.setRequestProperty("Authorization", "Bearer $token")
                require(conn.responseCode == 200) { "Download failed (HTTP ${conn.responseCode})." }
                require(conn.contentType?.substringBefore(';') == "video/mp4") { "Expected MP4 video." }
                val limit = 64L * 1024 * 1024
                val expected = conn.contentLengthLong
                require(expected in 1..limit) { "Invalid video size." }
                conn.inputStream.use { input -> file.outputStream().use { output ->
                    val buffer = ByteArray(65536)
                    var total = 0L
                    while (true) {
                        val n = input.read(buffer)
                        if (n < 0) break
                        total += n
                        require(total <= limit) { "Video exceeds download limit." }
                        output.write(buffer, 0, n)
                    }
                    require(total == expected) { "Incomplete video download." }
                } }
                val retriever = MediaMetadataRetriever()
                try {
                    retriever.setDataSource(file.absolutePath)
                    require(retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO) == "yes") { "Downloaded file has no video track." }
                    require((retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L) > 0L) { "Invalid video duration." }
                } finally { retriever.release() }
                promise.resolve(publish(file))
            } catch (e: Exception) {
                promise.reject("E_GENERATED", e.message ?: "Could not save generated video.", e)
            } finally { connection?.disconnect(); temp?.delete() }
        }, "IVGeneratedVideo").start()
    }

    private fun finishMp3Failure(job: Job, code: String, message: String) {
        if (active !== job) return
        active = null
        job.stagedInput?.delete()
        job.file.delete()
        job.promise.reject(code, message)
    }

    private fun fail(job: Job, code: String, error: Exception) {
        if (active !== job) return
        active = null
        job.file.delete()
        job.aiFrames?.deleteRecursively()
        job.promise.reject(code, error.message ?: "Video processing failed.", error)
    }

    override fun getExportProgress(promise: Promise) {
        main.post {
            val job = active
            if (job == null) { promise.resolve(-1.0); return@post }
            if (job.publishing) { promise.resolve(-2.0); return@post }
            if (job.mp3) { promise.resolve(job.mp3Progress); return@post }
            if(job.aiFrames != null && job.transformer == null) { promise.resolve(job.aiProgress); return@post }
            try {
                val holder = ProgressHolder()
                val state = job.transformer?.getProgress(holder)
                promise.resolve(if(job.aiFrames != null) { if(state == Transformer.PROGRESS_STATE_AVAILABLE) 75.0+holder.progress*0.25 else 75.0 } else if (state == Transformer.PROGRESS_STATE_AVAILABLE) holder.progress.toDouble() else -1.0)
            } catch (e: Exception) { promise.reject("E_PROGRESS", e) }
        }
    }

    override fun cancelExport(promise: Promise) {
        main.post {
            val job = active
            if (job == null || job.publishing) { promise.resolve(false); return@post }
            try {
                if (job.mp3) {
                    if (job.cancelled) { promise.resolve(false); return@post }
                    job.cancelled = true
                    job.ffmpegSessionId?.let { FFmpegKit.cancel(it) }
                    promise.resolve(true)
                    return@post
                }
                if(job.aiFrames != null && job.transformer == null) {
                    if(job.cancelled) { promise.resolve(false); return@post }
                    job.cancelled=true; promise.resolve(true); return@post
                }
                job.transformer?.cancel()
                active = null
                job.aiFrames?.deleteRecursively()
                job.file.delete()
                job.promise.reject("E_CANCELLED", "Video export cancelled.")
                promise.resolve(true)
            } catch (e: Exception) { promise.reject("E_CANCEL", e) }
        }
    }

    override fun invalidate() {
        context.removeActivityEventListener(audioListener)
        main.post {
            cameraResult?.reject("E_CANCELLED", "React Native instance closed.")
            cameraResult = null
            audioPicker?.reject("E_CANCELLED", "React Native instance closed.")
            audioPicker = null
            val job = active
            if (job != null && !job.publishing) {
                if (job.mp3) {
                    job.cancelled = true
                    try { job.ffmpegSessionId?.let { FFmpegKit.cancel(it) } } catch (_: Exception) {}
                } else if(job.aiFrames != null && job.transformer == null) {
                    job.cancelled=true
                } else {
                    try { job.transformer?.cancel() } catch (_: Exception) {}
                    active = null
                    job.aiFrames?.deleteRecursively()
                    job.file.delete()
                    job.promise.reject("E_CANCELLED", "React Native instance closed.")
                }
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
