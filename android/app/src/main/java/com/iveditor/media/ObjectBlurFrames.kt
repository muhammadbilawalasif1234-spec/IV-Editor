package com.iveditor.media

import android.content.Context
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.objects.ObjectDetection
import com.google.mlkit.vision.objects.defaults.ObjectDetectorOptions
import com.google.mlkit.common.MlKitException
import java.io.File
import java.io.IOException
import kotlin.math.roundToInt

/** Detect objects in the exact sampled frames that are subsequently encoded. */
internal object ObjectBlurFrames {
    const val FRAME_MS=100L
    const val FPS=10
    const val MAX_DURATION_MS=5000L
    const val MAX_SIDE=960
    data class Prepared(val frames:List<File>,val hasAudio:Boolean)
    fun prepare(context:Context,uri:Uri,start:Long,end:Long,strength:Int,padding:Int,cover:Boolean,
        coverEmpty:Boolean,category:String,confidence:Int,dir:File,cancelled:()->Boolean,progress:(Int)->Unit):Prepared {
        require(start>=0 && end-start in 1000L..MAX_DURATION_MS && (end-start)%FRAME_MS==0L)
        require(strength in 1..100 && padding in 0..60)
        require(ObjectBlurSelection.valid(category,confidence)) { "Invalid object category or confidence." }
        val retriever=MediaMetadataRetriever()
        try {
            retriever.setDataSource(context,uri)
            val duration=retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()
                ?: throw IOException("Cannot read video duration.")
            require(end<=duration){"Selected range exceeds source duration."}
            val sw=retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull()?:0
            val sh=retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull()?:0
            require(sw>0 && sh>0 && sw.toLong()*sh<=8_847_360){"Select a supported video up to approximately 4K."}
            val rot=retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull()?:0
            val uw=if(rot==90||rot==270)sh else sw
            val uh=if(rot==90||rot==270)sw else sh
            val scale=minOf(1.0,MAX_SIDE.toDouble()/maxOf(uw,uh))
            fun even(n:Int)=((n*scale/2).roundToInt()*2).coerceIn(2,MAX_SIDE)
            val w=even(uw);val h=even(uh)
            require(w>=32 && h>=32){"Video dimensions are too small for object detection."}
            require(dir.mkdirs()){ "Cannot create temporary frame directory." }
            val options=ObjectDetectorOptions.Builder()
                .setDetectorMode(ObjectDetectorOptions.SINGLE_IMAGE_MODE)
                .enableMultipleObjects()
            if(category!="all")options.enableClassification()
            val detector=ObjectDetection.getClient(options.build())
            try {
                val count=((end-start)/FRAME_MS).toInt()
                val frames=ArrayList<File>(count)
                var detectedFrames=0
                for(i in 0 until count){
                    if(cancelled())throw IOException("Object blur cancelled.")
                    val time=(start+i*FRAME_MS+FRAME_MS/2)*1000
                    val raw=(if(Build.VERSION.SDK_INT>=27)retriever.getScaledFrameAtTime(time,MediaMetadataRetriever.OPTION_CLOSEST,w,h)
                        else retriever.getFrameAtTime(time,MediaMetadataRetriever.OPTION_CLOSEST))?:throw IOException("Cannot decode frame ${i+1}.")
                    var scaled:Bitmap?=null;var editable:Bitmap?=null
                    try {
                        val s=Bitmap.createScaledBitmap(raw,w,h,true);scaled=s
                        val frame=s.copy(Bitmap.Config.ARGB_8888,true)?:throw IOException("Cannot prepare frame.");editable=frame
                        // Wait only on this worker thread. The bitmap remains valid until the task finishes.
                        val objects=try {
                            Tasks.await(detector.process(InputImage.fromBitmap(frame,0)))
                        } catch(e:java.util.concurrent.ExecutionException) {
                            val cause=e.cause
                            if(cause is MlKitException && cause.errorCode==MlKitException.UNAVAILABLE) {
                                throw IOException("Object detection model is not ready. Connect to the internet, update Google Play services if needed, and retry after the model downloads.",cause)
                            }
                            throw e
                        }
                        if(cancelled())throw IOException("Object blur cancelled.")
                        val boxes=objects.filter { obj -> ObjectBlurSelection.matches(category,confidence,
                            obj.labels.map { ObjectBlurSelection.Label(it.index,it.confidence) }) }.mapNotNull{ f -> val b=f.boundingBox
                            FaceBlurMath.expanded(FaceBlurMath.Box(b.left,b.top,b.right,b.bottom),w,h,padding) }
                        if(boxes.isNotEmpty())detectedFrames++
                        if(boxes.isEmpty() && coverEmpty)frame.eraseColor(android.graphics.Color.BLACK)
                        for(b in boxes){
                            if(cancelled())throw IOException("Object blur cancelled.")
                            val pixels=IntArray(b.width*b.height)
                            if(cover)pixels.fill(android.graphics.Color.BLACK) else frame.getPixels(pixels,0,b.width,b.left,b.top,b.width,b.height)
                            val result=if(cover)pixels else FaceBlurMath.blur(pixels,b.width,b.height,FaceBlurMath.radius(b,strength))
                            frame.setPixels(result,0,b.width,b.left,b.top,b.width,b.height)
                        }
                        val file=File(dir,"frame-${i.toString().padStart(3,'0')}.png")
                        file.outputStream().buffered().use{require(frame.compress(Bitmap.CompressFormat.PNG,100,it)){"Cannot write processed frame."}}
                        frames.add(file)
                    }finally{editable?.recycle();if(scaled!==raw)scaled?.recycle();raw.recycle()}
                    progress((i+1)*100/count)
                }
                require(detectedFrames>0){"No matching objects detected. Try All objects, a lower classification confidence, a clearer clip or manual Blur."}
                return Prepared(frames,retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO)=="yes")
            }finally{detector.close()}
        }finally{retriever.release()}
    }
}
