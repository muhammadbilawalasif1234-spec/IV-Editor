const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../android/app/src/main/java/com/iveditor/media/LiveFaceCameraActivity.kt'),'utf8');
let count=0;
function test(name,fn){fn();count++;console.log('PASS '+name);}
function contains(...parts){for(const p of parts)assert.ok(source.includes(p),p);}
test('preview and tracking overlay fill same frame, chrome layered separately',()=>{
 contains('frame.addView(preview, FrameLayout.LayoutParams(-1, -1))','frame.addView(overlay, FrameLayout.LayoutParams(-1, -1))','root.addView(frame, FrameLayout.LayoutParams(-1, -1))','root.addView(chrome,FrameLayout.LayoutParams(-1,-1))');
 assert.ok(source.indexOf('root.addView(frame')<source.indexOf('root.addView(chrome'));assert.ok(!source.includes('root.addView(frame, LinearLayout.LayoutParams(-1, 0, 1f))'));
});
test('controls respect system bars and cutouts',()=>contains('WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()','v.setPadding(bars.left, bars.top, bars.right, bars.bottom)'));
test('optional panels mutually exclusive, capped, initially collapsed',()=>contains('trackingPanel.visibility = View.GONE','makeupExpanded','viewportHeight * .22f','trackingPanel.visibility = if(opening && panel === trackingPanel)','makeupPanel.visibility = if(opening && panel === makeupPanel)','detailsScroll.visibility = if(opening) View.VISIBLE else View.GONE'));
test('filters remain horizontal and selected filter restored',()=>contains('for (filter in ArFilter.entries)','HorizontalScrollView(this)','filterButtons[this@LiveFaceCameraActivity.overlay.filter]','view.isSelected = filter == overlay.filter'));
test('photo and video are explicit selectable modes',()=>contains('modeButton("Photo",false)','modeButton("Video",true)','photoModeButton.isSelected = !videoMode','videoModeButton.isSelected = videoMode','if (video == videoMode || photoBusy || videoJob != null || pendingCapture != null) return'));
test('circular capture targets and accessible labels',()=>contains('captureBackground(video)','dp(66),dp(66),Gravity.CENTER','shutter.contentDescription = photoHint','recordButton.contentDescription = recordHint','minHeight = dp(48)'));
test('capture and recording stop/cancel remain wired',()=>contains('shutter = captureButton(false) { capturePhoto() }','job.stop(); refreshShutter()','else captureVideo()','videoJob?.cancel(); refreshShutter()','cancelVideoButton.visibility=if(videoMode && job?.canCancel==true)'));
test('effects and camera readiness still gate capture',()=>contains('val effectsReady = !effectsEnabled || faceReady','ready && effectsReady && pendingCapture==null','setTree(controlsArea,controlsAvailable)','trackingToggle.isEnabled = controlsAvailable','makeupToggle.isEnabled = controlsAvailable'));
test('retry remains available in top chrome',()=>contains('top.addView(action','requestOrRetry()','action.text = "Retry AR filters"','action.text = "Retry camera"'));
test('photo output uses camera bitmap not screen chrome',()=>contains('val bitmap = try { preview.bitmap }','ArPhotoCapture.save(appContext,bitmap,settings)','setResult(Activity.RESULT_OK,Intent().putExtra(PHOTO_RESULT,saved.json()))'));
test('video output retains recording pipeline',()=>contains('ArVideoRecording(applicationContext,camera,effects,recordAudio','Record 1–5s. Effects rendered after Stop.','putExtra(PHOTO_RESULT,json)'));
test('tracking, makeup and recording audio controls retained',()=>contains('overlay.showBoxes = it','overlay.showPoints = it','overlay.showEyeGuide = it','overlay.smoothTracking = it','this@LiveFaceCameraActivity.overlay.makeupStrength = progress','overlay.showBlush = it','overlay.showLipTint = it','overlay.makeupTone=tone','recordAudio = it'));
console.log(`${count}/${count} AR camera UI source-wiring checks passed (not Android runtime tests).`);
