package com.iveditor.media

import android.Manifest
import android.content.ContentValues
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorSpace
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.media.ExifInterface
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.OutputStream
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException

/** All decoding/encoding and file IO run on a single worker, never the JS or UI thread. */
class IVImageProcessorModule(private val context: ReactApplicationContext) : NativeIVImageProcessorSpec(context) {
    companion object {
        const val NAME = "NativeIVImageProcessor"
        private const val MAX_PIXELS = 12_000_000L
        private const val MAX_SIDE = 8192
        private const val MAX_BYTES = 64L * 1024 * 1024
    }
    private val executor = Executors.newSingleThreadExecutor()
    private val root = File(context.cacheDir, "iv-photo-sessions")
    private data class Session(val dir: File, val original: File, val previews: MutableList<File> = mutableListOf(), val drafts: MutableList<File> = mutableListOf(), val checkpoint: AiPhotoCheckpoint = AiPhotoCheckpoint(dir))
    private val sessions = mutableMapOf<String, Session>()
    override fun getName() = NAME

    override fun getAiModelStatus(promise: Promise) {
        AiModelManager.getStatus(context, promise)
    }

    override fun downloadAiModel(modelId: String, promise: Promise) {
        AiModelManager.download(context, modelId, promise)
    }

    override fun cancelAiModelDownload(modelId: String, promise: Promise) {
        promise.resolve(AiModelManager.cancel(modelId))
    }

    override fun deleteAiModel(modelId: String, promise: Promise) {
        promise.resolve(AiModelManager.delete(context, modelId))
    }

