# IVEditor Phase 3.2 — Video cut and split

## Scope
Android-only update over the confirmed working Phase 3.1. Trim keeps the selected range. Cut removes the selected source range and joins the remaining one or two ranges. Split exports the left and right parts separately using the existing trim renderer. The original remains untouched. This is not yet a persistent multi-clip project editor. Cut preview plays retained clips individually; seamless joined playback is available after export.

## Install
1. Ensure your Phase 3.1 Git checkpoint is clean. Extract this ZIP into `C:\IVEditor`, merging directories, review the diff. Replace only the five existing files in the overlay; the other files are new.
2. Keep MainApplication.kt, IVVideoProcessorPackage.kt, package.json, all Gradle files, manifest and photo engine unchanged. Keep Media3 Transformer at the working version (targeted 1.8.0). No npm dependencies are added.
3. From the project root in PowerShell:
   ```powershell
   npx tsc --noEmit
   node scripts/test-video-cut-split.cjs
   node scripts/test-video-trim.cjs
   node scripts/test-timeline.cjs
   ```
4. Stop Metro. Regenerate Codegen because a method was added to the existing spec:
   ```powershell
   cd android
   .\gradlew.bat :app:generateCodegenArtifactsFromSchema
   Select-String -Path '.\app\build\generated\source\codegen\java\com\iveditor\media\NativeIVVideoProcessorSpec.java' -Pattern 'cutToGallery'
   .\gradlew.bat :app:compileDebugKotlin
   cd ..
   ```
   If generation is unexpectedly stale, rerun the Codegen task with `--rerun-tasks`. Do not hand-edit generated sources. If any step fails, stop and inspect the first error.
5. Start Metro in one terminal (`npm start -- --reset-cache`), then `npx react-native run-android` in another. A native rebuild is mandatory. No clean/cache deletion needed unless a specific problem requires it.

## Test on device
Reuse `test-assets/trim-test-12s.mp4` from Phase 3.1: 0–4 s red/440 Hz, 4–8 s green/660 Hz, 8–12 s blue/880 Hz.
- Trim 4–8: ~4 s green.
- Cut 4–8: ~8 s red then blue, corresponding audio with no green segment. Preview retained clips separately and verify the final joined MP4 from Latest exports or gallery.
- Cut 0–4: ~8 s green then blue. Cut 8–12: ~8 s red then green.
- Cut whole source: export disabled.
- Split at 4: export A and B separately; ~4 s red and ~8 s green/blue. Split at 8: ~8 s red/green and ~4 s blue. Both saved MP4s can be opened from Latest exports.
- Move handles and split marker, use 0.1 s fine adjustment, reset and switch modes; selection state is separate for each mode. Changing a selection does not delete earlier exports.
- Export a longer clip, cancel during processing, then export again. Test silent and portrait MP4s, non-keyframe cuts, playback and audio synchronization. Check gallery at Movies/IVEditor. Check previously working photo editor.

## Verification and limitations
13 new domain tests and 69 existing TypeScript logic tests passed in the assembled prior-overlay tree (82 total), including randomized boundaries. Six TS/TSX files passed syntax transpilation. Full React Native typecheck, Android Codegen, Kotlin compilation and native output/device testing have not been run here. Based on previously supplied overlays, not the latest GitHub checkout.

Uses Media3 1.8.0 EditedMediaItemSequence.Builder(List), Composition.Builder(sequence), and Transformer.start(composition,path), with transcoding for the two-range cut. Single-range trimming uses the existing API. Local URI, one source video, max 24 h, same source format across retained ranges; device codecs determine supported inputs. Frame/audio sample boundary precision may differ slightly from UI milliseconds. Very short ranges may have no decodable frame. Progress may be indeterminate; cancellation is unavailable during final gallery publishing. No seamless pre-export composition playback, persistent drafts, clip thumbnails, automatic two-file batch split or multi-source merge yet. Preview and exported media can differ in frame boundary precision.

After device validation, review `git diff` and commit the changed files.
