package com.iveditor.media

import android.Manifest
import android.app.AlertDialog
import android.app.Activity
import android.os.Build
import android.widget.Toast
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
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
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetector
import com.google.mlkit.vision.face.FaceDetectorOptions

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
    private lateinit var recordButton: Button
    private lateinit var cancelVideoButton: Button
    private lateinit var videoStatus: TextView
    private lateinit var controlsArea: View
    private var recordAudio = true
    private val microphonePermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (!isFinishing && !isDestroyed) Toast.makeText(this, if (granted) "Microphone granted. Tap Record video again." else "Microphone denied. Turn off Record audio for silent video.", Toast.LENGTH_LONG).show()
    }
    private var photoDialog: AlertDialog? = null
    private val storagePermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (!isFinishing && !isDestroyed) Toast.makeText(this, if (granted) "Storage granted. Tap capture or record again." else "Storage permission is required to save media on Android 7–9.", Toast.LENGTH_LONG).show()
    }
    private var controller: LifecycleCameraController? = null
    private var detector: FaceDetector? = null
    private var front = true
    private var generation = 0L
    private var permissionAsked = false
    private var hasFront = false
    private var hasRear = false
    private var lastError: String? = null
    private val executor by lazy { ContextCompat.getMainExecutor(this) }
    private val stale = Runnable {
        overlay.clear()
        if (controller != null) {
            status.text = "Waiting for fresh camera frames…"
            action.text = "Retry camera"; action.visibility = View.VISIBLE
        }
    }
    private val permission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (!lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) return@registerForActivityResult
        if (granted) startCamera() else showPermission()
    }

    private fun dp(n: Int) = (n * resources.displayMetrics.density + .5f).toInt()
    private fun allowed() = ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
    private fun text(value: String, size: Float) = TextView(this).apply { text = value; textSize = size; setTextColor(Color.WHITE) }
    private fun button(label: String, click: () -> Unit) = Button(this).apply {
        text = label; isAllCaps = false; textSize = 14f; minHeight = dp(48)
        setTextColor(Color.WHITE)
        backgroundTintList = android.content.res.ColorStateList(
            arrayOf(intArrayOf(-android.R.attr.state_enabled), intArrayOf()),
            intArrayOf(Color.rgb(57,76,66), Color.rgb(32,45,40)))
        setOnClickListener { click() }
    }
    private fun toggle(label: String, initial: Boolean, changed: (Boolean) -> Unit) = CheckBox(this).apply {
        text = label; setTextColor(Color.WHITE); isChecked = initial; setOnCheckedChangeListener { _, value -> changed(value) }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        front = savedInstanceState?.getBoolean("front", true) ?: true
        permissionAsked = savedInstanceState?.getBoolean("asked", false) ?: false
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; setBackgroundColor(Color.rgb(16, 22, 21))
        }
        val header = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(dp(12), dp(6), dp(12), dp(6)) }
        header.addView(button("Back") { finish() })
        header.addView(text("AR Studio", 20f).apply { gravity = Gravity.CENTER }, LinearLayout.LayoutParams(0, -2, 1f))
        switchCamera = button("Flip") {
            if (!photoBusy && videoJob == null && hasFront && hasRear) { front = !front; stopCamera(); startCamera() }
        }.apply { isEnabled = false; contentDescription = "Switch front or rear camera" }
        header.addView(switchCamera)
        root.addView(header, LinearLayout.LayoutParams(-1, -2))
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
        root.addView(frame, LinearLayout.LayoutParams(-1, 0, 1f))
        val controls = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(12), dp(8), dp(12), dp(10)); setBackgroundColor(Color.rgb(26,36,33)) }
        status = text("Starting camera…", 15f).apply { minHeight = dp(34); gravity = Gravity.CENTER_VERTICAL }
        controls.addView(status)
        val switches = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        switches.addView(toggle("Boxes", overlay.showBoxes) { overlay.showBoxes = it }, LinearLayout.LayoutParams(0, -2, 1f))
        switches.addView(toggle("Landmarks", overlay.showPoints) { overlay.showPoints = it }, LinearLayout.LayoutParams(0, -2, 1.2f))
        switches.addView(toggle("Eye guide", overlay.showEyeGuide) { overlay.showEyeGuide = it }, LinearLayout.LayoutParams(0, -2, 1.1f))
        controls.addView(switches)
        controls.addView(toggle("Smooth tracking", overlay.smoothTracking) { overlay.smoothTracking = it })
        val filterRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        val filterButtons = mutableMapOf<ArFilter, Button>()
        val selectedLabel = text("Filter: ${overlay.filter.label}", 13f)
        fun refreshFilters() {
            selectedLabel.text = "Filter: ${overlay.filter.label}"
            filterButtons.forEach { (filter, view) ->
                view.isSelected = filter == overlay.filter
                view.backgroundTintList = android.content.res.ColorStateList.valueOf(if (view.isSelected) Color.rgb(23,104,62) else Color.rgb(32,45,40))
                view.setTextColor(Color.WHITE)
                view.contentDescription = filter.label + if (view.isSelected) ", selected" else ""
            }
        }
        for (filter in ArFilter.entries) {
            val chip = button(filter.label) { overlay.filter = filter; refreshFilters() }
            filterButtons[filter] = chip
            filterRow.addView(chip, LinearLayout.LayoutParams(-2,-2).apply { marginEnd = dp(4) })
        }
        controls.addView(selectedLabel)
        controls.addView(HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            addView(filterRow, FrameLayout.LayoutParams(-2,-2))
        }, LinearLayout.LayoutParams(-1,-2))
        refreshFilters()
        val makeupPanel = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val makeupToggle = button("Makeup controls") {
            makeupPanel.visibility = if (makeupPanel.visibility == View.VISIBLE) View.GONE else View.VISIBLE
        }
        controls.addView(makeupToggle)
        makeupPanel.visibility = if (savedInstanceState?.getBoolean("makeupExpanded", false) == true) View.VISIBLE else View.GONE
        makeupPanel.id = MAKEUP_PANEL_ID
        val strengthLabel = text("Makeup intensity: ${overlay.makeupStrength}%", 13f)
        makeupPanel.addView(strengthLabel)
        makeupPanel.addView(SeekBar(this).apply {
            max = 100; progress = this@LiveFaceCameraActivity.overlay.makeupStrength
            contentDescription = "Makeup intensity"
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                    this@LiveFaceCameraActivity.overlay.makeupStrength = progress
                    strengthLabel.text = "Makeup intensity: ${this@LiveFaceCameraActivity.overlay.makeupStrength}%"
                }
                override fun onStartTrackingTouch(seekBar: SeekBar?) = Unit
                override fun onStopTrackingTouch(seekBar: SeekBar?) = Unit
            })
        })
        val makeupSwitches = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        makeupSwitches.addView(toggle("Blush", overlay.showBlush) { overlay.showBlush = it }, LinearLayout.LayoutParams(0,-2,1f))
        makeupSwitches.addView(toggle("Lip tint", overlay.showLipTint) { overlay.showLipTint = it }, LinearLayout.LayoutParams(0,-2,1f))
        makeupPanel.addView(makeupSwitches)
        val toneRow=LinearLayout(this).apply { orientation=LinearLayout.HORIZONTAL }
        val toneButtons=mutableMapOf<ArMakeupGeometry.Tone,Button>()
        fun refreshTones() {
            toneButtons.forEach { (tone, chip) ->
                chip.isSelected=tone==overlay.makeupTone
                chip.backgroundTintList=android.content.res.ColorStateList.valueOf(if(chip.isSelected) Color.rgb(23,104,62) else Color.rgb(32,45,40))
                chip.setTextColor(Color.WHITE)
                chip.contentDescription=tone.label + if(chip.isSelected) ", selected" else ""
            }
        }
        for(tone in ArMakeupGeometry.Tone.entries) {
            val chip=button(tone.label) { overlay.makeupTone=tone; refreshTones() }
            toneButtons[tone]=chip; toneRow.addView(chip,LinearLayout.LayoutParams(0,-2,1f))
        }
        makeupPanel.addView(toneRow);refreshTones()
        makeupPanel.addView(text("Decorative color overlays; not skin smoothing.",12f))
        controls.addView(makeupPanel)
        controls.addView(text("On-device AR • Photos use preview resolution.", 12f))
        controls.addView(toggle("Record audio (video)", recordAudio) { recordAudio = it })
        action = button("Enable camera") { requestOrRetry() }
        controls.addView(action, LinearLayout.LayoutParams(-1, -2))
        val controlsScroll = object : ScrollView(this) {
            override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
                val available = View.MeasureSpec.getSize(heightMeasureSpec)
                val screenCap = (resources.displayMetrics.heightPixels * .46f).toInt().coerceAtLeast(dp(100))
                val cap = if (View.MeasureSpec.getMode(heightMeasureSpec) == View.MeasureSpec.UNSPECIFIED) screenCap else minOf(available,screenCap)
                super.onMeasure(widthMeasureSpec,View.MeasureSpec.makeMeasureSpec(cap,View.MeasureSpec.AT_MOST))
            }
        }.apply { isFillViewport = false; addView(controls, FrameLayout.LayoutParams(-1,-2)) }
        shutter = button("Capture photo") { capturePhoto() }.apply { isEnabled = false; backgroundTintList = android.content.res.ColorStateList(arrayOf(intArrayOf(-android.R.attr.state_enabled), intArrayOf()), intArrayOf(Color.rgb(57,76,66),Color.rgb(23,104,62))) }
        root.addView(shutter, LinearLayout.LayoutParams(-1,-2))
        videoModeButton = button("Switch to video mode") {
            if (!photoBusy && videoJob == null) {
                videoMode = !videoMode
                stopCamera(); if (allowed()) startCamera() else showPermission()
            }
        }
        root.addView(videoModeButton,LinearLayout.LayoutParams(-1,-2))
        videoStatus = text("Record 1–5s. Effects rendered after Stop.",13f).apply { gravity=Gravity.CENTER; visibility=View.GONE }
        root.addView(videoStatus,LinearLayout.LayoutParams(-1,-2))
        val recordingRow = LinearLayout(this).apply { orientation=LinearLayout.HORIZONTAL }
        recordButton = button("Record video") {
            val job=videoJob
            if(job!=null) { job.stop(); refreshShutter() } else captureVideo()
        }.apply { isEnabled=false }
        cancelVideoButton=button("Cancel video") { videoJob?.cancel(); refreshShutter() }.apply { isEnabled=false }
        recordingRow.addView(recordButton,LinearLayout.LayoutParams(0,-2,1f))
        recordingRow.addView(cancelVideoButton,LinearLayout.LayoutParams(0,-2,1f))
        root.addView(recordingRow,LinearLayout.LayoutParams(-1,-2))
        controlsArea=controlsScroll
        refreshShutter()
        root.addView(controlsScroll, LinearLayout.LayoutParams(-1, -2))
        preview.previewStreamState.observe(this) { refreshShutter() }
        setContentView(root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }
        ViewCompat.requestApplyInsets(root)
    }

    override fun onStart() {
        super.onStart()
        if (allowed()) startCamera() else showPermission()
    }
    override fun onStop() {
        photoDialog?.dismiss(); photoDialog = null
        videoJob?.cancel()
        stopCamera()
        super.onStop()
    }
    override fun onSaveInstanceState(outState: Bundle) {
        outState.putBoolean("front", front); outState.putBoolean("asked", permissionAsked)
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
        status.text = "Camera permission is required for live detection."
        action.visibility = View.VISIBLE
        action.text = if (permissionAsked && !shouldShowRequestPermissionRationale(Manifest.permission.CAMERA)) "Open app settings" else "Grant camera permission"
    }
    private fun requestOrRetry() {
        if (videoJob != null || photoBusy) return
        if (allowed()) { stopCamera(); startCamera(); return }
        if (permissionAsked && !shouldShowRequestPermissionRationale(Manifest.permission.CAMERA)) {
            try { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))) }
            catch (e: Exception) { Log.w(TAG, "Cannot open settings", e); status.text = "Enable camera permission in Android Settings." }
        } else { permissionAsked = true; permission.launch(Manifest.permission.CAMERA) }
    }
    private fun selector() = if (front) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA

    private fun startCamera() {
        if (!allowed() || controller != null || isFinishing || isDestroyed) return
        val token = ++generation
        lastError = null
        status.text = "Starting camera…"; switchCamera.isEnabled = false; action.visibility = View.GONE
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
                    camera.setEnabledUseCases(CameraController.IMAGE_ANALYSIS or (if(videoMode) CameraController.VIDEO_CAPTURE else 0))
                    camera.setImageAnalysisBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    val engine = FaceDetection.getClient(FaceDetectorOptions.Builder()
                        .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST)
                        .setLandmarkMode(FaceDetectorOptions.LANDMARK_MODE_ALL)
                        .enableTracking().build())
                    detector = engine
                    camera.setImageAnalysisAnalyzer(executor, MlKitAnalyzer(
                        listOf(engine), ImageAnalysis.COORDINATE_SYSTEM_VIEW_REFERENCED, executor
                    ) { result ->
                        if (token == generation && controller === camera) {
                            overlay.removeCallbacks(stale)
                            val error = result.getThrowable(engine)
                            val faces = if (error == null) result.getValue(engine) else null
                            if (faces == null) {
                                overlay.clear()
                                if (error != null && lastError != error.toString()) { Log.w(TAG, "Face analysis failed", error); lastError = error.toString() }
                                status.text = if (error == null) "Waiting for detection…" else "Face detection unavailable. Tap Retry."
                                if (error != null) { action.text = "Retry camera"; action.visibility = View.VISIBLE }
                            } else {
                                lastError = null
                                action.visibility = View.GONE
                                overlay.update(faces)
                                val count = faces.size
                                status.text = "${if (front) "Front" else "Rear"} camera • $count ${if (count == 1) "face" else "faces"} detected"
                            }
                            overlay.postDelayed(stale, 1000)
                        }
                    })
                    preview.controller = camera
                    camera.bindToLifecycle(this)
                    switchCamera.isEnabled = !photoBusy && videoJob == null && hasFront && hasRear
                    refreshShutter()
                    status.text = "Waiting for face detection…"
                    overlay.postDelayed(stale, 1000)
                } catch (e: Exception) { fail(token, e) }
                catch (e: LinkageError) { fail(token, e) }
            }, executor)
        } catch (e: Exception) { fail(token, e) }
        catch (e: LinkageError) { fail(token, e) }
    }

    private fun fail(token: Long, error: Throwable) {
        if (token != generation) return
        Log.e(TAG, "Cannot start live camera", error)
        stopCamera()
        status.text = "Camera unavailable. Check permissions or close other camera apps."
        action.text = "Retry camera"; action.visibility = View.VISIBLE
    }
    private fun stopCamera() {
        ++generation
        overlay.removeCallbacks(stale); overlay.clear()
        switchCamera.isEnabled = false
        val camera = controller; controller = null
        refreshShutter()
        runCatching { camera?.clearImageAnalysisAnalyzer() }
        runCatching { preview.controller = null }
        runCatching { camera?.unbind() }
        runCatching { detector?.close() }; detector = null
    }
    private fun refreshShutter() {
        if (!::shutter.isInitialized) return
        val ready=controller != null && allowed() && preview.previewStreamState.value == PreviewView.StreamState.STREAMING
        val job=videoJob
        shutter.isEnabled = !videoMode && !photoBusy && job==null && ready
        shutter.visibility = if(videoMode) View.GONE else View.VISIBLE
        shutter.text = if (photoBusy) "Saving photo…" else "Capture photo"
        if (!::recordButton.isInitialized || !::controlsArea.isInitialized) return
        videoModeButton.text=if(videoMode) "Switch to photo mode" else "Switch to video mode"
        videoModeButton.isEnabled=!photoBusy && job==null
        recordButton.visibility=if(videoMode) View.VISIBLE else View.GONE
        cancelVideoButton.visibility=if(videoMode) View.VISIBLE else View.GONE
        videoStatus.visibility=if(videoMode) View.VISIBLE else View.GONE
        recordButton.text=if(job==null) "Record video" else if(job.canStop) "Stop recording" else "Processing…"
        recordButton.isEnabled=videoMode && !photoBusy && (if(job==null) ready else job.canStop)
        cancelVideoButton.isEnabled=job?.canCancel==true
        switchCamera.isEnabled=job==null && !photoBusy && controller!=null && hasFront && hasRear
        fun setTree(view:View, enabled:Boolean) {
            view.isEnabled=enabled
            if(view is android.view.ViewGroup) for(i in 0 until view.childCount) setTree(view.getChildAt(i),enabled)
        }
        setTree(controlsArea,job==null)
        if(job==null) videoStatus.text="Record 1–5s. Effects rendered after Stop."
    }
    private fun capturePhoto() {
        if (videoMode || videoJob != null || photoBusy || controller == null || !allowed() || preview.previewStreamState.value != PreviewView.StreamState.STREAMING) return
        if (Build.VERSION.SDK_INT < 29 && ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            storagePermission.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE); return
        }
        val settings = ArPhotoCapture.Effects(overlay.filter,overlay.makeupStrength,overlay.makeupTone,overlay.showBlush,overlay.showLipTint)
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
        if(Build.VERSION.SDK_INT<29 && ContextCompat.checkSelfPermission(this,Manifest.permission.WRITE_EXTERNAL_STORAGE)!=PackageManager.PERMISSION_GRANTED) {
            storagePermission.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE); return
        }
        if(recordAudio && ContextCompat.checkSelfPermission(this,Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED) {
            microphonePermission.launch(Manifest.permission.RECORD_AUDIO); return
        }
        val effects=ArPhotoCapture.Effects(overlay.filter,overlay.makeupStrength,overlay.makeupTone,overlay.showBlush,overlay.showLipTint)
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