    private fun work(promise: Promise, block: () -> Unit) {
        try {
            executor.execute {
                try { block() }
                catch (e: OutOfMemoryError) { promise.reject("IMAGE_MEMORY", "Not enough memory to process this image. Try a smaller image.", e) }
                catch (e: Exception) { promise.reject("IMAGE_PROCESSING", e.message ?: "Image operation failed.", e) }
            }
        } catch (e: RejectedExecutionException) { promise.reject("IMAGE_CLOSED", "Image processor is no longer available.", e) }
    }
    private fun session(id: String): Session = sessions[id] ?: error("Editing session has expired. Reopen the image.")
    private fun checkSize(w: Int, h: Int) {
        require(w in 1..MAX_SIDE && h in 1..MAX_SIDE && w.toLong() * h <= MAX_PIXELS) { "Supported size is up to 12 megapixels and 8192 pixels per side." }
    }
    private fun copySource(uriString: String, file: File) {
        val uri = Uri.parse(uriString)
        require(uri.scheme == "file" || uri.scheme == "content") { "Only local file/content URIs are supported." }
        val input = context.contentResolver.openInputStream(uri) ?: error("Cannot open selected image.")
        input.use { source ->
            file.outputStream().use { output ->
                val buffer = ByteArray(64 * 1024)
                var size = 0L
                while (true) {
                    val read = source.read(buffer)
                    if (read < 0) break
                    size += read
                    require(size <= MAX_BYTES) { "Source file exceeds the 64 MB limit." }
                    output.write(buffer, 0, read)
                }
                require(size > 0) { "Selected file is empty." }
            }
        }
    }
    private fun decode(file: File): Bitmap {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.absolutePath, bounds)
        require(bounds.outMimeType == "image/jpeg" || bounds.outMimeType == "image/png") { "This phase supports static JPEG and PNG images only." }
        checkSize(bounds.outWidth, bounds.outHeight)
        if (Build.VERSION.SDK_INT >= 28) {
            return ImageDecoder.decodeBitmap(ImageDecoder.createSource(file)) { decoder, info, _ ->
                checkSize(info.size.width, info.size.height)
                decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE)
                decoder.setTargetColorSpace(ColorSpace.get(ColorSpace.Named.SRGB))
            }
        }
        // Android 7/8: BitmapFactory does not apply JPEG EXIF orientation.
        val bitmap = BitmapFactory.decodeFile(file.absolutePath, BitmapFactory.Options().apply { inPreferredConfig = Bitmap.Config.ARGB_8888 }) ?: error("Image decode failed.")
        try {
            val orientation = if (bounds.outMimeType == "image/jpeg") ExifInterface(file.absolutePath).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL) else ExifInterface.ORIENTATION_NORMAL
            val matrix = Matrix()
            when (orientation) {
                ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.setScale(-1f, 1f)
                ExifInterface.ORIENTATION_ROTATE_180 -> matrix.setRotate(180f)
                ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.setScale(1f, -1f)
                ExifInterface.ORIENTATION_TRANSPOSE -> { matrix.setRotate(90f); matrix.postScale(-1f, 1f) }
                ExifInterface.ORIENTATION_ROTATE_90 -> matrix.setRotate(90f)
                ExifInterface.ORIENTATION_TRANSVERSE -> { matrix.setRotate(-90f); matrix.postScale(-1f, 1f) }
                ExifInterface.ORIENTATION_ROTATE_270 -> matrix.setRotate(-90f)
            }
            if (matrix.isIdentity) return bitmap
            val oriented = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
            if (oriented !== bitmap) bitmap.recycle()
            return oriented
        } catch (e: Throwable) { bitmap.recycle(); throw e }
    }
    private fun number(obj: JSONObject, key: String): Int {
        val value = obj.get(key) as? Number ?: error("$key must be an integer.")
        val n = value.toDouble()
        require(n.isFinite() && n >= Int.MIN_VALUE && n <= Int.MAX_VALUE && n == n.toInt().toDouble()) { "$key must be an integer." }
        return n.toInt()
    }
    private fun adjustmentValues(op: JSONObject): AdjustmentValues {
        require(op.getString("type") == "adjust") { "Invalid adjustment operation." }
        val v = op.getJSONObject("values")
        return AdjustmentValues(number(v,"brightness"),number(v,"contrast"),number(v,"saturation"),
            number(v,"exposure"),number(v,"warmth"),number(v,"sharpness"),number(v,"highlights"),
            number(v,"shadows"),number(v,"tint"),number(v,"vignette"))
    }
    private fun adjust(bitmap: Bitmap, values: AdjustmentValues): Bitmap {
        if (values.isNeutral()) return bitmap
        val w=bitmap.width; val h=bitmap.height
        val math=PhotoAdjustments(values,w,h)
        val output=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888)
        output.setHasAlpha(bitmap.hasAlpha())
        try {
            var above=IntArray(w); var current=IntArray(w); var below=IntArray(w)
            val row=IntArray(w)
            bitmap.getPixels(current,0,w,0,0,w,1)
            current.copyInto(above)
            bitmap.getPixels(below,0,w,0,1.coerceAtMost(h-1),w,1)
            for (y in 0 until h) {
                math.processRow(y,above,current,below,row)
                output.setPixels(row,0,w,0,y,w,1)
                val reusable=above; above=current; current=below; below=reusable
                bitmap.getPixels(below,0,w,0,(y+2).coerceAtMost(h-1),w,1)
            }
            return output
        } catch (e: Throwable) { output.recycle(); throw e }
    }
    private fun filter(bitmap: Bitmap, op: JSONObject): Bitmap {
        val math = PhotoFilters(op.getString("preset"), number(op, "intensity"))
        if (math.isIdentity) return bitmap
        val w = bitmap.width; val h = bitmap.height
        val output = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        output.setHasAlpha(bitmap.hasAlpha())
        try {
            val row = IntArray(w)
            for (y in 0 until h) {
                bitmap.getPixels(row, 0, w, 0, y, w, 1)
                math.processRow(row)
                output.setPixels(row, 0, w, 0, y, w, 1)
            }
            return output
        } catch (e: Throwable) { output.recycle(); throw e }
    }
    /** Drafts use the latest committed preview, not earlier draft pixels. No history mutation. */
    private fun editingDraft(s: Session, op: JSONObject): JSONObject {
        val kind = op.getString("type")
        require(kind == "adjust" || kind == "filter") { "Unsupported draft operation." }
        val source=s.previews.lastOrNull() ?: File(s.dir,"original-preview.png")
        val bounds=BitmapFactory.Options().apply { inJustDecodeBounds=true }
        BitmapFactory.decodeFile(source.absolutePath,bounds)
        checkSize(bounds.outWidth,bounds.outHeight)
        var sample=1
        while (maxOf(bounds.outWidth,bounds.outHeight)/sample >= 2048) sample*=2
        var bitmap=BitmapFactory.decodeFile(source.absolutePath,BitmapFactory.Options().apply {
            inSampleSize=sample; inPreferredConfig=Bitmap.Config.ARGB_8888
        }) ?: error("Cannot decode adjustment preview.")
        val file=File(s.dir,"draft-${UUID.randomUUID()}.png")
        try {
            val longest=maxOf(bitmap.width,bitmap.height)
            if (longest>1024) {
                val scale=1024.0/longest
                val scaled=Bitmap.createScaledBitmap(bitmap,(bitmap.width*scale).toInt().coerceAtLeast(1),(bitmap.height*scale).toInt().coerceAtLeast(1),true)
                if (scaled !== bitmap) { bitmap.recycle(); bitmap=scaled }
            }
            val next=if (kind == "filter") filter(bitmap,op) else adjust(bitmap,adjustmentValues(op))
            if (next !== bitmap) { bitmap.recycle(); bitmap=next }
            file.outputStream().use { encode(bitmap,"png",100,it) }
            val data=result(Uri.fromFile(file).toString(),file.name,"image/png",bitmap.width,bitmap.height,file.length())
            s.drafts.add(file)
            while (s.drafts.size>2) s.drafts.removeAt(0).delete()
            return data
        } catch (e: Throwable) { file.delete(); throw e }
        finally { bitmap.recycle() }
    }
    // Cache a private copy rather than retaining a temporary gallery URI in undo history.
    private fun stageBackground(s: Session, uri: String): JSONObject {
        val files=s.dir.listFiles()?.filter { it.name.startsWith("background-") } ?: emptyList()
        require(files.size<8) { "Maximum 8 background imports per session. Reopen the photo to start a new session." }
        val id=UUID.randomUUID().toString(); val file=File(s.dir,"background-$id")
        try {
            copySource(uri,file)
            require(files.sumOf { it.length() }+file.length()<=256L*1024*1024) { "Background cache limit exceeded." }
            decode(file).recycle()
            return JSONObject().put("backgroundId",id)
        } catch(e:Throwable) { file.delete(); throw e }
    }
    private fun aiBackground(s:Session, bitmap:Bitmap, op:JSONObject):Bitmap {
        var background:Bitmap?=null
        try {
            val color=when(op.getString("mode")) {
                "transparent" -> null
                "color" -> { val value=op.getString("color"); require(Regex("#[0-9a-fA-F]{6}").matches(value)) { "Invalid background color." }; Color.parseColor(value) }
                "image" -> {
                    val id=op.getString("backgroundId")
                    require(Regex("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}").matches(id)) { "Invalid background image ID." }
                    val file=File(s.dir,"background-$id"); require(file.isFile) { "Background image is missing from this session." }
                    background=decode(file); null
                }
                else -> error("Invalid background mode.")
            }
            return AiBackgroundRemoval.apply(context,bitmap,color,background)
        } catch(e:LinkageError) {
            android.util.Log.e("IVAiBackground","ONNX initialization failed",e)
            throw IllegalStateException("AI runtime could not load. Check Android logs (IVAiBackground).",e)
        } finally { background?.recycle() }
    }
    private fun isOpaque(bitmap: Bitmap): Boolean {
        if (!bitmap.hasAlpha()) return true
        val row=IntArray(bitmap.width)
        for(y in 0 until bitmap.height) {
            bitmap.getPixels(row,0,bitmap.width,0,y,bitmap.width,1)
            if(row.any { (it ushr 24) != 255 }) return false
        }
        return true
    }
    private fun render(s: Session, operationsJson: String): Bitmap {
        val operations = JSONArray(operationsJson)
        require(operations.length() <= 40) { "Maximum 40 operations per session." }
        val keys = List(operations.length()) { operations.getJSONObject(it).toString() }
        val started = android.os.SystemClock.elapsedRealtime()
        val cached = s.checkpoint.restore(keys) { decode(it) }
        val first = cached?.first ?: 0
        var bitmap = cached?.second ?: decode(s.original)
        try {
            for (i in first until operations.length()) {
                val op = operations.getJSONObject(i)
                val next = when (op.getString("type")) {
                    "rotate" -> {
                        val d = number(op, "degrees")
                        require(d == 90 || d == -90) { "Invalid rotation." }
                        Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, Matrix().apply { setRotate(d.toFloat()) }, true)
                    }
                    "flip" -> {
                        val matrix = Matrix().apply { when (op.getString("axis")) {
                            "horizontal" -> setScale(-1f, 1f)
                            "vertical" -> setScale(1f, -1f)
                            else -> error("Invalid flip axis.")
                        } }
                        Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, false)
                    }
                    "crop" -> {
                        val x = number(op,"x"); val y = number(op,"y")
                        val w = number(op,"width"); val h = number(op,"height")
                        require(x >= 0 && y >= 0 && w > 0 && h > 0 && x.toLong()+w <= bitmap.width && y.toLong()+h <= bitmap.height) { "Crop rectangle is outside the current image." }
                        Bitmap.createBitmap(bitmap, x, y, w, h)
                    }
                    "adjust" -> adjust(bitmap, adjustmentValues(op))
                    "filter" -> filter(bitmap, op)
                    "aiObjectRemoval" -> {
                        require(number(op,"width")==bitmap.width && number(op,"height")==bitmap.height) { "Object selection no longer matches image dimensions." }
                        try { AiObjectRemoval.apply(context,bitmap,number(op,"cols"),number(op,"rows"),op.getString("mask")) }
                        catch(e:LinkageError) {
                            android.util.Log.e("IVAiObjectRemoval","ONNX initialization failed",e)
                            throw IllegalStateException("AI runtime could not load. Check Android logs (IVAiObjectRemoval).",e)
                        }
                    }
                    "aiBackground" -> aiBackground(s,bitmap,op)
                    "aiUpscale" -> {
                        checkSize(bitmap.width*3,bitmap.height*3)
                        try { AiSuperResolution.upscale(context,bitmap) }
                        catch (e: LinkageError) {
                            android.util.Log.e("IVAiUpscale","ONNX Runtime initialization failed",e)
                            throw IllegalStateException("AI native runtime could not be loaded. Check Android logs (IVAiUpscale).",e)
                        }
                    }
                    "resize" -> {
                        val w = number(op,"width"); val h = number(op,"height")
                        checkSize(w,h)
                        Bitmap.createScaledBitmap(bitmap, w, h, true)
                    }
                    else -> error("Unsupported image operation.")
                }
                if (next !== bitmap) { bitmap.recycle(); bitmap = next }
                // Only store expensive AI boundaries, never ordinary edits or drafts.
                // PNG round trips can alter translucent RGB through premultiplication;
                // bypass those outputs to preserve the existing alpha pipeline exactly.
                if (op.getString("type") in setOf("aiUpscale", "aiBackground", "aiObjectRemoval") && isOpaque(bitmap)) {
                    s.checkpoint.store(keys.subList(0,i+1)) { encode(bitmap,"png",100,it) }
                }
            }
            android.util.Log.d("IVPerformance", "Photo render: ${operations.length()} ops, $first cached, ${android.os.SystemClock.elapsedRealtime()-started} ms")
            return bitmap
        } catch (e: Throwable) { bitmap.recycle(); throw e }
    }
    private fun encode(bitmap: Bitmap, format: String, quality: Int, output: OutputStream) {
        var flattened: Bitmap? = null
        try {
            val source = if (format == "jpeg" && bitmap.hasAlpha()) {
                Bitmap.createBitmap(bitmap.width, bitmap.height, Bitmap.Config.ARGB_8888).also {
                    flattened = it
                    Canvas(it).apply { drawColor(Color.WHITE); drawBitmap(bitmap, 0f, 0f, null) }
                }
            } else bitmap
            val encoding = if (format == "jpeg") Bitmap.CompressFormat.JPEG else Bitmap.CompressFormat.PNG
            check(source.compress(encoding, quality, output)) { "Image encoding failed." }
        } finally { flattened?.recycle() }
    }
    private fun result(uri: String, name: String, mime: String, w: Int, h: Int, bytes: Long): JSONObject = JSONObject()
        .put("uri",uri).put("fileName",name).put("mimeType",mime).put("width",w).put("height",h).put("fileSizeBytes",bytes)

    private fun preview(s: Session, ops: String, initial: Boolean = false): JSONObject {
        val bitmap = render(s, ops)
        val file = File(s.dir, if (initial) "original-preview.png" else "preview-${UUID.randomUUID()}.png")
        try {
            file.outputStream().use { encode(bitmap, "png", 100, it) }
            val data = result(Uri.fromFile(file).toString(), file.name, "image/png", bitmap.width, bitmap.height, file.length())
            // Preserve original-preview and the latest two edited previews for the image loader.
            if (!initial) { s.previews.add(file); while (s.previews.size > 2) s.previews.removeAt(0).delete() }
            return data
        } catch (e: Throwable) { file.delete(); throw e }
        finally { bitmap.recycle() }
    }
    override fun openSession(uri: String, promise: Promise) = work(promise) {
        // Remove abandoned sessions from earlier app runs, not active sessions.
        root.mkdirs()
        val activeDirs = sessions.values.map { it.dir }.toSet()
        root.listFiles()?.filter { it !in activeDirs && System.currentTimeMillis() - it.lastModified() > 24L*60*60*1000 }?.forEach { it.deleteRecursively() }
        val id = UUID.randomUUID().toString()
        val dir = File(root,id)
        check(dir.mkdirs()) { "Unable to create editing cache." }
        val s = Session(dir,File(dir,"original"))
        try {
            copySource(uri,s.original)
            val initial = preview(s,"[]",true).put("sessionId",id)
            sessions[id] = s
            promise.resolve(initial.toString())
        } catch (e: Throwable) { dir.deleteRecursively(); throw e }
    }
    override fun renderPreview(sessionId: String, operationsJson: String, promise: Promise) = work(promise) {
        val s=session(sessionId)
        val data=if (operationsJson.trimStart().startsWith("{")) {
            val request=JSONObject(operationsJson)
            if(request.has("stageBackground")) stageBackground(s,request.getString("stageBackground"))
            else editingDraft(s,request.getJSONObject("draft"))
        } else preview(s,operationsJson)
        promise.resolve(data.toString())
    }
    override fun closeSession(sessionId: String, promise: Promise) = work(promise) {
        sessions.remove(sessionId)?.dir?.deleteRecursively()
        promise.resolve(null)
    }
    override fun exportImage(sessionId: String, operationsJson: String, format: String, quality: Double, promise: Promise) = work(promise) {
        require(format == "jpeg" || format == "png") { "Invalid output format." }
        require(quality.isFinite() && quality in 1.0..100.0 && quality == quality.toInt().toDouble()) { "Quality must be 1–100." }
        val s = session(sessionId)
        val bitmap = render(s,operationsJson)
        val name = "IVEditor_${UUID.randomUUID()}.${if(format == "jpeg") "jpg" else "png"}"
        val mime = if(format == "jpeg") "image/jpeg" else "image/png"
        val temp = File(s.dir,name)
        try {
            temp.outputStream().use { encode(bitmap,format,quality.toInt(),it) }
            val width = bitmap.width; val height = bitmap.height; val bytes = temp.length()
            if (Build.VERSION.SDK_INT >= 29) {
                val resolver = context.contentResolver
                val values = ContentValues().apply {
                    put(MediaStore.Images.Media.DISPLAY_NAME,name)
                    put(MediaStore.Images.Media.MIME_TYPE,mime)
                    put(MediaStore.Images.Media.RELATIVE_PATH,"${Environment.DIRECTORY_PICTURES}/IVEditor")
                    put(MediaStore.Images.Media.IS_PENDING,1)
                }
                val uri = resolver.insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY),values) ?: error("Cannot create gallery image.")
                try {
                    val output = resolver.openOutputStream(uri,"w") ?: error("Cannot write gallery image.")
                    output.use { out -> temp.inputStream().use { it.copyTo(out) } }
                    check(resolver.update(uri,ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING,0) },null,null) > 0) { "Cannot publish gallery image." }
                } catch (e: Throwable) { resolver.delete(uri,null,null); throw e }
                promise.resolve(result(uri.toString(),name,mime,width,height,bytes).toString())
            } else {
                check(context.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED) { "Storage permission required on Android 7–9." }
                val directory = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES),"IVEditor")
                check(directory.isDirectory || directory.mkdirs()) { "Cannot create Pictures/IVEditor." }
                val dest = File(directory,name)
                try { temp.copyTo(dest,overwrite=false) } catch (e: Exception) { dest.delete(); throw e }
                MediaScannerConnection.scanFile(context,arrayOf(dest.absolutePath),arrayOf(mime)) { _, uri ->
                    // The file is saved even if the old media scanner cannot immediately index it.
                    promise.resolve(result((uri ?: Uri.fromFile(dest)).toString(),name,mime,width,height,bytes).toString())
                }
            }
        } finally { bitmap.recycle(); temp.delete() }
    }
    override fun invalidate() {
        // Finish queued work and clean only this module's session files.
        try { executor.execute { sessions.values.forEach { it.dir.deleteRecursively() }; sessions.clear() } }
        catch (_: RejectedExecutionException) { }
        executor.shutdown()
        super.invalidate()
    }
}
