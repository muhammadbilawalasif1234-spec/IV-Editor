# IVEditor Phase 4.5 — Intelligent Face Blur (experimental)

Android-first overlay for the verified Phase 4.4 source. Four existing files are modified; six new source/test files plus fixture and documentation are included. No changes to photo processing, registration, FFmpeg or ONNX Runtime. This package is based on the delivered Phase 4.4 sources, not a GitHub checkout. Review independent changes before replacing files.

## Scope

- Selected 1–5 second video segment only (not the whole original video). Output at 10 fps, SDR H.264/AAC, maximum 960 pixels longest side. Frame range rounds down to 100 ms increments. Each output frame is individually decoded and passed to the bundled ML Kit face detector. Multiple detected faces are processed with padded boxes. No identity recognition or persistent tracking IDs; moving boxes follow newly detected locations.
- Blur strength 1–100%; per-side margin 0, 15, 25, 40 or 60%; optional black rectangular covers; optional black whole frame when no face detected. If zero faces are detected throughout the entire segment, export fails even if the whole-frame cover option is enabled.
- Original selected audio retained if present. No audio anonymization. All detected faces processed; no face selection, general object detection, live blur preview, original-fps/full-length output, or reliable anonymization. Small, obscured, profile and rapidly moving faces may be missed. Even the cover-empty option cannot protect a missed face when a different face is detected. Review every frame before sharing. Use manual opaque coverage or omit sensitive footage if needed.
- Processing and file writing run on a worker. Cancellation is checked between frames and regions; a detector call in progress must complete before cancellation. Frame PNGs cleaned on normal completion, failure, or cancellation. Sudden process termination can leave cache files. Original media is unchanged.

## Installation (Windows PowerShell)

1. Ensure Phase 4.4 is committed. Open `android/app/build.gradle` and add inside the existing `dependencies` block:

```groovy
implementation("com.google.mlkit:face-detection:16.1.7")
```

Use Google's Maven repository (usually already configured by React Native). Do not replace existing dependencies or add the unbundled Play Services variant simultaneously. The bundled model does not require a separate runtime download. Official docs: https://developers.google.com/ml-kit/vision/face-detection/android

There is an open user report of 16 KB page-size compatibility issues with this exact artifact: https://github.com/googlesamples/mlkit/issues/1024 . Do not assume production compatibility. Check device page size with `adb shell getconf PAGE_SIZE`; inspect APK native library alignment and test on a 16 KB Android emulator before release. See https://developer.android.com/guide/practices/page-sizes .

2. Resolve the dependency before applying overlay:

```powershell
cd C:\IVEditor\android
.\gradlew.bat :app:dependencyInsight --dependency face-detection --configuration debugRuntimeClasspath
```

3. Extract the ZIP at `C:\IVEditor`, review the four changed existing files. Run:

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-face-blur.cjs
node scripts/test-ai-video.cjs
node scripts/test-video-blur.cjs
node scripts/test-video-mp3.cjs
cd android
.\gradlew.bat :app:generateCodegenArtifactsFromSchema
Select-String -Path ".\app\build\generated\source\codegen\java\com\iveditor\media\NativeIVVideoProcessorSpec.java" -Pattern "faceBlurToGallery"
.\gradlew.bat :app:compileDebugKotlin
cd ..
```

Stop Metro. Run `npm start -- --reset-cache` and in a second terminal `npx react-native run-android`.

If initialization fails, reproduce and collect `adb logcat -d -s IVFaceBlur` and `adb shell getconf PAGE_SIZE`. Keep the working FFmpeg dependency unchanged. No clean build required unless a specific error warrants it.

## Functional testing

Use `test-assets/face-blur-test-6s.mp4` (960 x 540, 20 fps, H.264 + 440 Hz AAC, 6 seconds). This is a synthetic moving-photo fixture, not live recorded people. The two image copies move independently; second enters at 1s, first exits at 4.5s, second exits at 5s. Face source: NASA public-domain photograph via scikit-image `data.astronaut()`, https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.astronaut .

- Open Face blur, select 0–5s, strength 85, margin 25%, export. Expect about 5 seconds, 50 processed frames, 960x540, original tone. Verify both moving boxes in the output, not just on preview.
- Select 1–4s, enable solid cover. Expect both faces covered throughout, subject to detector accuracy.
- Select 2–6s, toggle cover-empty. No-face tail should be black only with toggle on. Test 5–6s separately: should report no faces detected, no file published.
- Try own close-up single-face, multi-person, portrait and silent videos, including profile/occlusions. Confirm orientation, sound, start/end and cancellation. Test airplane mode after installation. Verify previous AI enhancement, manual region blur, MP3, audio and photo tools.
- Device-specific actual detector and encoding are unverified. Review output frame-by-frame before sharing.

## Local verification

181 TypeScript logic checks passed (10 new plus 171 prior). Five changed/new TS files syntax-transpiled. Ten pure Kotlin blur-math tests passed (including 1000 randomized bounding boxes). Run Kotlin tests with Kotlin CLI if installed:

```powershell
kotlinc android/app/src/main/java/com/iveditor/media/FaceBlurMath.kt scripts/FaceBlurMathTest.kt -include-runtime -d face-blur-tests.jar
java -jar face-blur-tests.jar
```

These tests do not run Android, ML Kit inference, Codegen, Media3 encoding or full RN typechecking. No Gradle build or native device testing performed here. Dependency resolution must be tested. Review licenses and SDK data disclosure requirements before shipping.
