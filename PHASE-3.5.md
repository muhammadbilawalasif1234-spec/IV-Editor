# IVEditor Phase 3.5 — MP3 conversion (Android)

## Scope and integration
This overlay is based on the delivered Phase 3.4 ZIP, not a checkout of your GitHub repository. It adds an MP3 mode to VideoEditorScreen, with range handles, 128/192/256/320 kbps, mono/stereo, estimated size, preview, export, progress and cancellation. Actual encoding uses the LAME encoder in an Android FFmpegKit audio AAR; it does not rename AAC. The existing Media3 export methods and package registration are retained. The MP3 tool uses the first audio track, samples at 44.1 kHz, and saves to Music/IVEditor via MediaStore (legacy public music directory on Android 7–9). Original files are not modified. To convert a previously edited video, reopen its exported MP4.

## 1. Check device and dependency
From C:\IVEditor in PowerShell:

```powershell
adb shell getprop ro.product.cpu.abilist
```

The published AAR supports arm64-v8a and x86_64 according to the publisher. A 64-bit app process is required. The MP3 native method rejects 32-bit processes; do not change the project's ABI settings just to test the feature. The published AAR has not been downloaded or inspected in the preparation environment. Verify the artifact on your computer. Keep Media3 1.8.0.

Edit **android/app/build.gradle** (not android/build.gradle), adding only the following line to its existing dependencies block:

```groovy
implementation("dev.ffmpegkit-maintained:ffmpeg-kit-audio:8.1.7")
```

Preserve the React Native, Hermes and Media3 dependencies. This dependency is listed on Maven Central; no JitPack repository or npm package is needed. Then:

```powershell
cd C:\IVEditor\android
.\gradlew.bat :app:dependencyInsight --dependency ffmpeg-kit-audio --configuration debugRuntimeClasspath
```

Check that 8.1.7 resolves and no FAILED dependency appears. If it fails, stop and send the exact output; don't substitute a different AAR or exclude native libraries blindly.

## 2. Extract this ZIP to C:\IVEditor
Four modified source files: IVVideoProcessorModule.kt, NativeIVVideoProcessor.ts, VideoProcessor.ts and VideoEditorScreen.tsx. New source files: Mp3Arguments.kt, Mp3Export.kt, Mp3Panel.tsx and mp3Plan.ts. Test scripts and this documentation are also included. Review git diff if you modified previous files.

## 3. TypeScript validation

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-video-mp3.cjs
node scripts/test-video-audio.cjs
node scripts/test-video-composition.cjs
node scripts/test-video-cut-split.cjs
node scripts/test-video-trim.cjs
node scripts/test-timeline.cjs
```

Expected new logic result: 11/11. Do not modify MainApplication.kt, IVVideoProcessorPackage.kt, package.json, AndroidManifest.xml or the photo editor. No npm installation is required.

## 4. Generate Codegen and compile

```powershell
cd android
.\gradlew.bat :app:generateCodegenArtifactsFromSchema
Select-String -Path ".\app\build\generated\source\codegen\java\com\iveditor\media\NativeIVVideoProcessorSpec.java" -Pattern "mp3ToMusic"
.\gradlew.bat :app:compileDebugKotlin
cd ..
```

If any step fails, stop and send the first error. Do not clear native caches without a specific reason.

## 5. Rebuild
Stop the previous Metro instance before resetting its cache. Terminal 1: `npm start -- --reset-cache`. Terminal 2: `npx react-native run-android`.

## 6. Test on the device
Open the existing 12-second trim fixture (red 0–4s, green 4–8s, blue 8–12s). Choose MP3, select 4–8s, 192 kbps stereo, preview, then Convert & save MP3. Expect an MP3 in Music/IVEditor, approximately 4 seconds, with the 660 Hz tone. MP3 encoder padding may add a small amount of duration. Estimated size 96 KB plus overhead. Play from Latest exports and a local audio player. Try all bitrates, mono, full range, silent purple video (should fail), cancel a long conversion, then retry. Verify all earlier editing modes still work. With an optional desktop ffprobe installation, inspect copied output with `ffprobe -v error -show_streams -show_format "output.mp3"`; expect codec_name=mp3, selected bitrate/channel count and no video stream.

## Validation performed during preparation
- 11 MP3 TypeScript tests and 114 existing TS tests passed (125 total; pure logic).
- 12 JVM Kotlin assertions on the actual encoder argument builder passed.
- The actual builder's arguments were executed using desktop FFmpeg with libmp3lame: four 12-second conversions (128/192/256/320 kbps), 4–8 second extraction, FFT confirming 660 Hz, and rejection of a silent-video input all passed. This is not an Android encoder test.
- Five TS/TSX syntax-transpilation checks passed. Full RN typechecking and Android compilation/runtime tests have not been performed. The preparation environment could not download the Maven AAR.

## Limitations and safeguards
Local content/file URIs only. Stages input in private cache (up to 2 GiB); needs sufficient free storage for temporary source + MP3. Cleanup runs after success, failure and cooperative cancellation; force-stopping the process can leave temp files. Progress may be indeterminate while staging; cancellation requests are cooperative, and an already queued encoder may take time to acknowledge them. Final MediaStore publishing cannot be cancelled. No persistent background service. Unsupported codecs and missing audio are handled as errors. Higher bitrate cannot recover lost source detail. Native 64-bit support and 16 KB alignment are publisher claims pending APK validation. Verify native dependencies, licensing and security before release.

## Dependency and redistribution
The non-GPL audio variant is listed as LGPL-3.0; LAME and other bundled components have their own terms. This overlay includes no third-party AAR or shared object. Before distributing an APK, review the exact artifact's license notices and corresponding source, user relinking/replacement rights and other obligations with your team. Do not replace with a GPL variant without review. This is a development integration, not a release clearance.
- Maven: https://central.sonatype.com/artifact/dev.ffmpegkit-maintained/ffmpeg-kit-audio/8.1.7
- Publisher: https://github.com/ffmpegkit-maintained/ffmpeg
- Corresponding source: https://github.com/ffmpegkit-maintained/ffmpeg/blob/main/docs/CORRESPONDING-SOURCE.md
- Original API docs: https://github.com/arthenica/ffmpeg-kit/wiki/Android
