# Phase 3.6 — Timed selective video blur (Android)

## Baseline and scope
This overlay is based on the Phase 3.5 package and the subsequently delivered IVVideoProcessorModule.kt diagnostic hotfix. It preserves the MP3 loading diagnostics, and does not change the working FFmpeg dependency or Media3 version. It has not been built from your current GitHub checkout. Review the diff, especially if your final MP3 fix also changed Kotlin code beyond the hotfix. Commit your working state first.

The new Blur mode supports a fixed rectangular region or the whole frame, a selected time range and blur strength 1–100. The rectangle is selected on a decoded midpoint frame, using the same drag geometry as visual photo crop. Original video/audio are retained as content in a new MP4; output may be re-encoded. The two separable Gaussian GPU passes run only in the specified region and time interval. This is not object tracking or a guaranteed privacy/redaction method. Live processed preview is not included; verify actual blur after export. To blur an already edited video, reopen its exported MP4.

## Install
Extract the overlay to C:\IVEditor. Four files are replaced: IVVideoProcessorModule.kt, NativeIVVideoProcessor.ts, VideoEditorScreen.tsx, VideoProcessor.ts. New files: TimedRegionBlur.kt, BlurRegionModal.tsx, VideoBlurPanel.tsx, blurPlan.ts, test-video-blur.cjs, test-assets/blur-test-12s.mp4, this guide. Keep MainApplication.kt, the native package classes, Gradle files, package.json, MP3 helpers, all photo files and the resolved FFmpeg dependency unchanged. Existing cropGeometry and AdjustmentSlider are reused without modifications.

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-video-blur.cjs
node scripts/test-video-mp3.cjs
node scripts/test-video-audio.cjs
cd android
.\gradlew.bat :app:generateCodegenArtifactsFromSchema
Select-String -Path ".\app\build\generated\source\codegen\java\com\iveditor\media\NativeIVVideoProcessorSpec.java" -Pattern "blurFrame|blurToGallery"
.\gradlew.bat :app:compileDebugKotlin
cd ..
```

Stop the existing Metro server. Run `npm start -- --reset-cache` in terminal 1; `npx react-native run-android` in terminal 2. No new Gradle or npm dependency is required. Do not clean caches unless there is a specific build error.

## Verification
Copy test-assets/blur-test-12s.mp4 to your phone. Open Blur. Select 4–8 seconds, then Select region. Drag the top-left or another asymmetric area, apply, choose strength 100 and export. Expected: approximately 12 seconds, original sound throughout, blur only in chosen region between 4 and 8 seconds. The test video uses a grid and moving pattern so blur is visible; solid colors cannot verify blur. Check 3s, 6s, 9s, inside and outside the rectangle. Test entire frame, full duration, low vs high strength, rotated portrait video, silent video, cancellation and retry. Export MP3 again to ensure the hotfix remains working. Note that player time boundaries are subject to frame precision. Verify orientation and timing using the actual output rather than relying on the preview box. Export is saved to Movies/IVEditor. Re-encoding may change pixel values outside the region slightly.

## Testing and limitations
135 independent TypeScript logic checks passed across new and previous suites, including 10 blur-plan checks (5,000 randomized settings) and 6 syntax-transpilation checks of updated TypeScript sources. This is not full RN typechecking or Android/GPU execution. Android compilation, shader execution, portrait rotation, actual blur time/position and codec compatibility require device testing. Fixed-region blur does not follow a face or moving object, and blur alone cannot guarantee privacy. The frame picker uses a scaled JPEG from Android MediaMetadataRetriever; it is an original frame rather than a live blurred preview. HDR, unusual aspect ratios/codecs and very large video frames may have compatibility restrictions. Max supported source duration remains 24 hours. The source remains unchanged.
