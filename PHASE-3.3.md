# IVEditor Phase 3.3 — Video merge and segment replacement

Android source overlay for the verified Phase 3.2 project. Back up or commit local work, then extract into C:\IVEditor. Four existing files are replaced: IVVideoProcessorModule.kt, NativeIVVideoProcessor.ts, VideoProcessor.ts and VideoEditorScreen.tsx. Two source files, one test script and two test videos are new. No changes to package registration, Gradle, dependencies, photo code, or existing trim/split controls. Assumes Media3 1.8.0 as installed in Phase 3.1. If you changed Media3, verify version compatibility first.

## Install (PowerShell)

From C:\IVEditor:

```powershell
npx tsc --noEmit
node scripts/test-video-composition.cjs
node scripts/test-video-cut-split.cjs
node scripts/test-video-trim.cjs
cd android
.\gradlew.bat :app:generateCodegenArtifactsFromSchema
Select-String -Path '.\app\build\generated\source\codegen\java\com\iveditor\media\NativeIVVideoProcessorSpec.java' -Pattern 'inspectVideo|composeToGallery'
.\gradlew.bat :app:compileDebugKotlin
cd ..
```

Expect 16 new logic tests to pass and both methods to appear in generated Java. If an older test script reports TS5112, TypeScript 6 requires `--ignoreConfig` when invoking tsc with explicit input files (the new script detects TS6 automatically). Stop and inspect errors before proceeding. Run `npm start -- --reset-cache` in terminal 1 and `npx react-native run-android` in terminal 2. No Gradle clean is necessary unless errors require it.

## Device tests

1. Open the original Phase 3.1 12s test MP4 (red 0–4, green 4–8, blue 8–12). Copy both new test videos from test-assets to your phone.
2. Choose Merge, add replacement-yellow-6s.mp4. The planned duration is 18s. Export, check original colors then yellow. Reorder and export again (yellow then original). Select yellow and trim to 2–5s, expect 15s. Remove clip, add another clip. Confirm minimum two clips to merge.
3. Choose Replace, select 4–8s from original, choose yellow full clip, export. Expect red 4s, yellow 6s, blue 4s, ~14s total. Trim yellow to 1–5s: ~12s total. Replace start/end and entire original too. Compare colors and audio. Output may vary by frame/sample boundaries.
4. Test portrait and square canvases. The target displayed dimensions are 1280x720, 720x1280, or 720x720. Frames fit with black bars when aspect ratios differ. Encoder fallback may adjust resolution.
5. Merge silent-purple-3s.mp4 with a sounded clip in both orders. Check silence on purple, audio on the other clip, and synchronization. Test cancellation and retry. Verify trim/cut/split and photo regression on device.
6. Export is a real MP4 saved in Movies/IVEditor; play the saved result to check joined playback. Original files are unchanged.

## Scope / limits

- Up to 12 clips, 24 hours maximum source and planned total duration. Session-only state; no persistent draft or thumbnails. Move clips using buttons, not drag-and-drop. Preview clips individually (not a continuous live composition preview). Reordering and changes affect output when exported, not the original media.
- H.264/AAC output, target fixed canvas, mono/stereo audio normalized to stereo 48kHz. The composition sequence requests a generated audio track for silent portions. Mixed formats and silent clips need device verification; surround sound, HDR, unusual codecs and unsupported media may fail. No guarantee of exact frame/sample boundaries. Export progress/cancel same as Phase 3.2; final gallery publishing cannot be cancelled.
- Original trim/cut paths retain existing behavior and do not receive composition canvas or normalization effects.
- New native API `inspectVideo` reads local metadata off main thread; `composeToGallery` accepts ordered local URI/start/end JSON and a canvas name. Regenerate Codegen. No new native package.
- Tested independently: 16 composition logic cases (5,000 randomized iterations within one case), 82 previous TypeScript cases, five TypeScript source files syntax-transpiled. Full RN typecheck, native compilation and actual Transformer exports were not run in this environment. Prepared from the previously delivered overlays, not a checkout of the user's GitHub repository.
