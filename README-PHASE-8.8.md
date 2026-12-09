# IVEditor Phase 8.8 — Premium AR Lens Studio

Base: delivered Phase 8.7 native camera source (confirmed by the user to work on device). This overlay does not retrieve or change the live GitHub repository. Preserve newer local edits by merging the two Kotlin files if needed.

## What's changed
- Circular 58 dp lens buttons for all ten filters plus None, with emerald radial lighting, a mint selected/focus ring and an explicit disabled appearance.
- Each thumbnail is a lightweight stylized avatar drawn with the existing `ArFilterRenderer` and a fixed demo pose; no stock photos, live frame processing, additional model or bitmap assets. The thumbnail is illustrative and uses the actual accessory shape, not a photorealistic preview.
- Horizontal lens carousel scrolls the selected or restored filter into view; selected label, button descriptions and API 26+ tooltips expose lens names.
- Virtual makeup: numeric intensity readout, themed native 0–100 slider, existing Blush and Lip tint toggles, Rose/Peach/Berry swatches derived from the actual renderer colors. The collapsible details panel retains the 22% height cap.
- No changes to the camera lifecycle, face model, actual accessory renderer, makeup engine, capture, recording, native dependencies, Gradle, signing, ProGuard or prior photo/video screens.

## Install
1. Back up local changes; extract the archive into `C:\IVEditor`, not a nested folder. Copy both Kotlin files and the regression test. No npm install needed.
2. In PowerShell:

```powershell
cd C:\IVEditor
node scripts/test-ar-lens-ui.cjs
node scripts/test-ar-camera-ui.cjs
node scripts/test-smart-initialization.cjs
cd android
.\gradlew.bat :app:compileDebugKotlin -PreactNativeArchitectures=arm64-v8a
cd ..
npx react-native run-android
```

Native rebuild required. Metro reload alone does not replace Kotlin code.

## Verify on device
- Open AR Studio, swipe through all 11 choices, select each one and confirm the correct overlay, selected ring and name. Check None and camera switch.
- Reopen or recreate the camera activity and check restored selected lens where instance state is retained.
- Open Makeup; test 0%, 50%, 100%, all three swatches, Blush/Lip tint independently, and close the panel. Check narrow devices, larger text and screen readers.
- Check tracking panel, capture and saved media alignment, short video recording with/without audio, stop/cancel, model preparation and permission recovery.
- Rebuild signed release later using existing IV_UPLOAD signing environment variables. Run `scripts/verify-apk-compression.py` and `scripts/audit-release.py` against the actual ARM64 release APK. Target <= 35,000,000 bytes; not verified for this update.

## Verification performed in this environment
- 30/30 JavaScript regression scripts passed, including 10 new AR lens source-wiring checks and 12 existing AR camera source-wiring checks.
- 15/15 Python release audit unit tests passed.
- Both changed Kotlin files passed Kotlin PSI syntax parsing.
- No Android SDK or connected Android device available: full Kotlin/Android compilation, actual drawable rendering, accessibility behavior, camera tracking/capture and release APK size not tested. Source tests do not replace device testing.

## Rollback
Restore Phase 8.7 `LiveFaceCameraActivity.kt` (or your own preceding Git revision), delete `ArLensThumbnailDrawable.kt` and `scripts/test-ar-lens-ui.cjs`, and rebuild Android. No migrations or model deletion are required.
