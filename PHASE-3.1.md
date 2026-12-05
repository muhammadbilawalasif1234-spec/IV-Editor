# IVEditor Phase 3.1 — Native video trimming (Android)

This is a source overlay for the working Phase 2.3 project, not a new React Native project. Keep all existing photo source, npm packages, manifest, package.json and native registration for the image module. The only replaced source file is src/features/video-editor/VideoEditorScreen.tsx. Two manual native configuration edits are required below. Back up your project and review `git diff` before replacing any locally customized source.

## 1. Verify Media3 version BEFORE adding Transformer

From PowerShell:

```powershell
cd C:\IVEditor\android
.\gradlew.bat :app:dependencyInsight --dependency media3-common --configuration debugRuntimeClasspath
.\gradlew.bat :app:dependencyInsight --dependency media3-exoplayer --configuration debugRuntimeClasspath
cd ..
```

The published react-native-video v6.20.0 Android configuration defaults to Media3 1.8.0. Confirm **both resolved versions** are 1.8.0 (inspect any `->` selected version). If they differ, do not add this pinned dependency; obtain a compatible aligned version first. No npm install is required.

## 2. Extract this ZIP into C:\IVEditor

Replace VideoEditorScreen.tsx only if compatible with your existing changes. All other source files here are new.

## 3. Add Transformer to android/app/build.gradle (NOT android/build.gradle)

Inside the existing `dependencies { ... }` block add:

```groovy
implementation("androidx.media3:media3-transformer:1.8.0")
```

Do not replace the rest of the file. Media3 Transformer supplies its transitive dependencies. Confirm that the resolved Media3 versions stay aligned after adding it:

```powershell
cd android
.\gradlew.bat :app:dependencyInsight --dependency media3-transformer --configuration debugRuntimeClasspath
.\gradlew.bat :app:dependencyInsight --dependency media3-common --configuration debugRuntimeClasspath
.\gradlew.bat :app:dependencyInsight --dependency media3-exoplayer --configuration debugRuntimeClasspath
cd ..
```

## 4. Register the second TurboModule

Open android/app/src/main/java/com/iveditor/MainApplication.kt. Keep the existing image processor registration. Add the following line to the SAME `PackageList(this).packages.apply { ... }` block (do not add another block):

```kotlin
packageList = PackageList(this).packages.apply {
    add(com.iveditor.media.IVImageProcessorPackage())
    add(com.iveditor.media.IVVideoProcessorPackage())
},
```

The existing Codegen config already scans src/core/native/specs and generates Java in com.iveditor.media. No package.json edits are needed. The Phase 2 manifest already declares WRITE_EXTERNAL_STORAGE with maxSdkVersion=28; ensure that declaration is still present if you test Android 7–9. Android 10+ uses MediaStore without this legacy permission.

## 5. Verify TypeScript and independent tests

```powershell
npx tsc --noEmit
node scripts/test-video-trim.cjs
node scripts/test-timeline.cjs
node scripts/test-photo-operations.cjs
node scripts/test-visual-crop.cjs
node scripts/test-photo-adjustments.cjs
node scripts/test-photo-filters.cjs
```

All 12 trim tests and the 57 existing TS tests passed in the source-package environment. The new TS/TSX files were syntax-transpiled. This is not a substitute for full React Native typechecking or an Android build. No Android native export was run here.

## 6. Generate Codegen, compile and install

```powershell
cd android
.\gradlew.bat :app:generateCodegenArtifactsFromSchema
Test-Path '.\app\build\generated\source\codegen\java\com\iveditor\media\NativeIVVideoProcessorSpec.java'
.\gradlew.bat :app:compileDebugKotlin
cd ..
```

Test-Path should return True. Stop on any failure and inspect the first actionable error. Do not clear all Gradle caches or edit unrelated build settings. Start Metro in one terminal and run the Android build in another:

```powershell
npm start -- --reset-cache
```

```powershell
npx react-native run-android
```

## 7. Device acceptance tests

`test-assets/trim-test-12s.mp4` is a 12-second synthetic H.264/AAC test video (320x240, 30fps). Copy it to your phone or run `adb push .\test-assets\trim-test-12s.mp4 /sdcard/Download/` and locate it with the system picker. It contains red 0–4s (440Hz), green 4–8s (660Hz), blue 8–12s (880Hz). Select 4.000–8.000s with the trim handles and fine adjustment buttons. Preview selection, export, then tap Play exported MP4. The file should contain approximately four seconds of the green segment with its corresponding audio; exact boundaries are limited by video frame and audio sample timing. Find the file in Movies/IVEditor and play it independently from the gallery. Verify the original is still 12 seconds. Also test a non-keyframe range (1.2–5.7s), a real phone recording, a silent video, portrait and landscape clips, permission denial on Android 7–9, cancel while processing a long video, and another export after cancellation. Test photo crop/filters/export and normal video playback again.

## Scope and limitations

Android-only; single local source, one contiguous range, H.264/AAC MP4 output when supported by device codecs. The timeline is a proportional selection bar with draggable handles and 100ms fine steps, not a thumbnail strip. Preview uses react-native-video v6 cropStart/cropEnd, whereas export is an actual Media3 transformation. The player view is removed while export is active to reduce decoder contention. Native progress may be indeterminate; cancellation is available during transformation, not while publishing the finished file. This is an in-app export, not a persistent background job; do not kill the app during processing. Original files are not overwritten. Source durations above 24 hours are rejected. Large, unsupported, DRM, HDR or unusual codec inputs may fail or require further handling. Multiple clip composition, split/delete/replace, audio editing, thumbnails, video blur, AI and persistent drafts remain separate phases. The existing GitHub repository was not accessed; this overlay is based on the uploaded configuration and prior source packages.

References: https://developer.android.com/media/media3/transformer/getting-started ; https://developer.android.com/media/implement/editing-app ; https://docs.thewidlarzgroup.com/react-native-video/docs/v6/component/props/ ; https://github.com/TheWidlarzGroup/react-native-video/blob/v6.20.0/android/gradle.properties
