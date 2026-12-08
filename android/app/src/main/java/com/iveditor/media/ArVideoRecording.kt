package com.iveditor.media

import android.Manifest
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.media.MediaMetadataRetriever
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.util.Log
import androidx.camera.video.FileOutputOptions
import androidx.camera.video.Recording
import androidx.camera.video.VideoRecordEvent
import androidx.camera.view.LifecycleCameraController
import androidx.camera.view.video.AudioConfig
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.FaceDetectorOptions
import com.google.mlkit.vision.face.FaceLandmark
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.util.UUID

/** All recording/Transformer state transitions occur on the main thread. Raw video is private.
 * The worker owns its files until it hands them to the main-thread encoder. */
@UnstableApi
internal class ArVideoRecording(
    private val context: Context, private val camera: LifecycleCameraController,
    private val effects: ArPhotoCapture.Effects, private val audio: Boolean,
    private val status: (String) -> Unit, private val done: (String?, String?) -> Unit
) {
    private val main = Handler(Looper.getMainLooper())
    private val dir = File(context.cacheDir, "iv-ar-video-${UUID.randomUUID()}")
    private val raw = File(dir,"raw.mp4")
    private val output = File(dir,"rendered.mp4")
    private var recording: Recording? = null
    private var transformer: Transformer? = null
    private var finished = false
    private var stopping = false
    private var publishing = false
    @Volatile private var cancelled = false
    val canStop: Boolean get() = recording != null && !stopping
    val canCancel: Boolean get() = !finished && !publishing && !cancelled
    private data class Prepared(val plan: ArVideoPlan.Plan, val frames: List<File>, val audio: Boolean)

    @Suppress("MissingPermission")
    fun start() {
        try {
            check(!audio || context.checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED) { "Microphone permission is required." }
            check(dir.mkdirs()) { "Cannot create private recording directory." }
            val options = FileOutputOptions.Builder(raw).setDurationLimitMillis(ArVideoPlan.MAX_MS).setFileSizeLimit(64L*1024*1024).build()
            val config = if (audio) AudioConfig.create(true) else AudioConfig.AUDIO_DISABLED
            recording = camera.startRecording(options,config,ContextCompat.getMainExecutor(context)) { event ->
                if (finished) return@startRecording
                when (event) {
                    is VideoRecordEvent.Start -> if (!stopping) status("Recording 0.0 / 5s")
                    is VideoRecordEvent.Status -> if (!stopping) {
                        val ms=event.recordingStats.recordedDurationNanos/1_000_000L
                        status("Recording ${ms/1000}.${(ms%1000)/100} / 5s")
                    }
                    is VideoRecordEvent.Finalize -> {
                        recording=null; stopping=true
                        if (cancelled) finish(null,"Recording cancelled.")
                        else if (event.hasError() && event.error != VideoRecordEvent.Finalize.ERROR_DURATION_LIMIT_REACHED) {
                            finish(null,"Camera recording failed (${event.error}). Try video mode again.")
                        } else if (!raw.isFile || raw.length()==0L) finish(null,"No video was recorded.")
                        else { status("Rendering AR frames…"); prepareAsync() }
                    }
                    else -> Unit
                }
            }
        } catch(e: Exception) { Log.e("IVArVideo","Start recording failed",e); finish(null,e.message ?: "Cannot start recording.") }
        catch(e: LinkageError) { finish(null,e.message ?: "Camera video unavailable.") }
    }
    fun stop() {
        if (!canStop) return
        stopping=true; status("Finishing recording…")
        recording?.stop()
    }
    fun cancel() {
        if (finished || publishing) return
        cancelled=true
        if (recording != null) { stop(); return }
        val encoder=transformer
        if (encoder != null) {
            transformer=null
            runCatching { encoder.cancel() }
            finish(null,"Recording cancelled.")
        }
        // Worker observes cancellation and owns cleanup until its completion callback.
    }
    private fun finish(json: String?, error: String?) {
        if (finished) return
        finished=true; recording=null; transformer=null
        dir.deleteRecursively()
        done(json,error)
    }
    private fun checkActive() { if(cancelled) throw IOException("Recording cancelled.") }
    private fun prepareAsync() {
        Thread({
            try {
                val prepared=prepare()
                main.post { if(cancelled) finish(null,"Recording cancelled.") else encode(prepared) }
            } catch(e: Exception) { Log.e("IVArVideo","Frame rendering failed",e); main.post { finish(null,e.message ?: "Unable to render video.") } }
            catch(e: LinkageError) { main.post { finish(null,"Face detection or video decoder unavailable.") } }
            catch(e: OutOfMemoryError) { main.post { finish(null,"Not enough memory to render video.") } }
        },"IVArVideoFrames").start()
    }
    private fun prepare(): Prepared {
        val retriever=MediaMetadataRetriever()
        try {
            retriever.setDataSource(raw.absolutePath)
            fun meta(key:Int)=retriever.extractMetadata(key)?.toIntOrNull() ?: 0
            val duration=retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
            val plan=ArVideoPlan.create(duration,meta(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH),meta(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT),meta(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION))
            val hasAudio=retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO)=="yes"
            require(!audio || hasAudio) { "Microphone audio was requested but no audio track was recorded." }
            val detector=if(effects.enabled) FaceModelAvailability.createAvailableDetector(context, FaceDetectorOptions.Builder()
                .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_ACCURATE).setLandmarkMode(FaceDetectorOptions.LANDMARK_MODE_ALL).build(), cancelled = { cancelled }) else null
            val accessories=ArFilterRenderer(); val makeup=ArMakeupRenderer()
            try {
                val frames=ArrayList<File>(plan.count); var appliedFrames=0
                for(i in 0 until plan.count) {
                    checkActive()
                    val source=(if(Build.VERSION.SDK_INT>=27) retriever.getScaledFrameAtTime(plan.timeUs(i),MediaMetadataRetriever.OPTION_CLOSEST,plan.width,plan.height)
                        else retriever.getFrameAtTime(plan.timeUs(i),MediaMetadataRetriever.OPTION_CLOSEST)) ?: error("Cannot decode frame ${i+1}.")
                    var scaled:Bitmap?=null; var editable:Bitmap?=null
                    try {
                        val s=Bitmap.createScaledBitmap(source,plan.width,plan.height,true); scaled=s
                        val frame=s.copy(Bitmap.Config.ARGB_8888,true) ?: error("Cannot prepare frame."); editable=frame
                        var applied=false
                        if(detector!=null) {
                            val faces=Tasks.await(detector.process(InputImage.fromBitmap(frame,0)))
                            checkActive()
                            val canvas=Canvas(frame)
                            for(face in faces) {
                                fun point(type:Int)=face.getLandmark(type)?.position?.let { LiveFaceGeometry.Point(it.x,it.y) }
                                val pose=ArFilterGeometry.pose(LiveFaceGeometry.eyeGuide(point(FaceLandmark.LEFT_EYE),point(FaceLandmark.RIGHT_EYE)),frame.width,frame.height) ?: continue
                                val layout=ArMakeupGeometry.layout(pose,point(FaceLandmark.LEFT_CHEEK),point(FaceLandmark.RIGHT_CHEEK),point(FaceLandmark.MOUTH_LEFT),point(FaceLandmark.MOUTH_RIGHT),point(FaceLandmark.MOUTH_BOTTOM))
                                val hasMakeup=effects.strength>0 && ((effects.blush && layout.cheeks.isNotEmpty()) || (effects.lips && layout.lip!=null))
                                if(effects.filter==ArFilter.NONE && !hasMakeup) continue
                                makeup.draw(canvas,pose,layout,effects.strength,effects.tone,effects.blush,effects.lips)
                                accessories.draw(canvas,effects.filter,pose); applied=true
                            }
                        }
                        if(applied) appliedFrames++
                        val file=File(dir,"frame-${i.toString().padStart(3,'0')}.png")
                        file.outputStream().buffered().use { check(frame.compress(Bitmap.CompressFormat.PNG,100,it)) { "Cannot save temporary frame." } }
                        frames.add(file)
                    } finally { editable?.recycle(); if(scaled!==source) scaled?.recycle(); source.recycle() }
                    main.post { if(!finished && !cancelled) status("Rendering ${i+1}/${plan.count} frames…") }
                }
                check(!effects.enabled || appliedFrames>0) { "No usable face landmarks in recording. Face the camera or turn effects off." }
                checkActive()
                return Prepared(plan,frames,audio && hasAudio)
            } finally { detector?.close() }
        } finally { retriever.release() }
    }
    private fun encode(prepared: Prepared) {
        try {
            checkActive(); status("Encoding MP4…")
            val items=prepared.frames.map { frame ->
                val item=MediaItem.Builder().setUri(Uri.fromFile(frame)).setMimeType(MimeTypes.IMAGE_PNG).setImageDurationMs(ArVideoPlan.FRAME_MS).build()
                EditedMediaItem.Builder(item).setFrameRate(ArVideoPlan.FPS).build()
            }
            val video=EditedMediaItemSequence.Builder(items).build()
            val composition=if(prepared.audio) {
                val clipping=MediaItem.ClippingConfiguration.Builder().setStartPositionMs(0).setEndPositionMs(prepared.plan.durationMs).build()
                val audioItem=EditedMediaItem.Builder(MediaItem.Builder().setUri(Uri.fromFile(raw)).setClippingConfiguration(clipping).build()).setRemoveVideo(true).build()
                Composition.Builder(video,EditedMediaItemSequence.Builder(audioItem).build()).setTransmuxAudio(false).setTransmuxVideo(false).build()
            } else Composition.Builder(video).setTransmuxVideo(false).build()
            val encoder=Transformer.Builder(context).setVideoMimeType(MimeTypes.VIDEO_H264).setAudioMimeType(MimeTypes.AUDIO_AAC)
                .addListener(object:Transformer.Listener {
                    override fun onCompleted(composition:Composition,exportResult:ExportResult) {
                        if(finished || cancelled) return
                        transformer=null; publishing=true; status("Saving to gallery…")
                        Thread({
                            try {
                                check(exportResult.videoFrameCount>0 && output.isFile && output.length()>0) { "No playable MP4 was encoded." }
                                val json=publish(prepared.audio)
                                main.post { finish(json,null) }
                            } catch(e:Exception) { main.post { finish(null,e.message ?: "Cannot save video.") } }
                        },"IVArVideoPublish").start()
                    }
                    override fun onError(composition:Composition,exportResult:ExportResult,exportException:ExportException) {
                        Log.e("IVArVideo","MP4 encoding failed",exportException); finish(null,exportException.message ?: "MP4 encoding failed.")
                    }
                }).build()
            transformer=encoder; encoder.start(composition,output.absolutePath)
        } catch(e:Exception) { finish(null,e.message ?: "Cannot encode video.") }
        catch(e:LinkageError) { finish(null,"Video encoder unavailable.") }
    }
    private fun publish(expectAudio:Boolean): String {
        val retriever=MediaMetadataRetriever()
        val width:Int; val height:Int; val duration:Long
        try {
            retriever.setDataSource(output.absolutePath)
            width=retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull() ?: 0
            height=retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull() ?: 0
            duration=retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0
            require(width in 32..960 && height in 32..960 && duration in 900L..5500L) { "Invalid encoded video metadata." }
            require(!expectAudio || retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO)=="yes") { "Encoded video lost its audio track." }
        } finally { retriever.release() }
        val name="IVEditor_AR_${UUID.randomUUID()}.mp4"
        val uri=if(Build.VERSION.SDK_INT>=29) {
            val resolver=context.contentResolver
            val target=resolver.insert(MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY),ContentValues().apply {
                put(MediaStore.Video.Media.DISPLAY_NAME,name); put(MediaStore.Video.Media.MIME_TYPE,"video/mp4")
                put(MediaStore.Video.Media.RELATIVE_PATH,"${Environment.DIRECTORY_MOVIES}/IVEditor"); put(MediaStore.Video.Media.IS_PENDING,1)
            }) ?: error("Cannot create gallery video.")
            try {
                val stream=resolver.openOutputStream(target,"w") ?: error("Cannot open gallery video.")
                stream.use { out -> output.inputStream().use { it.copyTo(out) } }
                check(resolver.update(target,ContentValues().apply { put(MediaStore.Video.Media.IS_PENDING,0) },null,null)>0) { "Cannot publish video." }
                target.toString()
            } catch(e:Exception) { runCatching { resolver.delete(target,null,null) }; throw e }
        } else {
            check(context.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)==PackageManager.PERMISSION_GRANTED) { "Storage permission required." }
            @Suppress("DEPRECATION")
            val folder=File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES),"IVEditor")
            check(folder.isDirectory || folder.mkdirs()) { "Cannot create Movies/IVEditor." }
            val target=File(folder,name)
            try { output.copyTo(target,overwrite=false); MediaScannerConnection.scanFile(context,arrayOf(target.absolutePath),arrayOf("video/mp4"),null); Uri.fromFile(target).toString() }
            catch(e:Exception) { target.delete(); throw e }
        }
        return JSONObject().put("uri",uri).put("fileName",name).put("mimeType","video/mp4").put("width",width).put("height",height).put("durationMs",duration).toString()
    }
}
