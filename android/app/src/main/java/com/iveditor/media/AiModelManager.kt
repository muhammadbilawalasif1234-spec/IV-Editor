package com.iveditor.media

import android.content.Context
import android.os.StatFs
import com.facebook.react.bridge.Promise
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

internal object AiModelManager {
    data class Model(
        val id: String,
        val fileName: String,
        val bytes: Long,
        val sha256: String,
        val url: String,
    )

    val models = listOf(
        Model("super-resolution", "super-resolution-10.onnx", 240078L,
            "85f36ff88cc504a24af5e0602148bc56a8aa09a58eca8c0da2756f3e8186035e",
            "https://huggingface.co/onnxmodelzoo/super-resolution-10/resolve/main/super-resolution-10.onnx"),
        Model("background-removal", "u2netp.onnx", 4574861L,
            "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8",
            "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx"),
        Model("object-removal", "migan_pipeline_v2.onnx", 28079181L,
            "6f1f3530a1a2324b19752018ce756088b07973cda8d7d890034ace5c8a48c40b",
            "https://huggingface.co/andraniksargsyan/migan/resolve/406830d0fa60666da0071c342ad2fbc8f30c5c64/migan_pipeline_v2.onnx"),
    )

    private class Download {
        val waiters = mutableListOf<Promise>()
        @Volatile var cancelled = false
        var committed = false
        @Volatile var bytes = 0L
        @Volatile var connection: HttpURLConnection? = null
    }
    private val lock = Any()
    private val downloads = ConcurrentHashMap<String, Download>()
    private val executor = Executors.newFixedThreadPool(3)
    private data class Verified(val length: Long, val modified: Long)
    private val verified = ConcurrentHashMap<String, Verified>()

    fun dir(context: Context): File = File(context.filesDir, "ai-models").apply { mkdirs() }

    fun file(context: Context, id: String): File? {
        val model = models.firstOrNull { it.id == id } ?: return null
        val file = File(dir(context), model.fileName)
        if (!file.isFile || file.length() != model.bytes) return null
        return if (sha256(file) == model.sha256) file else null
    }

    fun load(context: Context, id: String): ByteArray {
        val file = file(context, id) ?: error("AI model is missing or damaged. Select the feature again to prepare it.")
        return file.readBytes()
    }

    // Status is a UI hint only. Actual downloads and inference always check SHA-256.
    private fun available(context: Context, model: Model): Boolean {
        val target = File(dir(context), model.fileName)
        if (!target.isFile || target.length() != model.bytes) {
            verified.remove(model.id); return false
        }
        val stamp = Verified(target.length(), target.lastModified())
        if (verified[model.id] == stamp) return true
        val valid = runCatching { file(context, model.id) != null }.getOrDefault(false)
        if (valid) verified[model.id] = stamp else verified.remove(model.id)
        return valid
    }

    fun status(context: Context): JSONArray = JSONArray().apply {
        for (model in models) {
            val job = downloads[model.id]
            val downloaded = available(context, model)
            put(JSONObject().put("id", model.id).put("name", model.fileName)
                .put("sizeBytes", model.bytes).put("downloaded", downloaded)
                .put("downloading", job != null).put("cancelling", job?.cancelled == true)
                .put("downloadedBytes", if (downloaded) model.bytes else job?.bytes ?: 0L))
        }
    }

    fun getStatus(context: Context, promise: Promise) {
        // Separate short status work from the download pool so progress cannot starve.
        statusExecutor.execute {
            try { promise.resolve(status(context).toString()) }
            catch (e: Exception) { promise.reject("MODEL_STATUS", "Unable to check AI models.", e) }
        }
    }
    private val statusExecutor = Executors.newSingleThreadExecutor()

    fun cancel(id: String): Boolean {
        val job = synchronized(lock) {
            val current = downloads[id] ?: return false
            if (current.committed) return false
            current.cancelled = true
            current
        }
        // Disconnect off the caller thread; the worker owns cleanup and completion.
        job.connection?.let { connection -> statusExecutor.execute { runCatching { connection.disconnect() } } }
        return true
    }

