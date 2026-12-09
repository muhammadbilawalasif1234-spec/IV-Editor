const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const media = path.resolve(__dirname,'../android/app/src/main/java/com/iveditor/media');
const activity = fs.readFileSync(path.join(media,'LiveFaceCameraActivity.kt'),'utf8');
const drawable = fs.readFileSync(path.join(media,'ArLensThumbnailDrawable.kt'),'utf8');
const tile = fs.readFileSync(path.join(media,'ArPreviewTile.kt'),'utf8');
const geometry = fs.readFileSync(path.join(media,'ArFilterGeometry.kt'),'utf8');
const renderer = fs.readFileSync(path.join(media,'ArFilterRenderer.kt'),'utf8');
let count = 0;
function test(name,fn){fn();count++;console.log('PASS '+name);}
function includes(source,...parts){for(const p of parts)assert.ok(source.includes(p),p);}
test('all 11 lens choices including None use the real effect renderer',()=>{
 const entries=geometry.match(/enum class ArFilter[\s\S]*?\{([\s\S]*?);/)[1];
 const ids=[...entries.matchAll(/([A-Z_]+)\("[^"]+"\)/g)].map(m=>m[1]);
 assert.equal(ids.length,11);assert.equal(ids[0],'NONE');
 for(const id of ids) includes(renderer,`ArFilter.${id} ->`);
 includes(activity,'for (filter in ArFilter.entries)','ArPreviewTile(this, filter.label, ArLensThumbnailDrawable(filter), 58)');
 includes(drawable,'private val renderer = ArFilterRenderer()','renderer.draw(canvas, filter, pose)');
});
test('lenses use labelled tiles, not themed Android Button backgrounds',()=>{
 includes(activity,'LinearLayout.LayoutParams(dp(74),-2)','ArPreviewTile(this, filter.label, ArLensThumbnailDrawable(filter), 58)','tooltipText = filter.label');
 includes(tile,'addView(ImageView(context).apply','setImageDrawable(artwork)','imageTintList = null','LayoutParams(dp(diameterDp), dp(diameterDp))','outline.setOval(0, 0, view.width, view.height)','clipToOutline = true','text = label','minimumHeight = dp(48)');
 assert.ok(!tile.includes('Button(context)'));
});
test('selection and accessibility label stay in sync',()=>includes(activity,'overlay.filter = filter; refreshFilters(); refreshShutter()','view.isSelected = filter == overlay.filter','view.contentDescription = filter.label','selectedLabel.text = "Filter: ${overlay.filter.label}"','View.ACCESSIBILITY_LIVE_REGION_POLITE'));
test('lens strip scrolls to chosen and restored filter',()=>includes(activity,'lensScroll.smoothScrollTo(target, 0)','lensScroll.scrollTo(target, 0)','filterButtons[filter]?.let { revealLens(it, true) }','filterButtons[this@LiveFaceCameraActivity.overlay.filter]?.let { revealLens(it, false) }'));
test('thumbnail scales to bounds, is stateful and supports disabled/focus',()=>includes(drawable,'min(bounds.width(), bounds.height())','canvas.scale(side / 64f, side / 64f)','state.contains(android.R.attr.state_selected)','state.contains(android.R.attr.state_pressed)','state.contains(android.R.attr.state_enabled)','state.contains(android.R.attr.state_focused)','override fun isStateful() = true','invalidateSelf()'));
test('thumbnail uses vector drawing, not bitmaps or model downloads',()=>{assert.ok(!/BitmapFactory|createBitmap\(|FaceDetector|\.download\(/.test(drawable));includes(drawable,'RadialGradient','canvas.restoreToCount(saved)');});
test('makeup tones display actual existing colors',()=>includes(activity,'for(tone in ArMakeupGeometry.Tone.entries)','intArrayOf(tone.blush or Color.BLACK, tone.lips or Color.BLACK)','ArPreviewTile(this,tone.label,artwork,32)','overlay.makeupTone=tone; refreshTones()','chip.isSelected=tone==overlay.makeupTone','chip.contentDescription=tone.label'));
test('live intensity and both makeup toggles retained',()=>includes(activity,'max = 100','this@LiveFaceCameraActivity.overlay.makeupStrength = progress','strengthLabel.text = "${this@LiveFaceCameraActivity.overlay.makeupStrength}%"','overlay.showBlush = it','overlay.showLipTint = it','Decorative color overlays; not skin smoothing.'));
test('camera canvas and capped details panel preserved',()=>includes(activity,'frame.addView(preview, FrameLayout.LayoutParams(-1, -1))','frame.addView(overlay, FrameLayout.LayoutParams(-1, -1))','viewportHeight * .22f','detailsScroll.visibility = if(opening) View.VISIBLE else View.GONE'));
test('existing readiness and native capture preserved',()=>includes(activity,'setTree(controlsArea,controlsAvailable)','val effectsReady = !effectsEnabled || faceReady','ArPhotoCapture.save(appContext,bitmap,settings)','ArVideoRecording(applicationContext,camera,effects,recordAudio'));
test('lens corners are explicitly clipped independently of theme',()=>includes(drawable,'addCircle(32f,32f,31f,Path.Direction.CW)','canvas.clipPath(circularClip)','canvas.drawCircle(32f,32f,13f,paint)'));
test('tile children inherit selection and disabled state',()=>{assert.equal((tile.match(/setDuplicateParentStateEnabled\(true\)/g)||[]).length,2);includes(tile,'state_selected','state_enabled','setOnClickListener { onTap() }','getAccessibilityClassName()');});
test('capture is above carousel, makeup is below, selector is centered',()=>{assert.ok(activity.indexOf('dock.addView(modeRow')<activity.indexOf('dock.addView(captureRow'));assert.ok(activity.indexOf('dock.addView(captureRow')<activity.indexOf('dock.addView(controls'));assert.ok(activity.indexOf('controls.addView(lensScroll')<activity.indexOf('controls.addView(detailsScroll'));includes(activity,'LinearLayout.LayoutParams(dp(208),-2)','gravity = Gravity.CENTER_HORIZONTAL','text("IVEditor", 20f)');});
console.log(`${count}/${count} AR lens and makeup UI source-wiring checks passed (not Android runtime tests).`);
