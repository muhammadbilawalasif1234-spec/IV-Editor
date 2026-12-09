# Phase 8.7 — Full-screen AR Camera

## Scope
This overlay uses the Phase 7.2 native LiveFaceCameraActivity from our delivered source, byte-for-byte identical to the activity in the reconstructed Phase 8.6 baseline. It changes the native activity UI only, plus adds a source-wiring regression test. It is not a live GitHub checkout. Preserve any later local edits before replacing the activity.

- PreviewView and LiveFaceOverlay fill the same safe-area frame; top and bottom control chrome are separate sibling layers. FILL_CENTER framing uses the larger preview. Photo capture still takes preview.bitmap, not a screen screenshot. Photo composition/resolution may therefore change with the new viewport; AR video continues to use the existing recorded-clip postprocessing pipeline (not live effect encoding).
- Translucent gradient chrome, rounded emerald controls, mint Photo/Video selection, centered 66 dp photo and red video capture controls, and clear stop/cancel states. Primary buttons have at least 48 dp minimum height.
- Horizontal filter chips retain all ten existing accessories and None; thumbnail artwork/category refinements are deferred to Phase 8.8. Tracking and Makeup panels open on demand, one at a time, with bounded scrolling (22% height cap subject to available space and a 48 dp floor). Audio is under Tracking. Existing makeup choices, face guides, and smoothing remain available.
- Capture controls are gated by readiness as before; effect settings are locked during pending capture permission, photo saving and video recording/processing. Retry remains in top chrome. Safe-area handling is preserved.
- No changes to CameraX/ML Kit engine dependencies, permission declarations, renderers, ProGuard rules, signing, Gradle compression, photo/video screens, or model managers. No assets or dependencies added. Camera UI intentionally uses dark camera chrome, independent of the app's light/dark setting.

## Install (Windows PowerShell)
Commit or back up your existing working branch first, then extract the ZIP into C:\IVEditor, preserving its directory structure. Merge if you have local edits to LiveFaceCameraActivity.kt.

```powershell
cd C:\IVEditor
node scripts/test-ar-camera-ui.cjs
node scripts/test-smart-initialization.cjs
node scripts/test-ar-photo.cjs
node scripts/test-ar-video.cjs
cd android
.\gradlew.bat :app:compileDebugKotlin -PreactNativeArchitectures=arm64-v8a
cd ..
npx react-native run-android
```

A native rebuild is essential; Metro reload alone cannot apply Kotlin changes. Use the same architecture as the connected phone. No new npm installs, Gradle clean or cache reset required by this patch. If compilation fails, send the full first Kotlin compiler error. If runtime fails, capture `adb logcat -b crash -d -v threadtime` and the IVLiveCamera/CameraX log lines; redact private data before sharing.

## Verification performed in the working container
- 12/12 new AR camera source-wiring checks (not Android UI instrumentation).
- All 29 JavaScript regression scripts passed, including the new script.
- 15/15 release audit unit tests passed.
- Kotlin PSI parser reported no syntax errors for the modified activity.
- 43/43 standalone Kotlin geometry/video-plan assertions: 11 live face, 12 filter, 11 makeup, 9 AR video plan.
- Android SDK, Gradle compilation against real Android/CameraX APIs, connected phone, live tracking and native capture testing unavailable here. No APK was built; actual APK size and runtime correctness remain to be tested. Full-screen presentation is designed for portrait; landscape, small-screen and enlarged-font layouts must be checked on-device.

## Device acceptance
1. Launch AR camera and grant camera permission; preview fills safe area immediately once available; retry remains accessible if model preparation fails. Revoke permission and test again.
2. Select each existing filter and None; flip between front/rear; check overlay alignment and filter selection state.
3. Open/close Tracking and Makeup; verify boxes, landmarks, eye guide, smoothing, blush, lip tint, tones and intensity; scroll to audio setting and verify it can be toggled.
4. Take photo with and without effects; confirm saved image excludes the UI; compare framing and alignment; open in editor.
5. Switch Photo/Video, record 1–5 seconds, stop, cancel, test mic denial and silent recording, check saved MP4 and open in editor. Test no duplicate capture when permission dialogs return.
6. Check status bar/navigation bar insets, portrait/landscape, narrow screen, system font size, back and resume. Verify all controls are reachable.
7. Before release, reconfigure the four IV_UPLOAD environment variables in the current terminal and assembleRelease for ARM64. Run scripts/verify-apk-compression.py and scripts/audit-release.py on the signed APK, verify signing and test release on the phone. The 35 MB limit is not confirmed by this source overlay.

## Rollback
Restore the previous LiveFaceCameraActivity.kt from Git (and remove the newly added test if desired); rebuild the native app. No migration or dependency changes needed.
