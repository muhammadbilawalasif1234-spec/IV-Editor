# IVEditor Phase 3.4 — Video audio processing

## Prerequisite
Your working Phase 3.3 project, including Media3 Transformer 1.8.0 and the existing video processor registration. This overlay is based on the previously supplied Phase 3.3 ZIP, not a checkout of the user's GitHub repository. Review diffs if you changed the same files independently.

## Install (PowerShell)
1. Extract this ZIP into `C:\IVEditor` (files are relative to the project root). Replace the four changed source files; two source files are new. No package.json, Gradle, AndroidManifest or MainApplication changes. Keep `AdjustmentSlider.tsx` from Phase 2.2 and `TrimTimeline.tsx` from Phase 3.2.
2. `cd C:\IVEditor`
3. `npx tsc --noEmit`
4. `node scripts/test-video-audio.cjs` (16 tests expected)
5. `node scripts/test-video-composition.cjs`, `node scripts/test-video-cut-split.cjs`, `node scripts/test-video-trim.cjs`, `node scripts/test-timeline.cjs`
6. `cd android`
7. `.\gradlew.bat :app:generateCodegenArtifactsFromSchema`
8. `Select-String -Path '.\app\build\generated\source\codegen\java\com\iveditor\media\NativeIVVideoProcessorSpec.java' -Pattern 'pickAudio|audioToGallery'`
9. `.\gradlew.bat :app:compileDebugKotlin`
10. `cd ..`; start Metro with `npm start -- --reset-cache` in one terminal, and `npx react-native run-android` in another.

## Use
Open a local video, select Audio. Choose Remove sound, Original volume, Replace audio, or Background music. For replacement/mixing, choose a local audio document (Android system file picker); drag handles to trim it, listen to the selected segment, adjust volume and optionally loop. Export to Movies/IVEditor and play the saved MP4. This is real native media processing, not a simulated result. Original files remain unchanged. The audio tool operates on the full original video; reopen a prior exported trim/cut/merge to apply audio afterward. Preview is individual source playback, not a synchronized or gain-accurate preview of the final mix. Combined requested gain over 100% is scaled proportionally to reserve headroom (100/100 becomes 50/50). This is not a limiter. Gain 0 on original removes its audio track; music gain 0 omits added track.

## Test media
`test-assets/audio-test-4s.wav`: generated 4 seconds, mono PCM16, 44.1 kHz; 330 Hz from 0–2 s, 990 Hz from 2–4 s. Copy to the device Downloads folder. Use with the 12-second Phase 3.1 red/green/blue video (440/660/880 Hz original). Suggested tests:
- Remove sound: ~12 seconds, video intact, no audio stream.
- Original volume 50%: same video, reduced original amplitude.
- Replace, music 100%, loop on: ~12 seconds; hear 330/990 Hz pattern repeated, no original tones.
- Replace, loop off: first ~4 seconds have new audio, remainder silent; verify video remains ~12 seconds.
- Replace, select 2–4s, loop on: 990 Hz repeated, no 330 Hz or original tone.
- Mix original 60%, music 40%, loop on: both tones audible. Test 100/100 -> effective 50/50.
- Replace/mix on a silent source (Phase 3.3 purple test), test long audio (clipped to video duration), cancel picker, cancel export, retry, export with video and music at 0%, test original trim/cut/merge/replace and photo editor again.
- Optional PC verification after copying exported file: `ffprobe -v error -show_entries stream=codec_type,codec_name,channels,sample_rate:format=duration -of json output.mp4` (FFmpeg must be installed separately on PC, not needed by the app). Mute should have only video. Other outputs with nonzero audio target AAC. Durations may differ slightly due to codec frame/sample boundaries.

## Validation and limitations
All 16 new independent TypeScript tests and 98 previous TypeScript regression tests passed in the assembled source overlay; 5 changed/new TypeScript files syntax-transpiled successfully. Native Android compile, full RN typecheck, audio picker, Media3 device codec behavior, mix/loop/one-pass export and actual playback have NOT been run here. Supports Android 7+ as in the existing project, local audio that Android/Media3 can decode (start with MP3, WAV or AAC/M4A), mono/stereo, up to 24 hours as in earlier code. Audio starts at time zero; no fade, crossfade, voiceover recording, waveform or persistent drafts yet. No background service. Do not rely on a cloud file being available offline. Temporary picker access is for the current editing session. MP3 extraction/encoding is the next separate phase; MP4 export uses H.264/AAC as before.