    fun download(context: Context, id: String, promise: Promise) {
        val model = models.firstOrNull { it.id == id }
        if (model == null) { promise.reject("MODEL_UNKNOWN", "Unknown AI model."); return }
        val job = synchronized(lock) {
            downloads[id]?.let { existing ->
                if (existing.cancelled) promise.reject("MODEL_CANCELLED", "Download is stopping. Try again shortly.")
                else existing.waiters.add(promise)
                return
            }
            Download().also { it.waiters.add(promise); downloads[id] = it }
        }
        val app = context.applicationContext
        executor.execute {
            val directory = File(app.filesDir, "ai-models")
            val target = File(directory, model.fileName)
            val temp = File(directory, model.fileName + ".part")
            var failure: Exception? = null
            try {
                directory.mkdirs()
                require(directory.isDirectory) { "Cannot create private model storage." }
                checkCancelled(job)
                if (file(app, id) == null) {
                    verified.remove(id)
                    temp.delete()
                    require(StatFs(directory.absolutePath).availableBytes >= model.bytes + 16L * 1024 * 1024) {
                        "Not enough storage for this AI model. Free some space and retry."
                    }
                    val connection = openHttps(model.url, job)
                    try {
                        val length = connection.contentLengthLong
                        require(length < 0 || length == model.bytes) { "Unexpected model download size." }
                        connection.inputStream.use { input ->
                            temp.outputStream().use { output ->
                                ModelTransfer.copy(input, output, model.bytes, { checkCancelled(job) }) { copied -> job.bytes = copied }
                                output.fd.sync()
                            }
                        }
                        require(job.bytes == model.bytes) { "Model download was interrupted. Please retry." }
                    } finally { connection.disconnect(); job.connection = null }
                    require(sha256(temp) == model.sha256) { "Model integrity check failed. Please retry." }
                    synchronized(lock) {
                        checkCancelled(job)
                        // Same-directory rename is atomic on Android's private filesystem.
                        android.system.Os.rename(temp.absolutePath, target.absolutePath)
                        job.committed = true
                    }
                } else synchronized(lock) { checkCancelled(job); job.committed = true }
            } catch (e: Exception) { failure = e }
            finally {
                runCatching { temp.delete() }
                val waiters = synchronized(lock) {
                    downloads.remove(id, job)
                    job.waiters.toList()
                }
                val error = failure
                if (error == null) {
                    try {
                        val result = status(app).toString()
                        waiters.forEach { it.resolve(result) }
                    } catch (e: Exception) { waiters.forEach { it.reject("MODEL_STATUS", "Unable to check installed model.", e) } }
                } else if (job.cancelled || error is InterruptedException) {
                    waiters.forEach { it.reject("MODEL_CANCELLED", "Model download cancelled.") }
                } else {
                    waiters.forEach { it.reject("MODEL_DOWNLOAD", error.message ?: "Model download failed. Check your connection and retry.", error) }
                }
            }
        }
    }

    private fun checkCancelled(job: Download) {
        if (job.cancelled) throw InterruptedException("Model download cancelled.")
    }

    private fun openHttps(source: String, job: Download): HttpURLConnection {
        var url = URL(source)
        repeat(8) {
            checkCancelled(job)
            require(url.protocol == "https") { "Model downloads require HTTPS." }
            val connection = (url.openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = 30_000; readTimeout = 30_000
                setRequestProperty("Accept", "application/octet-stream")
                setRequestProperty("Accept-Encoding", "identity")
            }
            job.connection = connection
            try {
                checkCancelled(job)
                val code = connection.responseCode
                if (code in 200..299) return connection
                if (code !in listOf(301, 302, 303, 307, 308)) error("Model download failed (HTTP $code).")
                url = URL(url, connection.getHeaderField("Location") ?: error("Invalid model redirect."))
            } catch (e: Exception) { connection.disconnect(); job.connection = null; throw e }
            connection.disconnect(); job.connection = null
        }
        error("Too many model download redirects.")
    }

    fun delete(context: Context, id: String): Boolean = synchronized(lock) {
        val model = models.firstOrNull { it.id == id } ?: return false
        if (downloads.containsKey(id)) return false // never delete an active worker's temp file
        verified.remove(id)
        File(dir(context), model.fileName + ".part").delete()
        File(dir(context), model.fileName).let { !it.exists() || it.delete() }
    }

    fun sha256(file: File): String = ModelTransfer.sha256(file)
}
