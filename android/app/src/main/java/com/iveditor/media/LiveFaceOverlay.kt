package com.iveditor.media

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.view.View
import android.os.SystemClock
import com.google.mlkit.vision.face.Face
import com.google.mlkit.vision.face.FaceLandmark

internal class LiveFaceOverlay(context: Context) : View(context) {
    private val density = resources.displayMetrics.density
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private data class Snapshot(val id: Int?, val box: LiveFaceGeometry.Box,
        val points: List<LiveFaceGeometry.Point>, val eyes: LiveFaceGeometry.EyeGuide?,
        val cheekA: LiveFaceGeometry.Point?, val cheekB: LiveFaceGeometry.Point?,
        val mouthA: LiveFaceGeometry.Point?, val mouthB: LiveFaceGeometry.Point?, val mouthBottom: LiveFaceGeometry.Point?)
    private var snapshots = emptyList<Snapshot>()
    private val arRenderer = ArFilterRenderer()
    private val makeupRenderer = ArMakeupRenderer()
    private var makeupLayouts = emptyList<ArMakeupGeometry.Layout>()
    var makeupStrength = 0
        set(value) { field = value.coerceIn(0,100); invalidate() }
    var makeupTone = ArMakeupGeometry.Tone.ROSE
        set(value) { field = value; invalidate() }
    var showBlush = true
        set(value) { field = value; invalidate() }
    var showLipTint = true
        set(value) { field = value; invalidate() }

    private var arTracking = emptyMap<Int, ArFilterGeometry.Tracked>()
    private var arPoses = emptyList<ArFilterGeometry.Pose>()
    var filter = ArFilter.NONE
        set(value) { field = value; invalidate() }
    var smoothTracking = true
        set(value) { field = value; arTracking = emptyMap(); invalidate() }
    var showBoxes = true
        set(value) { field = value; invalidate() }
    var showPoints = true
        set(value) { field = value; invalidate() }
    var showEyeGuide = true
        set(value) { field = value; invalidate() }

    fun update(faces: List<Face>): Int {
        snapshots = faces.map { face ->
            val r = face.boundingBox
            fun point(type: Int) = face.getLandmark(type)?.position?.let { LiveFaceGeometry.Point(it.x, it.y) }
            Snapshot(face.trackingId, LiveFaceGeometry.Box(r.left.toFloat(), r.top.toFloat(), r.right.toFloat(), r.bottom.toFloat()),
                face.allLandmarks.map { LiveFaceGeometry.Point(it.position.x, it.position.y) },
                LiveFaceGeometry.eyeGuide(point(FaceLandmark.LEFT_EYE), point(FaceLandmark.RIGHT_EYE)),
                point(FaceLandmark.LEFT_CHEEK), point(FaceLandmark.RIGHT_CHEEK),
                point(FaceLandmark.MOUTH_LEFT), point(FaceLandmark.MOUTH_RIGHT), point(FaceLandmark.MOUTH_BOTTOM))
        }
        val landmarkTrackedCount = snapshots.count { ArFilterGeometry.pose(it.eyes, width, height) != null }
        val valid = snapshots.mapNotNull { face ->
            ArFilterGeometry.previewPose(face.eyes, face.box, width, height)?.let { face to it }
        }
        val candidates = valid.map { (face, pose) -> face.id to pose }
        makeupLayouts = valid.map { (face, pose) ->
            ArMakeupGeometry.layout(pose, face.cheekA, face.cheekB, face.mouthA, face.mouthB, face.mouthBottom)
        }
        val (tracking, poses) = ArFilterGeometry.next(if (smoothTracking) arTracking else emptyMap(), candidates, SystemClock.elapsedRealtime())
        arTracking = if (smoothTracking) tracking else emptyMap()
        arPoses = poses
        invalidate()
        return landmarkTrackedCount
    }
    fun clear() { snapshots = emptyList(); arTracking = emptyMap(); arPoses = emptyList(); makeupLayouts = emptyList(); invalidate() }
    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w,h,oldw,oldh)
        clear()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        for ((i, pose) in arPoses.withIndex()) {
            makeupLayouts.getOrNull(i)?.let { makeupRenderer.draw(canvas,pose,it,makeupStrength,makeupTone,showBlush,showLipTint) }
            arRenderer.draw(canvas, filter, pose)
        }
        for (face in snapshots) {
            val box = LiveFaceGeometry.clipped(face.box, width, height) ?: continue
            if (showBoxes) {
                paint.style = Paint.Style.STROKE; paint.strokeWidth = 2f * density; paint.color = Color.rgb(74, 222, 128)
                canvas.drawRoundRect(RectF(box.left, box.top, box.right, box.bottom), 8f * density, 8f * density, paint)
                paint.style = Paint.Style.FILL; paint.textSize = 12f * density
                val label = face.id?.let { "Face #$it" } ?: "Face"
                val tw = paint.measureText(label) + 12f * density
                val x = box.left.coerceAtMost((width - tw).coerceAtLeast(0f))
                val y = box.top.coerceIn(0f, (height - 22f * density).coerceAtLeast(0f))
                paint.color = Color.argb(215, 0, 0, 0)
                canvas.drawRoundRect(RectF(x, y, x + tw, y + 22f * density), 4f * density, 4f * density, paint)
                paint.color = Color.WHITE
                canvas.drawText(label, x + 6f * density, y + 15f * density, paint)
            }
            if (showPoints) for (p in face.points) {
                if (!LiveFaceGeometry.visible(p, width, height)) continue
                paint.style = Paint.Style.FILL; paint.color = Color.BLACK
                canvas.drawCircle(p.x, p.y, 4.5f * density, paint)
                paint.color = Color.rgb(250, 204, 21)
                canvas.drawCircle(p.x, p.y, 3f * density, paint)
            }
            val eyes = face.eyes
            if (showEyeGuide && eyes != null && LiveFaceGeometry.visible(eyes.first, width, height) && LiveFaceGeometry.visible(eyes.second, width, height)) {
                paint.style = Paint.Style.STROKE; paint.strokeWidth = 2f * density; paint.color = Color.CYAN
                canvas.drawLine(eyes.first.x, eyes.first.y, eyes.second.x, eyes.second.y, paint)
                paint.style = Paint.Style.FILL
                canvas.drawCircle(eyes.center.x, eyes.center.y, 3f * density, paint)
            }
        }
    }
}
