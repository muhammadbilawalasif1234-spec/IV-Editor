package com.iveditor.media

import android.graphics.Bitmap
import android.os.SystemClock
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.common.MlKitException
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.objects.ObjectDetection
import com.google.mlkit.vision.objects.defaults.ObjectDetectorOptions
import java.util.concurrent.ExecutionException
import java.util.concurrent.TimeUnit

/** A successful local probe establishes readiness, not the presence of objects. */
internal object ObjectModelAvailability {
    private val lock = Any()
    fun prepare() = synchronized(lock) {
        val deadline = SystemClock.elapsedRealtime() + 120_000L
        while (true) {
            try { probe(); return@synchronized }
            catch (e: ExecutionException) {
                val cause = e.cause
                if (cause !is MlKitException || cause.errorCode != MlKitException.UNAVAILABLE) throw e
                check(SystemClock.elapsedRealtime() < deadline) {
                    "Object model is still preparing. Connect to the internet and retry."
                }
                Thread.sleep(1500)
            }
        }
    }
    private fun probe() {
        val detector = ObjectDetection.getClient(ObjectDetectorOptions.Builder()
            .setDetectorMode(ObjectDetectorOptions.SINGLE_IMAGE_MODE).enableMultipleObjects().enableClassification().build())
        val bitmap = try { Bitmap.createBitmap(320, 320, Bitmap.Config.ARGB_8888) }
            catch (e: Throwable) { detector.close(); throw e }
        val task = try { detector.process(InputImage.fromBitmap(bitmap, 0)) }
            catch (e: Throwable) { detector.close(); bitmap.recycle(); throw e }
        fun release() { runCatching { detector.close() }; bitmap.recycle() }
        try { Tasks.await(task, 20, TimeUnit.SECONDS) }
        finally {
            // A timed-out task can still own the bitmap. Release only after it completes.
            if (task.isComplete) release() else task.addOnCompleteListener { release() }
        }
    }
}
