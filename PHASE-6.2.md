# IVEditor Phase 6.2 — Performance optimization

## Scope
- One ONNX super-resolution session per AI video preparation job, closed with `use` on success, cancellation and failure. No global session retention. The checksum and model loading happen once per job instead of once per sampled frame. Single-photo calls still own their own session.
- One optional full-resolution PNG checkpoint per photo editing session at the latest eligible AI operation. The exact ordered JSON operation prefix must match. The remaining operations are replayed as before; original files stay immutable. Undo before the prefix or branching from an earlier edit falls back to original replay. No persistent RAM bitmap cache. Translucent results intentionally bypass checkpoint storage to avoid alpha round-trip differences. A fully opaque output is eligible even if its bitmap has an alpha channel flag.
- A committed checkpoint is at most 64 MiB; a temporary replacement can coexist during encoding. A failed or oversize replacement does not discard the previous checkpoint. Missing/undecodable checkpoints fall back to full rendering. Session close, invalidation and the existing abandoned-session cleanup remove checkpoint files with the session folder.
- Super-resolution uses the scaled result as the chroma base for each disjoint output tile; if a mutable copy is needed, the redundant base is recycled before inference. No change to model input/output, tiling or video settings.
- `IVPerformance` debug logs show session initializations, photo render timing/cache prefix count and AI video frame preparation timing. They contain no photo paths or image contents.

## Installation
Extract the ZIP into `C:\IVEditor` after reviewing `git status` and `git diff`. It replaces `AiSuperResolution.kt`, `AiVideoFrames.kt`, and `IVImageProcessorModule.kt`, and adds `AiPhotoCheckpoint.kt`, its standalone test, and this document. No changes to Gradle, npm, Codegen, AndroidManifest, UI, native module APIs, or models.

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-ai-upscale.cjs
node scripts/test-ai-video.cjs
node scripts/test-background-removal.cjs
node scripts/test-object-removal.cjs
cd android
.\gradlew.bat :app:compileDebugKotlin
cd ..
npx react-native run-android
```

## Device verification
In a second terminal:
```powershell
adb logcat -c
adb logcat -s IVPerformance:D '*:S'
```
1. Use the existing 320x240 opaque AI upscale fixture. Apply AI upscale; the render should log `1 ops, 0 cached`. Apply a filter or rotate; the render should show `2 ops, 1 cached`. Undo/redo and export JPEG/PNG. Compare content, dimensions and gallery output with the previous phase. Reset and branch from a different crop; verify no stale checkpoint is reused. Test a transparent background removal: no checkpoint should be written for translucent output; verify PNG alpha remains correct. Test solid color replacement and object removal on opaque photos.
2. Use the existing 320x180 six-second AI video fixture; select 3 seconds. Expect one `Super-resolution session initialized` log during the job, then `AI video prepared 30 frames in ... ms`. Compare output size (960x540), duration, playback and audio to the prior release. Repeat twice; cancel and retry; verify no partial MP4 published. Frame preparation timing excludes final encoding.
3. Verify all other photo/video modes, camera photo/video capture, and the new UI. Use `adb shell dumpsys meminfo com.iveditor` for a memory snapshot before and after jobs. A snapshot is not a peak measurement. For a fair benchmark run the same media on the same device with the same settings and thermal conditions; record wall-clock export time before and after (at least 3 trials each). No measured speedup is claimed.

## Executed checks
12 standalone Kotlin checkpoint tests (actual temporary files), 14 existing Kotlin tile/luminance tests, 213 previous TypeScript logic checks, 38 contrast and 5 static source checks, and 9 backend tests passed (291 checks total). Android build, model inference, real bitmap equivalence and timing/peak memory benchmarks were not executed here. This is an overlay based on the delivered Phase 6.1 source, not the user's direct GitHub checkout. Full-length video, GPU acceleration, sequential decoder, startup profiling, AR performance and more aggressive caching are not included.

After device verification:
```powershell
git status
git diff
git add .
git commit -m "Complete Phase 6.2 AI session reuse and photo checkpoint caching"
git push
```
