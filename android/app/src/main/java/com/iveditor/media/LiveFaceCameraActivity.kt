package com.iveditor.media

import android.Manifest
import android.app.AlertDialog
import android.app.Activity
import android.os.Build
import android.widget.Toast
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.content.res.ColorStateList
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
import android.graphics.drawable.StateListDrawable
import android.text.TextUtils
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.util.Log
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.CheckBox
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.SeekBar
import android.widget.ScrollView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.mlkit.vision.MlKitAnalyzer
import androidx.camera.view.CameraController
import androidx.camera.view.LifecycleCameraController
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.Lifecycle
import com.google.mlkit.vision.face.FaceDetector

/** Native preview, filtered still capture and short filtered video recording. */
@androidx.media3.common.util.UnstableApi
class LiveFaceCameraActivity : ComponentActivity() {
    private lateinit var preview: PreviewView
    private lateinit var overlay: LiveFaceOverlay
    private lateinit var status: TextView
    private lateinit var action: Button
    private lateinit var switchCamera: Button
    private lateinit var shutter: Button
    private var photoBusy = false
    private var videoMode = false
    private var videoJob: ArVideoRecording? = null
    private lateinit var videoModeButton: Button
    private lateinit var photoModeButton: Button
    private lateinit var captureHint: TextView
    private lateinit var trackingToggle: Button
    private lateinit var makeupToggle: Button
    private lateinit var detailsScroll: ScrollView
    private lateinit var recordButton: Button
    private lateinit var cancelVideoButton: Button
    private lateinit var videoStatus: TextView
    private lateinit var controlsArea: View
    private var recordAudio = true
    private lateinit var audioToggle: CheckBox
    private enum class Capture { PHOTO, VIDEO }
    private var pendingCapture: Capture? = null
    private var capturePermissionInFlight = false
    private var captureRequestedAt = 0L
    private val microphonePermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        capturePermissionInFlight = false
        if (granted) preview.post { resumeCaptureIfReady() }
        else {
            pendingCapture = null
            refreshShutter()
            if (::audioToggle.isInitialized) audioToggle.isChecked = false
            if (!isFinishing && !isDestroyed) Toast.makeText(this, "Microphone not allowed. You can record a silent video, or enable audio in Settings.", Toast.LENGTH_LONG).show()
        }
    }
    private var photoDialog: AlertDialog? = null
    private val storagePermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        capturePermissionInFlight = false
        if (granted) preview.post { resumeCaptureIfReady() }
        else {
            pendingCapture = null
            refreshShutter()
            if (!isFinishing && !isDestroyed) Toast.makeText(this, "Storage permission is needed to save media on this Android version.", Toast.LENGTH_LONG).show()
        }
    }
    private var controller: LifecycleCameraController? = null
    private var detector: FaceDetector? = null
    private var front = true
    @Volatile private var generation = 0L
    private var permissionAsked = false
    private var facePreparing = false
    private var faceReady = false
    private var permissionInFlight = false
    private var cameraBound = false
    private val previewTimeout = Runnable {
        val camera = controller
        if (camera != null && preview.previewStreamState.value != PreviewView.StreamState.STREAMING && !isFinishing && !isDestroyed && videoJob == null) {
            Log.w(TAG, "Camera preview did not start")
            if (faceReady) {
                // Some devices cannot bind analysis with preview/video. Recover a
                // plain preview rather than trapping the user on a black screen.
                faceReady = false; facePreparing = false; pendingCapture = null
                overlay.removeCallbacks(stale); overlay.clear()
                runCatching { camera.clearImageAnalysisAnalyzer() }
                runCatching { detector?.close() }; detector = null
                try {
                    camera.setEnabledUseCases(if(videoMode) CameraController.VIDEO_CAPTURE else 0)
                    status.text = "AR analysis could not start. Restoring camera preview…"
                    action.text = "Retry AR filters"; action.visibility = View.VISIBLE
                    refreshShutter(); schedulePreviewTimeout()
                } catch (e: Exception) { fail(generation, e) }
                catch (e: LinkageError) { fail(generation, e) }
            } else fail(generation, IllegalStateException("Camera preview timed out"))
        }
    }
    private fun schedulePreviewTimeout() { preview.removeCallbacks(previewTimeout); preview.postDelayed(previewTimeout, 15_000) }
    private var hasFront = false
    private var hasRear = false
    private var lastError: String? = null
    private val executor by lazy { ContextCompat.getMainExecutor(this) }
    private val stale = Runnable {
        overlay.clear()
        if (controller != null && faceReady) {
            status.text = "Waiting for fresh camera frames…"
            action.text = "Retry camera"; action.visibility = View.VISIBLE
        }
    }
    private val permission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        permissionInFlight = false
        if (granted) preview.post { if (lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) startCamera() }
        else if (!isFinishing && !isDestroyed) showPermission()
    }

    private fun dp(n: Int) = (n * resources.displayMetrics.density + .5f).toInt()
    private fun allowed() = ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
    private val mint = Color.rgb(142,248,214)
    private val border = Color.rgb(54,124,102)
    private fun text(value: String, size: Float) = TextView(this).apply {
        text = value; textSize = size; setTextColor(Color.rgb(245,250,248))
    }
    private fun shape(color: Int, radius: Int = 14, stroke: Int = border) = GradientDrawable().apply {
        setColor(color); cornerRadius = dp(radius).toFloat(); setStroke(dp(1), stroke)
    }
    private fun gradient(top: Int, bottom: Int) = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(top,bottom))
    private fun chipBackground() = StateListDrawable().apply {
        addState(intArrayOf(-android.R.attr.state_enabled), shape(Color.rgb(30,47,43), 14, Color.rgb(49,67,61)))
        addState(intArrayOf(android.R.attr.state_pressed), shape(Color.rgb(31,100,77), 14, mint))
        addState(intArrayOf(android.R.attr.state_selected), shape(Color.rgb(22,91,70), 14, mint))
        addState(intArrayOf(), shape(Color.argb(225,11,38,33)))
    }
    private fun button(label: String, click: () -> Unit) = Button(this).apply {
        text = label; isAllCaps = false; textSize = 13f; minHeight = dp(48); minimumHeight = dp(48)
        minWidth = dp(48); minimumWidth = dp(48); setPadding(dp(12), 0, dp(12), 0)
        setTextColor(ColorStateList(arrayOf(intArrayOf(-android.R.attr.state_enabled), intArrayOf()), intArrayOf(Color.rgb(157,178,169), Color.WHITE)))
        backgroundTintList = null; background = chipBackground()
        setOnClickListener { click() }
    }
    private fun captureBackground(video: Boolean): StateListDrawable {
        fun ring(fill: Int, edge: Int): LayerDrawable {
            val outer = shape(Color.argb(210,4,20,17), 40, edge)
            val inner = shape(fill, 40, fill)
            return LayerDrawable(arrayOf(outer, inner)).apply { setLayerInset(1,dp(5),dp(5),dp(5),dp(5)) }
        }
        val fill = if(video) Color.rgb(237,81,88) else mint
        return StateListDrawable().apply {
            addState(intArrayOf(-android.R.attr.state_enabled),ring(Color.rgb(65,84,77),Color.rgb(112,132,125)))
            addState(intArrayOf(android.R.attr.state_pressed),ring(Color.WHITE,mint))
            addState(intArrayOf(),ring(fill,Color.WHITE))
        }
    }
    private fun captureButton(video: Boolean, click: () -> Unit) = button(if(video) "Record video" else "Capture photo", click).apply {
        background = captureBackground(video); setPadding(0,0,0,0); textSize = 24f
        setTextColor(if(video) Color.WHITE else Color.rgb(4,20,17)); isEnabled = false
    }
    private fun toggle(label: String, initial: Boolean, changed: (Boolean) -> Unit) = CheckBox(this).apply {
        text = label; textSize = 13f; minHeight = dp(48); setTextColor(Color.WHITE); isChecked = initial
        buttonTintList = ColorStateList(arrayOf(intArrayOf(android.R.attr.state_checked),intArrayOf()),intArrayOf(mint,Color.rgb(174,198,187)))
        setOnCheckedChangeListener { _, value -> changed(value) }
    }
    private fun selectMode(video: Boolean) {
        if (video == videoMode || photoBusy || videoJob != null || pendingCapture != null) return
        videoMode = video
        stopCamera(); if (allowed()) startCamera() else showPermission()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        front = savedInstanceState?.getBoolean("front", true) ?: true
        videoMode = savedInstanceState?.getBoolean("videoMode", false) ?: false
        recordAudio = savedInstanceState?.getBoolean("recordAudio", true) ?: true
        permissionAsked = savedInstanceState?.getBoolean("asked", false) ?: false
        val root = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        // The preview and tracking overlay share the same full-size frame. Chrome is
        // a sibling layer, never part of preview.bitmap or the saved AR render.
        val chrome = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val top = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10),dp(6),dp(10),dp(10))
            background = gradient(Color.argb(235,4,20,17),Color.TRANSPARENT)
        }
        val header = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(0, 0, 0, dp(4)) }
        header.addView(button("Back") { finish() })
        header.addView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
            addView(text("IVEditor", 20f).apply { setTextColor(mint); setTypeface(null,Typeface.BOLD) })
            addView(text("AR STUDIO", 10f).apply { letterSpacing = .12f })
        }, LinearLayout.LayoutParams(0, -2, 1f))
        switchCamera = button("Flip") {
            if (!photoBusy && videoJob == null && hasFront && hasRear) { front = !front; stopCamera(); startCamera() }
        }.apply { isEnabled = false; contentDescription = "Switch front or rear camera" }
        header.addView(switchCamera)
        top.addView(header, LinearLayout.LayoutParams(-1, -2))
        val frame = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        preview = PreviewView(this).apply {
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
            scaleType = PreviewView.ScaleType.FILL_CENTER
        }
        overlay = LiveFaceOverlay(this).apply {
            showBoxes = savedInstanceState?.getBoolean("boxes", false) ?: false
            showPoints = savedInstanceState?.getBoolean("points", false) ?: false
            showEyeGuide = savedInstanceState?.getBoolean("eyes", false) ?: false
            filter = ArFilter.fromName(savedInstanceState?.getString("filter"))
            makeupStrength = savedInstanceState?.getInt("makeupStrength", 0) ?: 0
            makeupTone = ArMakeupGeometry.Tone.fromName(savedInstanceState?.getString("makeupTone"))
            showBlush = savedInstanceState?.getBoolean("blush", true) ?: true
            showLipTint = savedInstanceState?.getBoolean("lips", true) ?: true
            smoothTracking = savedInstanceState?.getBoolean("smooth", true) ?: true
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        frame.addView(preview, FrameLayout.LayoutParams(-1, -1))
        frame.addView(overlay, FrameLayout.LayoutParams(-1, -1))
        root.addView(frame, FrameLayout.LayoutParams(-1, -1))
        val dock = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(8),dp(4),dp(8),dp(4))
            background = gradient(Color.TRANSPARENT,Color.argb(250,4,20,17))
        }
        val controls = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        status = text("Starting camera…", 12f).apply {
            gravity = Gravity.CENTER; maxLines = 2; ellipsize = TextUtils.TruncateAt.END
            setPadding(dp(10),dp(5),dp(10),dp(5)); background = shape(Color.argb(205,4,20,17),16)
            // Keep the complete status available to accessibility even when visually truncated.
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
        }
        top.addView(status, LinearLayout.LayoutParams(-1,-2))
        action = button("Enable camera") { requestOrRetry() }.apply { visibility = View.GONE }
        top.addView(action, LinearLayout.LayoutParams(-1,-2).apply { topMargin = dp(4) })
        val trackingPanel = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        trackingPanel.addView(toggle("Face boxes", overlay.showBoxes) { overlay.showBoxes = it })
        trackingPanel.addView(toggle("Landmarks", overlay.showPoints) { overlay.showPoints = it })
        trackingPanel.addView(toggle("Eye guide", overlay.showEyeGuide) { overlay.showEyeGuide = it })
        trackingPanel.addView(toggle("Smooth tracking", overlay.smoothTracking) { overlay.smoothTracking = it })
        audioToggle = toggle("Record video audio", recordAudio) { recordAudio = it }
        trackingPanel.addView(audioToggle)
        trackingPanel.addView(text("On-device AR • Photos use preview resolution.",12f))
        val filterRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.TOP }
        val filterButtons = mutableMapOf<ArFilter, ArPreviewTile>()
        val selectedLabel = text("Filter: ${overlay.filter.label}", 12f).apply {
            gravity = Gravity.CENTER; setTextColor(mint); setTypeface(null, Typeface.BOLD)
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
        }
        val lensScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            clipToPadding = false
            setPadding(dp(2), dp(2), dp(2), dp(2))
            addView(filterRow, FrameLayout.LayoutParams(-2,-2))
        }
        fun revealLens(view: View, animate: Boolean) {
            lensScroll.post {
                val target = (view.left + view.width / 2 - lensScroll.width / 2).coerceAtLeast(0)
                if (animate) lensScroll.smoothScrollTo(target, 0) else lensScroll.scrollTo(target, 0)
            }
        }
        fun refreshFilters() {
            selectedLabel.text = "Filter: ${overlay.filter.label}"
            filterButtons.forEach { (filter, view) ->
                view.isSelected = filter == overlay.filter
                view.contentDescription = filter.label + if (view.isSelected) ", selected" else ""
            }
        }
        for (filter in ArFilter.entries) {
            val chip = ArPreviewTile(this, filter.label, ArLensThumbnailDrawable(filter), 58) {
                overlay.filter = filter; refreshFilters(); refreshShutter()
                filterButtons[filter]?.let { revealLens(it, true) }
            }.apply {
                if (Build.VERSION.SDK_INT >= 26) tooltipText = filter.label
            }
            filterButtons[filter] = chip
            filterRow.addView(chip, LinearLayout.LayoutParams(dp(74),-2).apply { marginEnd = dp(2) })
        }
        controls.addView(selectedLabel)
        controls.addView(lensScroll, LinearLayout.LayoutParams(-1,-2))
        lensScroll.post { filterButtons[this@LiveFaceCameraActivity.overlay.filter]?.let { revealLens(it, false) } }
        refreshFilters()
        val makeupPanel = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val makeupExpanded = savedInstanceState?.getBoolean("makeupExpanded",false) == true
        makeupPanel.visibility = if(makeupExpanded) View.VISIBLE else View.GONE
        trackingPanel.visibility = View.GONE
        makeupPanel.id = MAKEUP_PANEL_ID
        val intensityRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        intensityRow.addView(text("Makeup intensity", 13f).apply { setTypeface(null,Typeface.BOLD) }, LinearLayout.LayoutParams(0,-2,1f))
        val strengthLabel = text("${overlay.makeupStrength}%", 13f).apply { setTextColor(mint); setTypeface(null,Typeface.BOLD) }
        intensityRow.addView(strengthLabel)
        makeupPanel.addView(intensityRow)
        makeupPanel.addView(SeekBar(this).apply {
            max = 100; progress = this@LiveFaceCameraActivity.overlay.makeupStrength
            contentDescription = "Makeup intensity"
            progressTintList = ColorStateList.valueOf(mint); thumbTintList = ColorStateList.valueOf(mint)
            progressBackgroundTintList = ColorStateList.valueOf(border); minHeight = dp(48)
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                    this@LiveFaceCameraActivity.overlay.makeupStrength = progress
                    strengthLabel.text = "${this@LiveFaceCameraActivity.overlay.makeupStrength}%"
                    refreshShutter()
                }
                override fun onStartTrackingTouch(seekBar: SeekBar?) = Unit
                override fun onStopTrackingTouch(seekBar: SeekBar?) = Unit
            })
        })
        val makeupSwitches = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        makeupSwitches.addView(toggle("Blush", overlay.showBlush) { overlay.showBlush = it; refreshShutter() }, LinearLayout.LayoutParams(0,-2,1f))
        makeupSwitches.addView(toggle("Lip tint", overlay.showLipTint) { overlay.showLipTint = it; refreshShutter() }, LinearLayout.LayoutParams(0,-2,1f))
        makeupPanel.addView(makeupSwitches)
        val toneRow=LinearLayout(this).apply { orientation=LinearLayout.HORIZONTAL }
        val toneButtons=mutableMapOf<ArMakeupGeometry.Tone,ArPreviewTile>()
        fun refreshTones() {
            toneButtons.forEach { (tone, chip) ->
                chip.isSelected=tone==overlay.makeupTone
                chip.contentDescription=tone.label + if(chip.isSelected) ", selected" else ""
            }
        }
        for(tone in ArMakeupGeometry.Tone.entries) {
            fun swatch(edge: Int, width: Int) = GradientDrawable(GradientDrawable.Orientation.TL_BR,
                intArrayOf(tone.blush or Color.BLACK, tone.lips or Color.BLACK)).apply {
                shape = GradientDrawable.OVAL; setStroke(dp(width), edge)
            }
            val artwork = StateListDrawable().apply {
                addState(intArrayOf(android.R.attr.state_selected), swatch(mint,3))
                addState(intArrayOf(), swatch(Color.argb(220,255,255,255),1))
            }
            val chip=ArPreviewTile(this,tone.label,artwork,32) { overlay.makeupTone=tone; refreshTones() }
            toneButtons[tone]=chip; toneRow.addView(chip,LinearLayout.LayoutParams(0,-2,1f).apply {
                if (tone != ArMakeupGeometry.Tone.entries.last()) marginEnd = dp(4)
            })
        }
        makeupPanel.addView(toneRow);refreshTones()
        makeupPanel.addView(text("Decorative color overlays; not skin smoothing.",12f))
        val details = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; setPadding(dp(8),dp(4),dp(8),dp(4))
            addView(trackingPanel); addView(makeupPanel)
        }
        detailsScroll = object : ScrollView(this) {
            override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
                val available = View.MeasureSpec.getSize(heightMeasureSpec)
                val viewportHeight = root.height.takeIf { it > 0 }?.minus(root.paddingTop + root.paddingBottom)
                    ?: resources.displayMetrics.heightPixels
                val screenCap = minOf((viewportHeight * .22f).toInt(), viewportHeight - dp(300)).coerceAtLeast(dp(48))
                val cap = if (View.MeasureSpec.getMode(heightMeasureSpec) == View.MeasureSpec.UNSPECIFIED) screenCap else minOf(available,screenCap)
                super.onMeasure(widthMeasureSpec,View.MeasureSpec.makeMeasureSpec(cap,View.MeasureSpec.AT_MOST))
            }
        }.apply {
            background = shape(Color.argb(235,11,38,33),18,mint); isFillViewport = false
            addView(details, FrameLayout.LayoutParams(-1,-2))
            visibility = if(makeupExpanded) View.VISIBLE else View.GONE
        }
        trackingToggle = button("Tracking") { }.apply { setPadding(dp(4),0,dp(4),0) }
        makeupToggle = button("Makeup") { }.apply { setPadding(dp(4),0,dp(4),0) }
        fun showPanel(panel: View) {
            val opening = panel.visibility != View.VISIBLE
            trackingPanel.visibility = if(opening && panel === trackingPanel) View.VISIBLE else View.GONE
            makeupPanel.visibility = if(opening && panel === makeupPanel) View.VISIBLE else View.GONE
            trackingToggle.isSelected = trackingPanel.visibility == View.VISIBLE
            makeupToggle.isSelected = makeupPanel.visibility == View.VISIBLE
            detailsScroll.visibility = if(opening) View.VISIBLE else View.GONE
            if(opening) detailsScroll.scrollTo(0,0)
        }
        trackingToggle.setOnClickListener { showPanel(trackingPanel) }
        makeupToggle.setOnClickListener { showPanel(makeupPanel) }
        makeupToggle.isSelected = makeupExpanded
        controls.addView(detailsScroll,LinearLayout.LayoutParams(-1,-2).apply { topMargin = dp(4) })
        controlsArea = controls

        val modeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER
            background = shape(Color.argb(220,4,20,17),28,border)
            setPadding(dp(2),dp(2),dp(2),dp(2))
        }
        fun modeButton(label: String, video: Boolean) = button(label) { selectMode(video) }.apply {
            background = StateListDrawable().apply {
                addState(intArrayOf(-android.R.attr.state_enabled),shape(Color.rgb(30,47,43)))
                addState(intArrayOf(android.R.attr.state_selected),shape(mint,18,mint))
                addState(intArrayOf(),shape(Color.argb(225,11,38,33),18))
            }
            setTextColor(ColorStateList(arrayOf(intArrayOf(-android.R.attr.state_enabled),intArrayOf(android.R.attr.state_selected),intArrayOf()),intArrayOf(Color.rgb(157,178,169),Color.rgb(4,20,17),Color.WHITE)))
        }
        photoModeButton = modeButton("Photo",false)
        videoModeButton = modeButton("Video",true)
        modeRow.addView(photoModeButton,LinearLayout.LayoutParams(0,-2,1f).apply { marginEnd = dp(4) })
        modeRow.addView(videoModeButton,LinearLayout.LayoutParams(0,-2,1f))
        dock.addView(modeRow,LinearLayout.LayoutParams(dp(208),-2).apply { gravity = Gravity.CENTER_HORIZONTAL; topMargin = dp(2) })
        videoStatus = text("Record 1–5s. Effects rendered after Stop.",12f).apply { gravity=Gravity.CENTER; visibility=View.GONE; maxLines=2; ellipsize=TextUtils.TruncateAt.END }
        dock.addView(videoStatus,LinearLayout.LayoutParams(-1,-2))
        val captureRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        val leftCapture = FrameLayout(this)
        val centerCapture = FrameLayout(this)
        val rightCapture = FrameLayout(this)
        shutter = captureButton(false) { capturePhoto() }
        recordButton = captureButton(true) {
            val job=videoJob
            if(job!=null) { job.stop(); refreshShutter() } else captureVideo()
        }
        cancelVideoButton = button("Cancel") { videoJob?.cancel(); refreshShutter() }.apply { isEnabled=false; visibility=View.GONE }
        leftCapture.addView(trackingToggle,FrameLayout.LayoutParams(-1,-2,Gravity.CENTER))
        centerCapture.addView(shutter,FrameLayout.LayoutParams(dp(66),dp(66),Gravity.CENTER))
        centerCapture.addView(recordButton,FrameLayout.LayoutParams(dp(66),dp(66),Gravity.CENTER))
        rightCapture.addView(makeupToggle,FrameLayout.LayoutParams(-1,-2,Gravity.CENTER))
        rightCapture.addView(cancelVideoButton,FrameLayout.LayoutParams(-1,-2,Gravity.CENTER))
        captureRow.addView(leftCapture,LinearLayout.LayoutParams(0,-2,1f).apply { marginEnd = dp(12) })
        captureRow.addView(centerCapture,LinearLayout.LayoutParams(dp(66),dp(66)))
        captureRow.addView(rightCapture,LinearLayout.LayoutParams(0,-2,1f).apply { marginStart = dp(12) })
        dock.addView(captureRow,LinearLayout.LayoutParams(-1,-2).apply { topMargin = dp(4) })
        captureHint = text("Capture photo",12f).apply { gravity=Gravity.CENTER; maxLines=2; ellipsize=TextUtils.TruncateAt.END }
        dock.addView(captureHint,LinearLayout.LayoutParams(-1,-2))
        dock.addView(controls,LinearLayout.LayoutParams(-1,-2).apply { topMargin = dp(4) })
        // Chrome overlays the camera rather than reducing the preview's dimensions.
        chrome.addView(top,LinearLayout.LayoutParams(-1,-2))
        chrome.addView(View(this),LinearLayout.LayoutParams(-1,0,1f))
        chrome.addView(dock,LinearLayout.LayoutParams(-1,-2))
        root.addView(chrome,FrameLayout.LayoutParams(-1,-1))
        refreshShutter()
        preview.previewStreamState.observe(this) { state ->
            refreshShutter()
            if (state == PreviewView.StreamState.STREAMING) {
                preview.removeCallbacks(previewTimeout)
                if (cameraBound && !faceReady && !facePreparing && action.visibility != View.VISIBLE) {
                    controller?.let { prepareFaceModel(it, generation) }
                }
                resumeCaptureIfReady()
            }
        }
        setContentView(root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }
        ViewCompat.requestApplyInsets(root)
    }

    override fun onResume() {
        super.onResume()
        // Launch permission only after the activity is resumed; returning from the
        // system dialog or Settings follows the same idempotent startup path.
        preview.post {
            if (isFinishing || isDestroyed || !lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) return@post
            if (allowed()) {
                startCamera()
                resumeCaptureIfReady()
            } else {
                if (controller != null) stopCamera()
                showPermission()
                if (!permissionAsked && !permissionInFlight) requestCameraPermission()
            }
        }
    }
    override fun onStop() {
        photoDialog?.dismiss(); photoDialog = null
        videoJob?.cancel()
        if (!capturePermissionInFlight) pendingCapture = null
        stopCamera()
        super.onStop()
    }
    override fun onSaveInstanceState(outState: Bundle) {
        outState.putBoolean("front", front); outState.putBoolean("asked", permissionAsked)
        outState.putBoolean("videoMode", videoMode); outState.putBoolean("recordAudio", recordAudio)
        outState.putBoolean("boxes", overlay.showBoxes); outState.putBoolean("points", overlay.showPoints)
        outState.putBoolean("eyes", overlay.showEyeGuide)
        outState.putString("filter", overlay.filter.name); outState.putBoolean("smooth", overlay.smoothTracking)
        outState.putInt("makeupStrength",overlay.makeupStrength); outState.putString("makeupTone",overlay.makeupTone.name)
        outState.putBoolean("blush",overlay.showBlush); outState.putBoolean("lips",overlay.showLipTint)
        outState.putBoolean("makeupExpanded",findViewById<View>(MAKEUP_PANEL_ID)?.visibility == View.VISIBLE)
        super.onSaveInstanceState(outState)
    }

    private fun showPermission() {
        overlay.clear(); switchCamera.isEnabled = false; refreshShutter()
        status.text = "Allow camera access to open AR Studio."
        action.visibility = View.VISIBLE
        action.text = if (permissionAsked && !shouldShowRequestPermissionRationale(Manifest.permission.CAMERA)) "Open app settings" else "Grant camera permission"
    }
    private fun requestOrRetry() {
        if (videoJob != null || photoBusy) return
        if (allowed()) {
            val camera = controller
            if (camera != null) {
                if (!cameraBound || preview.previewStreamState.value != PreviewView.StreamState.STREAMING) { stopCamera(); startCamera() }
                else if (!faceReady) prepareFaceModel(camera, generation)
                else { stopCamera(); startCamera() }
            } else startCamera()
            return
        }
        if (permissionAsked && !shouldShowRequestPermissionRationale(Manifest.permission.CAMERA)) {
            try { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))) }
            catch (e: Exception) { Log.w(TAG, "Cannot open settings", e); status.text = "Enable camera permission in Android Settings." }
        } else requestCameraPermission()
    }
    private fun requestCameraPermission() {
        if (permissionInFlight || allowed() || isFinishing || isDestroyed) return
        permissionAsked = true
        permissionInFlight = true
        try { permission.launch(Manifest.permission.CAMERA) }
        catch (e: Exception) { permissionInFlight = false; showPermission(); Log.w(TAG, "Camera permission request failed", e) }
    }
    private fun selector() = if (front) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA

    private fun startCamera() {
        if (!allowed() || controller != null || isFinishing || isDestroyed || !lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) return
        val token = ++generation
        lastError = null
        faceReady = false
        facePreparing = false
        status.text = "Starting camera…"; switchCamera.isEnabled = false; action.visibility = View.GONE
        schedulePreviewTimeout()
        try {
            val camera = LifecycleCameraController(this)
            controller = camera
            val future = camera.initializationFuture
            future.addListener({
                if (token != generation || controller !== camera) return@addListener
                try {
                    future.get()
                    hasFront = camera.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA)
                    hasRear = camera.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA)
                    require(hasFront || hasRear) { "No compatible camera is available." }
                    if (front && !hasFront) front = false
                    if (!front && !hasRear) front = true
                    camera.cameraSelector = selector()
                    // Bind preview (and video if selected) before adding optional analysis.
                    camera.setEnabledUseCases(if(videoMode) CameraController.VIDEO_CAPTURE else 0)
                    camera.setImageAnalysisBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    preview.controller = camera
                    camera.bindToLifecycle(this)
                    cameraBound = true
                    switchCamera.isEnabled = !photoBusy && videoJob == null && hasFront && hasRear
                    refreshShutter()
                    status.text = "Opening preview… Preparing AR filters…"
                    if (preview.previewStreamState.value == PreviewView.StreamState.STREAMING) prepareFaceModel(camera, token)
                } catch (e: Exception) { fail(token, e) }
                catch (e: LinkageError) { fail(token, e) }
            }, executor)
        } catch (e: Exception) { fail(token, e) }
        catch (e: LinkageError) { fail(token, e) }
    }

    private fun prepareFaceModel(camera: LifecycleCameraController, token: Long) {
        if (token != generation || controller !== camera || faceReady || facePreparing || isFinishing || isDestroyed) return
        facePreparing = true
        status.text = "Preparing AR filters… Camera preview stays available."
        action.visibility = View.GONE
        refreshShutter()
        try {
            FaceModelAvailability.prepare(this,
                onStatus = { message ->
                    if (token == generation && controller === camera && !isFinishing && !isDestroyed) {
                        status.text = message
                    }
                },
                onReady = { engine ->
                    if (token != generation || controller !== camera || isFinishing || isDestroyed) {
                        engine.close()
                        return@prepare
                    }
                    try {
                        camera.setEnabledUseCases(CameraController.IMAGE_ANALYSIS or (if (videoMode) CameraController.VIDEO_CAPTURE else 0))
                        schedulePreviewTimeout()
                        camera.setImageAnalysisAnalyzer(executor, MlKitAnalyzer(
                            listOf(engine), ImageAnalysis.COORDINATE_SYSTEM_VIEW_REFERENCED, executor
                        ) { result ->
                            if (token == generation && controller === camera && faceReady) {
                                overlay.removeCallbacks(stale)
                                val error = result.getThrowable(engine)
                                val faces = if (error == null) result.getValue(engine) else null
                                if (faces == null) {
                                    overlay.clear()
                                    if (error != null && lastError != error.toString()) {
                                        Log.w(TAG, "Face analysis failed", error); lastError = error.toString()
                                    }
                                    status.text = if (error == null) "Waiting for detection…" else "Face detection unavailable. Tap Retry AR filters."
                                    if (error != null) {
                                        faceReady = false
                                        facePreparing = false
                                        pendingCapture = null
                                        runCatching { camera.clearImageAnalysisAnalyzer() }
                                        runCatching { camera.setEnabledUseCases(if(videoMode) CameraController.VIDEO_CAPTURE else 0) }
                                        runCatching { detector?.close() }
                                        detector = null
                                        action.text = "Retry AR filters"
                                        action.visibility = View.VISIBLE
                                        refreshShutter()
                                    }
                                } else {
                                    lastError = null
                                    action.visibility = View.GONE
                                    val landmarkTrackedCount = overlay.update(faces)
                                    val count = faces.size
                                    val detail = if (landmarkTrackedCount < count) " • approximate AR tracking" else ""
                                    val description = "${if (front) "Front" else "Rear"} camera • $count ${if (count == 1) "face" else "faces"} detected$detail"
                                    if (status.text.toString() != description) status.text = description
                                }
                                overlay.postDelayed(stale, 3000)
                            }
                        })
                        detector = engine
                        facePreparing = false
                        faceReady = true
                        status.text = "AR filters ready. Waiting for face…"
                        refreshShutter()
                        resumeCaptureIfReady()
                    } catch (error: Exception) {
                        runCatching { camera.clearImageAnalysisAnalyzer() }
                        runCatching { camera.setEnabledUseCases(if(videoMode) CameraController.VIDEO_CAPTURE else 0) }
                        runCatching { engine.close() }
                        facePreparing = false
                        faceReady = false
                        Log.e(TAG, "Cannot start face analysis; camera preview remains active", error)
                        pendingCapture = null
                        refreshShutter()
                        status.text = "Camera is ready. AR filters could not start."
                        action.text = "Retry AR filters"
                        action.visibility = View.VISIBLE
                    } catch (error: LinkageError) {
                        runCatching { camera.clearImageAnalysisAnalyzer() }
                        runCatching { camera.setEnabledUseCases(if(videoMode) CameraController.VIDEO_CAPTURE else 0) }
                        runCatching { engine.close() }
                        facePreparing = false
                        faceReady = false
                        Log.e(TAG, "Face analysis is unavailable; camera preview remains active", error)
                        pendingCapture = null
                        refreshShutter()
                        status.text = "Camera is ready. AR filters are unavailable."
                        action.text = "Retry AR filters"
                        action.visibility = View.VISIBLE
                    }
                },
                onError = { message ->
                    if (token == generation && controller === camera && !isFinishing && !isDestroyed) {
                        facePreparing = false
                        faceReady = false
                        overlay.clear()
                        Log.w(TAG, "Face model unavailable; camera preview remains active: $message")
                        pendingCapture = null
                        status.text = "Camera is ready. $message"
                        action.text = "Retry AR filters"
                        action.visibility = View.VISIBLE
                        refreshShutter()
                    }
                }, cancelled = { token != generation })
        } catch (error: Exception) {
            facePreparing = false
            faceReady = false
            Log.e(TAG, "Face model preparation failed; camera preview remains active", error)
            pendingCapture = null
            refreshShutter()
            status.text = "Camera is ready. Face detection could not be prepared."
            action.text = "Retry AR filters"
            action.visibility = View.VISIBLE
        } catch (error: LinkageError) {
            facePreparing = false
            faceReady = false
            Log.e(TAG, "Face model is unavailable; camera preview remains active", error)
            pendingCapture = null
            refreshShutter()
            status.text = "Camera is ready. Face detection is unavailable."
            action.text = "Retry AR filters"
            action.visibility = View.VISIBLE
        }
    }

    private fun fail(token: Long, error: Throwable) {
        if (token != generation) return
        Log.e(TAG, "Cannot start live camera", error)
        pendingCapture = null
        stopCamera()
        status.text = "Camera unavailable. Check permissions or close other camera apps."
        action.text = "Retry camera"; action.visibility = View.VISIBLE
    }
    private fun stopCamera() {
        ++generation
        cameraBound = false
        preview.removeCallbacks(previewTimeout)
        overlay.removeCallbacks(stale); overlay.clear()
        switchCamera.isEnabled = false
        val camera = controller; controller = null
        facePreparing = false
        faceReady = false
        refreshShutter()
        runCatching { camera?.clearImageAnalysisAnalyzer() }
        runCatching { preview.controller = null }
        runCatching { camera?.unbind() }
        runCatching { detector?.close() }; detector = null
    }
    private fun refreshShutter() {
        if (!::shutter.isInitialized) return
        val ready=cameraBound && controller != null && allowed() && preview.previewStreamState.value == PreviewView.StreamState.STREAMING
        val job=videoJob
        val effectsEnabled = ArPhotoCapture.Effects(overlay.filter,overlay.makeupStrength,overlay.makeupTone,overlay.showBlush,overlay.showLipTint).enabled
        val effectsReady = !effectsEnabled || faceReady
        shutter.isEnabled = !videoMode && !photoBusy && job==null && ready && effectsReady && pendingCapture==null
        shutter.visibility = if(videoMode) View.GONE else View.VISIBLE
        val photoHint = if (photoBusy) "Saving photo…" else if (pendingCapture!=null) "Waiting for permission…" else if (!effectsReady) (if(facePreparing) "Preparing filters…" else "AR filters unavailable") else "Capture photo"
        if (!::recordButton.isInitialized || !::controlsArea.isInitialized) return
        shutter.text = ""
        shutter.contentDescription = photoHint
        photoModeButton.isSelected = !videoMode
        videoModeButton.isSelected = videoMode
        photoModeButton.isEnabled = !photoBusy && job==null && pendingCapture==null
        videoModeButton.isEnabled = photoModeButton.isEnabled
        recordButton.visibility=if(videoMode) View.VISIBLE else View.GONE
        cancelVideoButton.visibility=if(videoMode && job?.canCancel==true) View.VISIBLE else View.GONE
        videoStatus.visibility=if(videoMode) View.VISIBLE else View.GONE
        val recordHint=if(job==null) (if(pendingCapture!=null) "Waiting for permission…" else if(!effectsReady) (if(facePreparing) "Preparing filters…" else "AR filters unavailable") else "Record video") else if(job.canStop) "Stop recording" else "Processing…"
        recordButton.text = if(job?.canStop==true) "■" else if(job!=null) "…" else "●"
        recordButton.contentDescription = recordHint
        captureHint.text = if(videoMode) recordHint else photoHint
        recordButton.isEnabled=videoMode && !photoBusy && (if(job==null) ready && effectsReady && pendingCapture==null else job.canStop)
        cancelVideoButton.isEnabled=job?.canCancel==true
        switchCamera.isEnabled=job==null && !photoBusy && pendingCapture==null && cameraBound && controller!=null && hasFront && hasRear
        fun setTree(view:View, enabled:Boolean) {
            view.isEnabled=enabled
            if(view is android.view.ViewGroup) for(i in 0 until view.childCount) setTree(view.getChildAt(i),enabled)
        }
        val controlsAvailable = job==null && !photoBusy && pendingCapture==null
        setTree(controlsArea,controlsAvailable)
        trackingToggle.isEnabled = controlsAvailable
        makeupToggle.isEnabled = controlsAvailable
        trackingToggle.visibility = if(job==null) View.VISIBLE else View.INVISIBLE
        makeupToggle.visibility = if(job==null) View.VISIBLE else View.GONE
        detailsScroll.visibility = if(job==null && !photoBusy && (trackingToggle.isSelected || makeupToggle.isSelected)) View.VISIBLE else View.GONE
        if(job==null) videoStatus.text="Record 1–5s. Effects rendered after Stop."
    }
    private fun resumeCaptureIfReady() {
        val capture = pendingCapture ?: return
        if (android.os.SystemClock.elapsedRealtime() - captureRequestedAt > 30_000L) { pendingCapture = null; refreshShutter(); return }
        if (capturePermissionInFlight || !lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED) || isFinishing || isDestroyed || !cameraBound || preview.previewStreamState.value != PreviewView.StreamState.STREAMING) return
        val effects = ArPhotoCapture.Effects(overlay.filter,overlay.makeupStrength,overlay.makeupTone,overlay.showBlush,overlay.showLipTint)
        if (effects.enabled && !faceReady) {
            if (facePreparing || action.visibility != View.VISIBLE) return
            pendingCapture = null; refreshShutter(); return
        }
        pendingCapture = null
        if (capture == Capture.PHOTO && !videoMode) capturePhoto()
        if (capture == Capture.VIDEO && videoMode) captureVideo()
        refreshShutter()
    }
    private fun requestCapturePermission(capture: Capture, microphone: Boolean) {
        if (capturePermissionInFlight) return
        pendingCapture = capture
        captureRequestedAt = android.os.SystemClock.elapsedRealtime()
        capturePermissionInFlight = true
        refreshShutter()
        try {
            if (microphone) microphonePermission.launch(Manifest.permission.RECORD_AUDIO)
            else storagePermission.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
        } catch (e: Exception) {
            pendingCapture = null; capturePermissionInFlight = false; refreshShutter()
            Toast.makeText(this, "Permission could not be requested. Check app Settings.", Toast.LENGTH_LONG).show()
        }
    }
    private fun capturePhoto() {
        if (videoMode || videoJob != null || photoBusy || controller == null || !allowed() || preview.previewStreamState.value != PreviewView.StreamState.STREAMING) return
        val settings = ArPhotoCapture.Effects(overlay.filter,overlay.makeupStrength,overlay.makeupTone,overlay.showBlush,overlay.showLipTint)
        if (settings.enabled && !faceReady) {
            Toast.makeText(this, "AR filters are still preparing. Retry face detection before capturing with effects.", Toast.LENGTH_LONG).show()
            return
        }
        if (Build.VERSION.SDK_INT < 29 && ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            requestCapturePermission(Capture.PHOTO, false); return
        }
        val bitmap = try { preview.bitmap } catch (e: Exception) { Log.e(TAG,"Capture failed",e); null }
        if (bitmap == null) { Toast.makeText(this,"Camera frame unavailable. Try again.",Toast.LENGTH_SHORT).show(); return }
        photoBusy = true; switchCamera.isEnabled = false; refreshShutter()
        val appContext = applicationContext
        Thread({
            try {
                val saved = ArPhotoCapture.save(appContext,bitmap,settings)
                executor.execute {
                    photoBusy = false; refreshShutter(); switchCamera.isEnabled = controller != null && hasFront && hasRear
                    if (isFinishing || isDestroyed || !lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) return@execute
                    photoDialog = AlertDialog.Builder(this)
                        .setTitle("Photo saved")
                        .setMessage("Pictures/IVEditor • ${saved.width} × ${saved.height}\n${saved.faces} faces with effects applied. Debug guides are excluded.")
                        .setPositiveButton("Open in editor") { _, _ ->
                            setResult(Activity.RESULT_OK,Intent().putExtra(PHOTO_RESULT,saved.json())); finish()
                        }
                        .setNegativeButton("Continue camera",null).show()
                }
            } catch (e: Exception) {
                Log.e(TAG,"AR photo capture failed",e)
                executor.execute {
                    photoBusy = false; refreshShutter(); switchCamera.isEnabled = controller != null && hasFront && hasRear
                    if (!isFinishing && !isDestroyed && lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED))
                        Toast.makeText(this,e.message ?: "Unable to save photo.",Toast.LENGTH_LONG).show()
                }
            } catch (e: LinkageError) {
                Log.e(TAG,"AR photo model unavailable",e)
                executor.execute {
                    photoBusy = false; refreshShutter(); switchCamera.isEnabled = controller != null && hasFront && hasRear
                    if (!isFinishing && !isDestroyed && lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED))
                        Toast.makeText(this,"Face detection unavailable.",Toast.LENGTH_LONG).show()
                }
            } finally { bitmap.recycle() }
        },"IVArPhotoCapture").start()
    }
    private fun captureVideo() {
        val camera=controller ?: return
        if(!videoMode || videoJob!=null || photoBusy || !allowed() || preview.previewStreamState.value!=PreviewView.StreamState.STREAMING) return
        val effects=ArPhotoCapture.Effects(overlay.filter,overlay.makeupStrength,overlay.makeupTone,overlay.showBlush,overlay.showLipTint)
        if (effects.enabled && !faceReady) {
            Toast.makeText(this, "AR filters are still preparing. Retry face detection before recording with effects.", Toast.LENGTH_LONG).show()
            return
        }
        if(Build.VERSION.SDK_INT<29 && ContextCompat.checkSelfPermission(this,Manifest.permission.WRITE_EXTERNAL_STORAGE)!=PackageManager.PERMISSION_GRANTED) {
            requestCapturePermission(Capture.VIDEO, false); return
        }
        if(recordAudio && ContextCompat.checkSelfPermission(this,Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED) {
            requestCapturePermission(Capture.VIDEO, true); return
        }
        val job=ArVideoRecording(applicationContext,camera,effects,recordAudio,
            status={ message ->
                if(!isFinishing && !isDestroyed) { refreshShutter(); videoStatus.text=message }
            }, done={ json,error ->
                videoJob=null
                if(!isFinishing && !isDestroyed) {
                    refreshShutter()
                    if(lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) {
                        if(json!=null) {
                            photoDialog=AlertDialog.Builder(this).setTitle("Video saved")
                                .setMessage("Movies/IVEditor • AR effects embedded in MP4.")
                                .setPositiveButton("Open in editor") { _,_ ->
                                    setResult(Activity.RESULT_OK,Intent().putExtra(PHOTO_RESULT,json)); finish()
                                }.setNegativeButton("Continue camera",null).show()
                        } else if(error!=null) {
                            Log.w(TAG,"AR video: $error")
                            Toast.makeText(this,error,Toast.LENGTH_LONG).show()
                        }
                    }
                }
            })
        videoJob=job; refreshShutter(); videoStatus.text="Starting recording…"
        job.start(); refreshShutter()
    }
    companion object { const val PHOTO_RESULT = "com.iveditor.AR_PHOTO_RESULT"; private const val TAG = "IVLiveCamera"; private const val MAKEUP_PANEL_ID = 0x00495353 }
}
