# IVEditor Phase 5.1 — Live AR camera and facial landmarks

Baseline: the delivered Phase 4.7 overlay (not a direct checkout of your current GitHub branch). Three existing files are replaced, three Kotlin source files and one test are new. Review your Git diff; preserve any independent edits. No existing photo, video, FFmpeg, ONNX, ML Kit, AI-generation server or navigation changes are required beyond the added Home button and native launch method.

## Scope

Native Android CameraX preview with ML Kit bundled face detector in FAST mode, all available landmarks, temporary tracking IDs, face count, front/rear lens switching and an optional eye alignment guide. No frame uploads, saved images, recordings, facial recognition or actual AR accessories yet. Missing landmarks are not invented. CameraX `MlKitAnalyzer` returns view-referenced coordinates for matching preview/overlay bounds, including crop, rotation and mirroring. Camera lifecycle is bound to a separate, non-exported ComponentActivity. Analysis drops older frames when busy. The camera and detector are released on stop; stale results are discarded across lens switches and background/resume. The first launch shows a permission button; no microphone permission is needed. If denied permanently, the button opens app settings. Geometry is reused for future AR positioning.

## 1. Install dependencies (app-level build.gradle)

Add these four lines inside the existing dependencies block. Keep every working dependency, including `com.google.mlkit:face-detection:16.1.7` and the working FFmpeg version. All CameraX modules must use the same version. Do not paste over your Gradle file.

```groovy
implementation("androidx.camera:camera-camera2:1.5.3")
implementation("androidx.camera:camera-lifecycle:1.5.3")
implementation("androidx.camera:camera-view:1.5.3")
implementation("androidx.camera:camera-mlkit-vision:1.5.3")
```

CameraX camera-core and its other required artifacts are transitive. ComponentActivity and AndroidX Core are already supplied by the existing React Native Android stack. Check dependency resolution using PowerShell:

```powershell
cd C:\IVEditor\android
.\gradlew.bat :app:dependencyInsight --dependency camera-mlkit-vision --configuration debugRuntimeClasspath
.\gradlew.bat :app:dependencyInsight --dependency camera-core --configuration debugRuntimeClasspath
```

## 2. Update the existing main Android manifest

In `android/app/src/main/AndroidManifest.xml`, add these entries directly inside `<manifest>`, outside `<application>` (do not duplicate existing entries):

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-feature android:name="android.hardware.camera.any" android:required="false" />
<uses-feature android:name="android.hardware.camera" android:required="false" />
<uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />
<uses-feature android:name="android.hardware.camera.front" android:required="false" />
```

Add this activity directly inside the existing `<application>` alongside (not inside) `.MainActivity`:

```xml
<activity
    android:name=".media.LiveFaceCameraActivity"
    android:exported="false"
    android:theme="@android:style/Theme.Material.NoActionBar"
    android:launchMode="singleTop" />
```

Keep existing Internet, storage and debug manifest settings. Do not change MainApplication or MainActivity. This Activity is started via an explicit in-app intent.

## 3. Install the source and rebuild

Extract the ZIP to `C:\IVEditor`. Files are at project-relative paths. Existing modified files: `src/app/screens/HomeScreen.tsx`, `src/core/native/specs/NativeIVVideoProcessor.ts`, `android/app/src/main/java/com/iveditor/media/IVVideoProcessorModule.kt`. New files beside that module: `LiveFaceCameraActivity.kt`, `LiveFaceOverlay.kt`, `LiveFaceGeometry.kt`. Test: `scripts/LiveFaceGeometryTest.kt`. The Kotlin module adds only the `openLiveCamera` method; existing exports and job control are untouched.

```powershell
cd C:\IVEditor
npx tsc --noEmit
cd android
.\gradlew.bat :app:generateCodegenArtifactsFromSchema
Select-String -Path '.\app\build\generated\source\codegen\java\com\iveditor\media\NativeIVVideoProcessorSpec.java' -Pattern 'openLiveCamera'
.\gradlew.bat :app:compileDebugKotlin
cd ..
```

Stop Metro first, then use separate terminals: `npm start -- --reset-cache` and `npx react-native run-android`. Native rebuild mandatory. No npm install, new native package registration, model download or AI backend needed for this feature.

## 4. Test on device

- Open Home > Live AR camera > Grant camera permission > Allow. Preview should show current camera; green bounding boxes, yellow landmark dots, cyan eye guides and temporary IDs should update as faces move.
- Toggle Boxes, Landmarks and Eye guide separately. Face count should continue updating. Face count should be zero for a scene without faces. Some landmarks may disappear when a face is turned away.
- Move face left/right, closer/farther, tilt head; check alignment in mirrored selfie view. Add a second person; both should be tracked when detectable. Flip to rear and check orientation. Rotate phone; screen recreates and retains selected lens/toggles.
- Deny permission; preview must not open. Grant permission via button/settings; retry. Test device with only one lens if available. Tap Back or background app; camera should release; reopen and check. A stale overlay is cleared after one second without a result. Retry button appears if frames stop arriving.
- Airplane mode: bundled ML Kit detection should work; no connection to the local AI-video backend required. Test existing photo, video, MP3 and AI video-generation screens after rebuild.
- Debug logs: `adb logcat -d -s IVLiveCamera`. If a camera error occurs, send logs and Gradle error output. For permission troubleshooting, inspect `adb shell dumpsys package com.iveditor`.

## 5. Automated checks

11 pure Kotlin geometry tests passed, including 5,000 randomized rectangle/eye-order cases. 192 previous standalone TypeScript logic tests and nine Node backend tests were rerun and passed (212 checks total). Both changed TypeScript source files passed syntax-transpilation. Tests are not Android build or face detector tests. If standalone Kotlin compiler is installed, run from project root:

```powershell
kotlinc android/app/src/main/java/com/iveditor/media/LiveFaceGeometry.kt scripts/LiveFaceGeometryTest.kt -include-runtime -d "$env:TEMP\iv-live-face-test.jar"
java -jar "$env:TEMP\iv-live-face-test.jar"
```

Android SDK/Gradle build, full RN typechecking, CameraX dependency resolution, physical camera, permission behavior, actual detector, and coordinate alignment on hardware were not verified in this environment. Preview FPS varies by device. ML Kit may miss faces or landmarks and tracking IDs are session-local, not real identity. Check native library alignment for 16 KB devices before shipping (including existing ML Kit dependencies). No recordings, photo capture, masks or face mesh yet. The new screen is deliberately native for low overhead; later UI work may integrate it differently.

References: https://developer.android.com/media/camera/camerax/mlkitanalyzer ; https://developer.android.com/jetpack/androidx/releases/camera ; https://developers.google.com/ml-kit/vision/face-detection/android

Commit only after device verification: `git add .`, `git commit -m "Complete Phase 5.1 live camera and facial landmarks"`, `git push`.
