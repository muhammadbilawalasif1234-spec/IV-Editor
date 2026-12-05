package com.iveditor.media

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import ai.onnxruntime.OnnxJavaType
import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import ai.onnxruntime.TensorInfo
import java.nio.ByteBuffer
import java.security.MessageDigest

/** MI-GAN pipeline: UINT8 RGB NCHW, UINT8 mask (0=fill), UINT8 RGB output. */
internal object AiObjectRemoval {
    private const val ASSET="models/migan_pipeline_v2.onnx"
    private const val SHA="6f1f3530a1a2324b19752018ce756088b07973cda8d7d890034ace5c8a48c40b"
    fun apply(context:Context,source:Bitmap,cols:Int,rows:Int,mask:String):Bitmap {
        val w=source.width; val h=source.height; val n=w*h
        ObjectMaskMath.validate(w,h,cols,rows,mask)
        val model=try { context.assets.open(ASSET).use { it.readBytes() } }
        catch(e:java.io.IOException) { throw IllegalStateException("Object removal model missing. Run scripts/install-object-model.ps1 and rebuild Android.",e) }
        require(MessageDigest.getInstance("SHA-256").digest(model).joinToString("") { "%02x".format(it.toInt() and 255) }==SHA) { "Object removal model checksum mismatch." }
        val pixels=IntArray(n);source.getPixels(pixels,0,w,0,0,w,h)
        val rgb=ByteBuffer.allocateDirect(n*3); val selection=ByteBuffer.allocateDirect(n)
        for(i in pixels.indices) {
            val p=BackgroundMaskMath.overOpaque(pixels[i],Color.WHITE)
            rgb.put(i,((p ushr 16) and 255).toByte());rgb.put(n+i,((p ushr 8) and 255).toByte());rgb.put(2*n+i,(p and 255).toByte())
            selection.put(i,if(ObjectMaskMath.selected(i%w,i/w,w,h,cols,rows,mask)) 0.toByte() else 255.toByte())
        }
        val env=OrtEnvironment.getEnvironment()
        OrtSession.SessionOptions().use { opts ->
            opts.setIntraOpNumThreads(2);opts.setInterOpNumThreads(1)
            env.createSession(model,opts).use { session ->
                require(session.inputNames==setOf("image","mask") && session.outputNames.contains("result")) { "Unexpected object removal model interface." }
                val imageShape=longArrayOf(1,3,h.toLong(),w.toLong());val maskShape=longArrayOf(1,1,h.toLong(),w.toLong())
                OnnxTensor.createTensor(env,rgb,imageShape,OnnxJavaType.UINT8).use { imageTensor ->
                    OnnxTensor.createTensor(env,selection,maskShape,OnnxJavaType.UINT8).use { maskTensor ->
                        session.run(mapOf("image" to imageTensor,"mask" to maskTensor),setOf("result")).use { result ->
                            val tensor=result[0] as? OnnxTensor ?: error("Unexpected object removal output.")
                            val info=tensor.info as TensorInfo
                            require(info.type==OnnxJavaType.UINT8 && info.shape.contentEquals(imageShape)) { "Unexpected object removal output shape or type." }
                            val out=tensor.byteBuffer ?: error("Could not read AI output.")
                            require(out.remaining()==n*3) { "Invalid AI output length." }
                            for(i in pixels.indices) {
                                pixels[i]=ObjectMaskMath.merge(pixels[i],out.get(i).toInt(),out.get(n+i).toInt(),out.get(2*n+i).toInt(),selection.get(i).toInt()==0)
                            }
                            return Bitmap.createBitmap(pixels,w,h,Bitmap.Config.ARGB_8888)
                        }
                    }
                }
            }
        }
    }
}
