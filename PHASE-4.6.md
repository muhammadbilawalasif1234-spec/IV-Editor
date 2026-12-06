# IVEditor — Phase 4.6: Intelligent Object Blur

## Scope
- Android React Native CLI overlay, based on the delivered Phase 4.5 ZIP (not a current GitHub checkout).
- ML Kit object detection in SINGLE_IMAGE_MODE, independently on every sampled output frame, up to five detections. Not persistent object identity tracking.
- All objects (no classifier filter) or one coarse category: fashion, home goods, food, places, plants. Category confidence 0–100% filters returned classifier labels, not object detection confidence. The detector may not return low-confidence labels even with the threshold at zero.
- Select a 1–5 second range (rounded down to whole 100 ms intervals), output at 10 fps, at most 960 pixels on longest side, no deliberate upscaling other than even encoder dimensions. Source limited to approximately 4K pixel count.
- Adjustable blur, margin, solid cover and optional black frames when no matching detection exists. If entire segment has no matching detections, fail without publishing. No live effect preview; original selected segment can be previewed. Export only selected segment, preserving its corresponding audio where present.
- Object detection is an unbundled API and requires an initial model download, as documented by Google. Keep internet available on first use; try again after model initialization if unavailable. Offline inference after model availability must be tested on target device. No manual ONNX asset download for this phase.

## Install
1. Commit or back up your working Phase 4.5 code. Review independent changes before overwriting files.
2. Add this line inside `android/app/build.gradle` dependencies, preserving all existing dependencies including face-detection 16.1.7, Media3, ONNX Runtime and FFmpeg:

```groovy
implementation("com.google.mlkit:object-detection:17.0.2")
```

3. From `C:\IVEditor\android`, verify dependency resolution:

```powershell
.\gradlew.bat :app:dependencyInsight --dependency object-detection --configuration debugRuntimeClasspath
```

4. Extract this ZIP into `C:\IVEditor`. Four existing source files are replaced, four production source files are added, and two test files are added. Review `git diff`. Do not change package registration, package.json, AndroidManifest.xml or existing models.
5. From project root:

```powershell
npx tsc --noEmit
node scripts/test-object-blur.cjs
node scripts/test-face-blur.cjs
node scripts/test-ai-video.cjs
node scripts/test-video-blur.cjs
```

6. Regenerate Codegen and compile from `android`:

```powershell
.\gradlew.bat :app:generateCodegenArtifactsFromSchema
Select-String -Path ".\app\build\generated\source\codegen\java\com\iveditor\media\NativeIVVideoProcessorSpec.java" -Pattern "objectBlurToGallery"
.\gradlew.bat :app:compileDebugKotlin
```

7. Stop old Metro; from root use `npm start -- --reset-cache` and `npx react-native run-android` in separate terminals.

## Device tests
Record a 6–8 second landscape video of real, prominent objects (a potted plant and a bag or a plate of fruit on a table). Move them slowly, keep them large, well-lit and visually distinct. Add a spoken sound or other audio to test sync. A real video is preferable to synthetic rectangles, which the detector may not recognize.

- Select Object blur, All objects, 0–5 seconds, strength 85, margin 25, solid cover off, cover empty off. First test with internet and current Google Play services. If model unavailable, retry once model is available. Capture `adb logcat -d -s IVObjectBlur` if it fails repeatedly.
- Verify detected objects are blurred as they move, output is approximately five seconds with corresponding audio, output is 10 fps and longest side <=960. Review every exported frame.
- Select Plants or Food, compare with All objects; try lower confidence if no matching labels returned. Unknown labels are included only in All objects. The categories are coarse and cannot guarantee particular object types.
- Test black cover, margin changes, low/high blur, selected 1–4 seconds, portrait and silent video, cancellation and retry.
- Try no prominent objects: if no matching objects anywhere, no output should be published. With cover-empty enabled and at least one matching detection elsewhere, frames without matches should be fully black.
- Test offline after successful first-use setup. Recheck previous face blur, AI video enhancement and MP3 conversion.
- Output is saved to `Movies/IVEditor/`; source remains unchanged.

## Verified here
192 TypeScript logic tests passed (181 prior + 11 new), including 5,000 randomized new settings/range cases. Nine pure Kotlin selection tests passed (including 2,000 randomized checks). Ten existing Kotlin blur-math tests passed. Five changed/new TS/TSX files passed syntax transpilation. Full app typecheck, Android compilation, Gradle dependency resolution, model initialization, actual object detection and video export are not tested here. No test-video output or accuracy claim is made. APK native alignment and device performance need production verification.

## Limitations
Not a general COCO-class detector, no car/license plate-specific detection, no individual object selection or persistent tracking IDs, no full-duration processing, no original frame rate preservation. ML Kit may miss or misclassify objects. All mode includes unlabeled detections. Classifier threshold does not guarantee precision/recall. No guarantee of anonymization: other identifying details and audio can remain. Cover-empty only covers a frame when no matching objects are detected, not when some objects are missed. Cancel is cooperative between detector tasks/frames and during encoding; current inference cannot be interrupted. Temporary PNGs are removed on normal failure, completion or cancellation; process termination may leave cache files.

## Sources
- https://developers.google.com/ml-kit/vision/object-detection/android
- https://developers.google.com/android/reference/com/google/mlkit/vision/objects/defaults/PredefinedCategory
