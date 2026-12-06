package com.iveditor.media

import android.Manifest
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetectorOptions
import com.google.mlkit.vision.face.FaceLandmark
import org.json.JSONObject
import java.io.File
import java.util.UUID

/** Still capture uses the actual preview pixels, not a screenshot of the UI.
 * All inference, compositing and file IO run off the main thread. */
internal object ArPhotoCapture {
    data class Effects(val filter: ArFilter, val strength: Int, val tone: ArMakeupGeometry.Tone,
        val blush: Boolean, val lips: Boolean) {
        val enabled get() = filter != ArFilter.NONE || (strength > 0 && (blush || lips))
    }
    data class Saved(val uri: String, val fileName: String, val width: Int, val height: Int, val faces: Int) {
        fun json(): String = JSONObject().put("uri",uri).put("fileName",fileName)
            .put("width",width).put("height",height).put("mimeType","image/jpeg").toString()
    }
    // Ownership of source stays with caller. Never draw stale preview landmarks or debug overlays.
    fun save(context: Context, source: Bitmap, settings: Effects): Saved {
        require(source.width in 1..8192 && source.height in 1..8192 && source.width.toLong()*source.height <= 12_000_000L) { "Unsupported preview dimensions." }
        val image = source.copy(Bitmap.Config.ARGB_8888, true) ?: error("Cannot copy camera image.")
        try {
            var applied = 0
            if (settings.enabled) {
                val detector = FaceDetection.getClient(FaceDetectorOptions.Builder()
                    .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_ACCURATE)
                    .setLandmarkMode(FaceDetectorOptions.LANDMARK_MODE_ALL).build())
                try {
                    val faces = Tasks.await(detector.process(InputImage.fromBitmap(image, 0)))
                    val canvas = Canvas(image)
                    val accessories = ArFilterRenderer()
                    val makeup = ArMakeupRenderer()
                    for (face in faces) {
                        fun point(type: Int) = face.getLandmark(type)?.position?.let { LiveFaceGeometry.Point(it.x,it.y) }
                        val pose = ArFilterGeometry.pose(LiveFaceGeometry.eyeGuide(point(FaceLandmark.LEFT_EYE),point(FaceLandmark.RIGHT_EYE)),image.width,image.height) ?: continue
                        val layout = ArMakeupGeometry.layout(pose,point(FaceLandmark.LEFT_CHEEK),point(FaceLandmark.RIGHT_CHEEK),
                            point(FaceLandmark.MOUTH_LEFT),point(FaceLandmark.MOUTH_RIGHT),point(FaceLandmark.MOUTH_BOTTOM))
                        val hasMakeup = settings.strength > 0 && ((settings.blush && layout.cheeks.isNotEmpty()) || (settings.lips && layout.lip != null))
                        if (settings.filter == ArFilter.NONE && !hasMakeup) continue
                        makeup.draw(canvas,pose,layout,settings.strength,settings.tone,settings.blush,settings.lips)
                        accessories.draw(canvas,settings.filter,pose)
                        applied++
                    }
                } finally { detector.close() }
                check(applied > 0) { "No suitable facial landmarks in this photo. Face the camera or choose None and turn makeup off." }
            }
            val name = "IVEditor_AR_${UUID.randomUUID()}.jpg"
            val uri = publish(context,image,name)
            return Saved(uri,name,image.width,image.height,applied)
        } finally { image.recycle() }
    }
    private fun publish(context: Context, image: Bitmap, name: String): String {
        if (Build.VERSION.SDK_INT >= 29) {
            val resolver=context.contentResolver
            val target=resolver.insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME,name)
                put(MediaStore.Images.Media.MIME_TYPE,"image/jpeg")
                put(MediaStore.Images.Media.RELATIVE_PATH,"${Environment.DIRECTORY_PICTURES}/IVEditor")
                put(MediaStore.Images.Media.IS_PENDING,1)
            }) ?: error("Cannot create gallery photo.")
            try {
                val stream=resolver.openOutputStream(target,"w") ?: error("Cannot open gallery photo.")
                stream.use { check(image.compress(Bitmap.CompressFormat.JPEG,95,it)) { "JPEG encoding failed." } }
                check(resolver.update(target,ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING,0) },null,null)>0) { "Cannot publish photo." }
                return target.toString()
            } catch (e: Throwable) {
                runCatching { resolver.delete(target,null,null) }; throw e
            }
        }
        check(context.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)==PackageManager.PERMISSION_GRANTED) { "Storage permission is required on Android 7–9." }
        val dir=File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES),"IVEditor")
        check(dir.isDirectory || dir.mkdirs()) { "Cannot create Pictures/IVEditor." }
        val dest=File(dir,name)
        try { dest.outputStream().use { check(image.compress(Bitmap.CompressFormat.JPEG,95,it)) { "JPEG encoding failed." } } }
        catch (e: Throwable) { dest.delete(); throw e }
        // The local file is readable immediately; gallery indexing is asynchronous.
        runCatching { MediaScannerConnection.scanFile(context,arrayOf(dest.absolutePath),arrayOf("image/jpeg"),null) }
        return Uri.fromFile(dest).toString()
    }
}
