# IVEditor Phase 8.8 — Circular Lens Refinement

This overlay replaces the earlier Phase 8.8 lens UI. Based on the delivered Phase 8.8 files, not a live checkout. No changes to capture engines, model preparation, permissions, Gradle, ProGuard, assets or React Native screens.

- ArPreviewTile.kt (new): native labelled clickable layout using a square ImageView, explicit oval outline clipping, no Android Button background or image tint, state-dependent label styling. 58 dp lens artwork and 32 dp makeup swatches. Keeps accessibility role and descriptions.
- ArLensThumbnailDrawable.kt: explicit circular canvas clipping, recognizable None icon, existing AR effect renderer for other lens artwork.
- LiveFaceCameraActivity.kt: all 11 choices now use circular labelled tiles, makeup swatches are separate labelled circles, centered compact Photo/Video selector, capture row above the lens strip, makeup/tracking panel below. New IVEditor / AR STUDIO header. Native preview and overlay still fill the same frame. No new camera capabilities.
- test-ar-lens-ui.cjs: expanded source checks for image dimensions, clipping, selection state, labelled controls and dock ordering.

## Apply on Windows (PowerShell)
1. Back up local changes. Extract this archive into C:\IVEditor (not an extra nested directory). Confirm all three Kotlin files are in android/app/src/main/java/com/iveditor/media.
2. From the project root:
   ```powershell
   node scripts/test-ar-lens-ui.cjs
   node scripts/test-ar-camera-ui.cjs
   ```
3. Rebuild and install debug native code. Metro reload is NOT sufficient:
   ```powershell
   cd C:\IVEditor\android
   .\gradlew.bat :app:compileDebugKotlin -PreactNativeArchitectures=arm64-v8a
   cd C:\IVEditor
   npx react-native run-android
   ```
   If testing a signed release APK, use the existing release signing environment variables and rebuild/install that release instead. Do not uninstall and lose local AI models/data simply to change a UI.
4. Check the newly branded IVEditor / AR STUDIO header, circular lens thumbnails, labels, selected mint ring, swipe, makeup palette, front/back camera, capture, video/audio, permission and retry. If header still reads only AR Studio, verify the new activity is installed and built from the correct project. If visuals differ, share a device screenshot; if compilation fails, share the Kotlin compiler output.

## Verification and limits
All 30 JavaScript regression scripts passed (29 unchanged scripts in the first run; updated lens script passed after updating its old source expectations). 13/13 updated lens source checks, 12/12 camera source checks, 15/15 release audit unit tests. These are source/logic checks, not Android visual tests. No Android SDK or physical device available here. Full Android compilation, real device rendering, capture and signed APK size remain unverified. The original mockup is an aspirational concept: there are no new flash/gallery/beauty features and the filters remain the existing 2D vector effects, not photographic lenses. The previous device screenshot was not supplied, so exact cause of noncircular rendering remains unconfirmed.
