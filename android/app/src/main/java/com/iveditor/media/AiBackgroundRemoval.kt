package com.iveditor.media

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import ai.onnxruntime.TensorInfo
import java.nio.FloatBuffer
import java.security.MessageDigest

/** On-device salient foreground segmentation using the rembg U2NETP ONNX export. */
internal object AiBackgroundRemoval {
    private const val ASSET="models/u2netp.onnx"
    private const val MD5="8e83ca70e441ab06c318d82300c84806"
    private val means=floatArrayOf(.485f,.456f,.406f)
    private val stds=floatArrayOf(.229f,.224f,.225f)
    private fun mask(context: Context, source: Bitmap): FloatArray {
        val model=try { context.assets.open(ASSET).use { it.readBytes() } }
        catch(e:java.io.IOException) { throw IllegalStateException("Background AI model missing. Run scripts/install-background-model.ps1 and rebuild Android.",e) }
        require(MessageDigest.getInstance("MD5").digest(model).joinToString("") { "%02x".format(it.toInt() and 255) }==MD5) { "Background model checksum mismatch. Reinstall the model." }
        val side=BackgroundMaskMath.SIDE; val count=side*side
        val resized=Bitmap.createScaledBitmap(source,side,side,true)
        val pixels=IntArray(count)
        try { resized.getPixels(pixels,0,side,0,0,side,side) }
        finally { if(resized!==source) resized.recycle() }
        // Match RGB training input; composite existing transparent pixels onto white for inference only.
        var max=1
        for(i in pixels.indices) {
            val p=BackgroundMaskMath.overOpaque(pixels[i],Color.WHITE); pixels[i]=p
            max=maxOf(max,(p ushr 16) and 255,(p ushr 8) and 255,p and 255)
        }
        val input=FloatArray(count*3)
        for(c in 0..2) for(i in pixels.indices) {
            val v=((pixels[i] ushr (16-8*c)) and 255).toFloat()/max
            input[c*count+i]=(v-means[c])/stds[c]
        }
        val env=OrtEnvironment.getEnvironment()
        OrtSession.SessionOptions().use { opts ->
            opts.setIntraOpNumThreads(2); opts.setInterOpNumThreads(1)
            env.createSession(model,opts).use { session ->
                require(session.inputNames.size==1) { "Unexpected background model input." }
                OnnxTensor.createTensor(env,FloatBuffer.wrap(input),longArrayOf(1,3,side.toLong(),side.toLong())).use { tensor ->
                    // The pinned rembg model's first (fused) output is the primary foreground mask.
                    session.run(mapOf(session.inputNames.single() to tensor)).use { results ->
                        val prediction=results[0] as? OnnxTensor ?: error("Unexpected AI mask output.")
                        require((prediction.info as TensorInfo).shape.contentEquals(longArrayOf(1,1,side.toLong(),side.toLong()))) { "Unexpected AI mask dimensions." }
                        val raw=FloatArray(count); val buffer=prediction.floatBuffer
                        for(i in raw.indices) raw[i]=buffer.get(i)
                        return BackgroundMaskMath.normalize(raw)
                    }
                }
            }
        }
    }
    /** Retain original geometry; image backgrounds use center-crop, never stretch. */
    fun apply(context: Context, source: Bitmap, color: Int?, background: Bitmap?): Bitmap {
        val mask=mask(context,source)
        val w=source.width; val h=source.height
        val output=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888)
        try {
            val opaque=color!=null || background!=null
            if(opaque) {
                val canvas=Canvas(output); canvas.drawColor(color ?: Color.WHITE)
                if(background!=null) {
                    val scale=maxOf(w.toFloat()/background.width,h.toFloat()/background.height)
                    val bw=background.width*scale; val bh=background.height*scale
                    canvas.drawBitmap(background,null,RectF((w-bw)/2,(h-bh)/2,(w+bw)/2,(h+bh)/2),Paint(Paint.FILTER_BITMAP_FLAG))
                }
            }
            val row=IntArray(w); val bg=IntArray(w)
            for(y in 0 until h) {
                source.getPixels(row,0,w,0,y,w,1)
                if(opaque) output.getPixels(bg,0,w,0,y,w,1)
                for(x in 0 until w) {
                    val fg=BackgroundMaskMath.cutout(row[x],BackgroundMaskMath.sample(mask,x,y,w,h))
                    row[x]=if(opaque) BackgroundMaskMath.overOpaque(fg,bg[x]) else fg
                }
                output.setPixels(row,0,w,0,y,w,1)
            }
            output.setHasAlpha(!opaque)
            return output
        } catch(e:Throwable) { output.recycle(); throw e }
    }
}
