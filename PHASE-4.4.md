# IVEditor Phase 4.4 — AI video super-resolution (experimental)

This overlay is based on the delivered Phase 3.6 video implementation (including the MP3 hotfix) and Phase 4.1 photo super-resolution. Phase 4.3 photo files are untouched. Review the Git diff and preserve any independent changes before replacing files.

## Scope

- Actual ONNX super-resolution of sampled source frames, not a normal resize alone.
- Select a 1–3 second interval; the selected duration is rounded down to a multiple of 100 ms, and the actual interval is shown before export. Ten frames per second, 10–30 neural inferences.
- Frames are fitted to at most 320 pixels per side (even dimensions, at least 16 pixels on each side), then upscaled by 3×, with output up to 960 pixels per side. Higher-resolution input may yield lower-resolution output. Source pixel count is limited to 8,847,360; ordinary SDR local video is the intended input. Frame retrieval is nearest-frame sampling, not sequential decoding, and may repeat frames. No temporal consistency model, interpolation, HDR processing, or denoising.
- Media3 1.8.0 encodes the enhanced PNG sequence into H.264 MP4 and adds the selected original audio segment as AAC when present. Output duration/frame count and audio synchronization require device verification. Original media is never modified.
- Native cancellation is cooperative between frame operations, then uses Transformer cancellation during encoding. Cancellation is unavailable during final publication. Temporary frame files are removed on ordinary completion, failure or cancellation; abrupt process termination may leave files in cache.
- Reuses the existing `AiSuperResolution` helper and its checked model. Its session is initialized for each frame; performance may be slow. No live AI playback preview, background service, or full-length enhancement.

## Install

1. Ensure the Phase 4.3 changes are committed. Extract this ZIP into `C:\IVEditor`; check `git diff`.
2. Keep all dependencies, models, photo files, native package registrations and Gradle configuration unchanged. Confirm `Test-Path .\android\app\src\main\assets\models\super-resolution-10.onnx` returns `True`. If missing, rerun the Phase 4.1 model installer.
3. From project root: `npx tsc --noEmit` then `node scripts/test-ai-video.cjs` (expected 8/8).
4. From `android`: `.\gradlew.bat :app:generateCodegenArtifactsFromSchema` then `Select-String -Path '.\app\build\generated\source\codegen\java\com\iveditor\media\NativeIVVideoProcessorSpec.java' -Pattern 'aiVideoToGallery'`.
5. Run `.\gradlew.bat :app:compileDebugKotlin`. If successful, return to project root. Stop old Metro, start `npm start -- --reset-cache`, and in another terminal run `npx react-native run-android`.
6. No clean or dependency reinstall is needed unless a specific build error requires it.

## Device verification

Copy `test-assets/ai-video-test-6s.mp4` to your phone. It is a 6-second, 320×180, 30-fps H.264 video with AAC tone audio. Open Video Editor → AI enhance, select first 3 seconds and export. Expected output: 960×540, approximately 3 seconds, nominal 10 fps, preserved audio, saved to Movies/IVEditor. Check frames and duration by opening the exported file. Also select a 1–2 second interval at a nonzero timestamp; test a silent video, portrait video, and cancel then retry. If a 960×540 result is unsupported by the device codec, report the exact error. Check that MP3, trim, merge, blur and photo AI tools still work. For timing and stream verification on a PC, copy the output and run `ffprobe -v error -show_streams -show_format output.mp4` if FFmpeg is installed.

Compare enhanced output with a conventional resize of the same frames; visual quality varies with source. Do not treat a larger resolution as proof of better quality.

## Tests run in the preparation environment

8 new TypeScript plan tests (including 5,000 randomized range calculations) plus 163 existing TypeScript logic tests passed. All 5 changed/new TS and TSX files passed syntax transpilation. The fixture's media properties were verified with ffprobe. Full React Native typechecking, Android compilation, device inference, Media3 image-sequence encoding, and output quality/audio sync are NOT verified in this environment.

## Changed files

- `android/app/src/main/java/com/iveditor/media/IVVideoProcessorModule.kt` (existing job lifecycle extended)
- `src/core/native/specs/NativeIVVideoProcessor.ts` (new bridge method)
- `src/features/video-editor/VideoEditorScreen.tsx`
- `src/features/video-editor/services/VideoProcessor.ts`

New: `AiVideoFrames.kt`, `components/AiVideoPanel.tsx`, `domain/aiVideoPlan.ts`, `scripts/test-ai-video.cjs`, test fixture, this document.

If Android fails, share the first actual Kotlin/Gradle error. If export fails, share the visible error and output of `adb logcat -d -t 2500 | Select-String 'ReactNativeJS|AndroidRuntime|MediaCodec|Transformer|onnxruntime|IVAi|ExportException'`. Keep the committed baseline intact.
