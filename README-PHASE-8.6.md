# IVEditor Phase 8.6 — Premium Video Tools

Requires the Phase 8.5 Video Studio and earlier patches. This is an incremental overlay based on the delivered source packages, not a checkout of your current GitHub branch. Back up/commit local work and merge if you have changed an included file.

## Scope
- Audio mixer: compact horizontal mode selector, themed volume controls, imported-audio section and selection timeline, visible export action.
- MP3: live duration, bitrate, channels and estimated size; compact timeline and bitrate row.
- Manual blur: compact time range, region and strength panel; themed region-selection modal with preserved geometry.
- AI face and object blur: themed sliders, category/margin selectors, accessible privacy toggles, existing warnings and invalid-range gating.
- AI video enhancement: compact range and actual export-frame summary, original 1–3 second and 10 fps constraints retained.
- All controls remain within the Phase 8.5 scrolling tools area; the video preview is separate. Export actions are near the top of each tool panel, not fixed outside that panel. The existing model preparation and export state logic is unchanged.

## Install (PowerShell)
Extract the ZIP into C:\IVEditor, maintaining paths. Stop Metro and run:

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-video-tool-panels.cjs
node scripts/test-video-studio-ui.cjs
node scripts/test-smart-initialization.cjs
npx react-native start --reset-cache
```

In a second terminal:
```powershell
cd C:\IVEditor
npx react-native run-android
```

## Device checks
1. Dark/light, small screens, horizontal selectors, scroll within tools, collapse controls and video preview remain usable.
2. Mute, original volume, replace audio, mix music, select audio range, source preview, loop, reset and export. Verify the exported mix; preview is not a live mix.
3. MP3: choose range, bitrate, mono/stereo, export and listen to the saved file.
4. Manual blur: choose region, drag/resize, apply, full frame, strength, export; actual blur appears only in the output.
5. AI blur: test valid/invalid ranges, categories, confidence, margins, cover and fallback flags; inspect all exported frames. Experimental detection can miss targets, and audio is not anonymized.
6. AI enhancement: choose 1–3 seconds, preview original and inspect exported result; output dimensions and motion can differ from original.
7. First-use model preparation, cancel/retry, export, saved-file playback and release size (35,000,000 bytes maximum).

## Verification and limits
11/11 new mock-platform interaction checks; 28/28 JavaScript regression scripts; 15/15 release audit unit tests; all src TS/TSX files transpiled without syntax diagnostics. Tests exercise actual UI module logic and simulated media service calls, not Android layout or real media inference. Full project TypeScript checking, real device testing, release compilation and APK size are pending. No dependencies, images, native code, signing, ProGuard or AI models changed.

## Included files
- `src/features/video-editor/components/VideoBlurPanel.tsx`
- `src/features/video-editor/components/TrimTimeline.tsx`
- `src/features/video-editor/components/FaceBlurPanel.tsx`
- `src/features/video-editor/components/ObjectBlurPanel.tsx`
- `src/features/video-editor/components/Mp3Panel.tsx`
- `src/features/video-editor/components/BlurRegionModal.tsx`
- `src/features/video-editor/components/videoToolStyles.ts`
- `src/features/video-editor/components/AiVideoPanel.tsx`
- `src/features/video-editor/components/VideoAudioPanel.tsx`
- `scripts/test-video-tool-panels.cjs`
