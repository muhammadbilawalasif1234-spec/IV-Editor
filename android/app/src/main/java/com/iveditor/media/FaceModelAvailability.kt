package com.iveditor.media

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.common.moduleinstall.ModuleInstall
import com.google.android.gms.common.moduleinstall.ModuleInstallRequest
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetector
import com.google.mlkit.vision.face.FaceDetectorOptions
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

internal object FaceModelAvailability {
    private val lock = Any()
    private val main = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()

    fun prepare(context: Context, onStatus: (String) -> Unit,
        onReady: (FaceDetector) -> Unit, onError: (String) -> Unit, cancelled: () -> Boolean = { false }) {
        val app = context.applicationContext
        worker.execute {
            try {
                if (cancelled()) return@execute
                val detector = createAvailableDetector(app, cameraOptions(), onStatus = { message -> main.post { onStatus(message) } }, cancelled = cancelled)
                main.post { onReady(detector) }
            } catch (e: Exception) {
                main.post { onError(e.message ?: "Face detection could not be prepared. Please retry.") }
            } catch (e: LinkageError) {
                main.post { onError("Face detection is unavailable in this installation.") }
            }
        }
    }

    fun createAvailableDetector(context: Context, options: FaceDetectorOptions,
        onStatus: (String) -> Unit = {}, cancelled: () -> Boolean = { false }): FaceDetector {
        check(Looper.myLooper() != Looper.getMainLooper()) { "Prepare face detection on a worker thread." }
        check(GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(context) == ConnectionResult.SUCCESS) {
            "Google Play services are unavailable or need updating."
        }
        val detector = FaceDetection.getClient(options)
        try {
            synchronized(lock) {
                val client = ModuleInstall.getClient(context.applicationContext)
                fun available(): Boolean {
                    if (cancelled()) throw InterruptedException("Preparation cancelled.")
                    return Tasks.await(client.areModulesAvailable(detector), 15, TimeUnit.SECONDS).areModulesAvailable()
                }
                if (!available()) {
                    onStatus("Preparing AR filters… Downloading face model automatically.")
                    // The task acknowledges an installation request; it is not proof of completion.
                    Tasks.await(client.installModules(ModuleInstallRequest.newBuilder().addApi(detector).build()), 30, TimeUnit.SECONDS)
                    val deadline = SystemClock.elapsedRealtime() + 120_000L
                    while (!available()) {
                        check(SystemClock.elapsedRealtime() < deadline) {
                            "Face model is still preparing. Check your connection and retry."
                        }
                        Thread.sleep(1000)
                    }
                }
            }
            return detector
        } catch (e: Exception) {
            runCatching { detector.close() }
            throw IllegalStateException(e.message ?: "Face detection could not be prepared.", e)
        } catch (e: LinkageError) {
            runCatching { detector.close() }
            throw IllegalStateException("Face detection is unavailable in this installation.", e)
        }
    }

    fun cameraOptions() = FaceDetectorOptions.Builder()
        .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST)
        .setLandmarkMode(FaceDetectorOptions.LANDMARK_MODE_ALL)
        .enableTracking().build()
}
