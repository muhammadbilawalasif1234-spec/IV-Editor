package com.iveditor.media

import android.content.Context
import android.graphics.Bitmap
import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import ai.onnxruntime.TensorInfo
import java.nio.FloatBuffer
import java.security.MessageDigest

/** CPU neural inference on the existing photo worker, with overlap padding and bounded memory. */
internal object AiSuperResolution {
    private const val ASSET = "models/super-resolution-10.onnx"
    private const val SHA256 = "85f36ff88cc504a24af5e0602148bc56a8aa09a58eca8c0da2756f3e8186035e"
    /** Each job owns its session; never share mutable state across workers. */
    fun open(context: Context): OrtSession {
        val model = try { context.assets.open(ASSET).use { it.readBytes() } }
            catch (e: java.io.IOException) { throw IllegalStateException("AI model missing. Run scripts/install-ai-model.ps1 and rebuild Android.",e) }
        val hash=MessageDigest.getInstance("SHA-256").digest(model).joinToString("") { "%02x".format(it.toInt() and 255) }
        require(hash==SHA256) { "AI model checksum mismatch. Reinstall the official model." }
        val env=OrtEnvironment.getEnvironment()
        return OrtSession.SessionOptions().use { opts ->
            opts.setIntraOpNumThreads(2)
            opts.setInterOpNumThreads(1)
            env.createSession(model,opts)
        }.also { android.util.Log.d("IVPerformance", "Super-resolution session initialized") }
    }

    fun upscale(context: Context, source: Bitmap): Bitmap =
        open(context).use { session -> upscale(session, source) }

    fun upscale(session: OrtSession, source: Bitmap): Bitmap {
        val w=source.width; val h=source.height
        val tiles=AiTileMath.tiles(w,h)
        val env=OrtEnvironment.getEnvironment()
        val tile=AiTileMath.TILE; val pad=AiTileMath.PAD; val scale=AiTileMath.SCALE; val side=tile*scale
        val sourcePixels=IntArray(w*h)
        source.getPixels(sourcePixels,0,w,0,0,w,h)
        val ow=w*scale; val oh=h*scale
        // Android bilinear interpolation provides the chroma/alpha base; neural Y replaces its luminance.
        val base=Bitmap.createScaledBitmap(source,ow,oh,true)
        var output: Bitmap?=null
        try {
            val result=if (base !== source && base.isMutable && base.config == Bitmap.Config.ARGB_8888) base
                else base.copy(Bitmap.Config.ARGB_8888,true) ?: error("Cannot allocate AI output bitmap.")
            output=result
            // Each tile writes a disjoint core, so the original chroma for that core
            // is still available in result. Release the redundant scaled bitmap early.
            if (base !== source && base !== result) base.recycle()
            val input=FloatArray(tile*tile)
            val row=IntArray(AiTileMath.CORE*scale)
            val name=session.inputNames.single()
            for (t in tiles) {
                for (y in 0 until tile) for (x in 0 until tile) {
                    val sx=(t.x+x-pad).coerceIn(0,w-1)
                    val sy=(t.y+y-pad).coerceIn(0,h-1)
                    input[y*tile+x]=AiTileMath.luminance(sourcePixels[sy*w+sx])
                }
                OnnxTensor.createTensor(env,FloatBuffer.wrap(input),longArrayOf(1,1,tile.toLong(),tile.toLong())).use { tensor ->
                    session.run(mapOf(name to tensor)).use { predictions ->
                        val prediction=predictions[0] as? OnnxTensor ?: error("Unexpected AI output type.")
                        val shape=(prediction.info as TensorInfo).shape
                        require(shape.contentEquals(longArrayOf(1,1,side.toLong(),side.toLong()))) { "Unexpected AI output shape." }
                        val buffer=prediction.floatBuffer
                        val rw=t.width*scale
                        for (y in 0 until t.height*scale) {
                            val dx=t.x*scale; val dy=t.y*scale+y
                            result.getPixels(row,0,rw,dx,dy,rw,1)
                            val offset=(y+pad*scale)*side+pad*scale
                            for (x in 0 until rw) row[x]=AiTileMath.replaceLuma(row[x],buffer.get(offset+x))
                            result.setPixels(row,0,rw,dx,dy,rw,1)
                        }
                    }
                }
            }
            return result
        } catch (e: Throwable) { output?.recycle(); throw e }
        finally { if (base !== source && base !== output && !base.isRecycled) base.recycle() }
    }
}
