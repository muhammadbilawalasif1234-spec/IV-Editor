# IVEditor Phase 5.4 — AR Photo Capture

Prerequisite: working Phase 5.3 including its makeupStrength receiver hotfix. This overlay was prepared from the previously delivered packages, not a checkout of your current GitHub repository. Review your local diff before replacing files.

## What is included

- Four replacements: LiveFaceCameraActivity.kt (hotfix retained), IVVideoProcessorModule.kt, NativeIVVideoProcessor.ts, HomeScreen.tsx.
- New ArPhotoCapture.kt, arPhotoResult.ts, scripts/test-ar-photo.cjs, and this guide.
- The shutter obtains PreviewView.bitmap only when streaming. It freezes filter and makeup settings at the tap, re-detects facial landmarks directly on the captured pixels, and uses the existing renderers. Debug boxes and UI are excluded. Image processing and gallery IO run on a worker thread. When effects are enabled and no usable face/effect placement is detected, the operation fails with an explanatory message rather than saving an unfiltered image silently. Partial detections can still occur.
- JPEG quality 95, preview-sized dimensions (max 8192 per side / 12 megapixels), MediaStore pending-to-published on API 29+, legacy Pictures/IVEditor and scanner on API 24–28. The dialog offers Continue camera or Open in editor. Back without choosing Open in editor returns an empty string. No new library or model.
- No full-sensor still capture, video recording, camera roll UI, image-editor effect removal, or precise 3D alignment. Face positions may differ slightly from the live smoothed overlay. Front camera preserves the appearance of its mirrored preview. If the activity closes or rotates after pressing the shutter, an already started save may finish in the gallery without showing its completion dialog. Avoid rotating or leaving while saving if you want to open the result immediately.

## Installation (PowerShell)

1. Extract ZIP into C:\IVEditor and review `git diff`. Preserve the corrected manifest, existing Gradle dependencies and project settings. For Android 7–9 only, confirm the manifest already declares `<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />` directly under manifest, outside application. Add it only if missing; do not add a duplicate. Android 10+ needs no additional storage permission for these app-owned gallery images.
2. Run:

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-ar-photo.cjs
cd android
.\gradlew.bat :app:generateCodegenArtifactsFromSchema
.\gradlew.bat :app:compileDebugKotlin
cd ..
npx react-native run-android
```

The existing openLiveCamera method now resolves a JSON string with gallery URI, file name, MIME type, width, and height after the user selects Open in editor, or an empty string when the native camera closes normally. It no longer resolves immediately on camera launch. Keep all four replacements together. Keep Metro running or use `npm start -- --reset-cache` in a separate terminal if required.

## Device checks

- Open Live AR camera; capture a plain photo with None and makeup 0%. Verify the JPEG in Pictures/IVEditor.
- Select sunglasses, capture and inspect saved photo in the gallery, not only the live preview. Repeat for all accessories, then makeup and accessory combined.
- Enable diagnostic boxes/points/eye guide and verify that no debug annotations, buttons or controls appear in the saved image.
- Select Continue camera, capture again, then choose Open in editor; verify actual PhotoEditor import, crop, filter and export. The original saved AR photo should remain untouched.
- Test front and rear lens, two visible faces, movement, no usable face with an effect selected (error; no new file), no face with no effects (plain JPEG), repeat shutter taps, Back, offline capture and old Android permission handling if available.
- Check `adb logcat -d -s IVLiveCamera` on failure. Gallery save might complete if you exit while capture is running. Effects are baked into the photo and are not removable as separate layers.

## Checks executed here

10 new TS result-validation tests, 192 previous TS logic checks, 34 Kotlin geometry checks and 9 Node backend tests passed (245 total). All 3 changed/new TS files passed syntax-transpilation checks. The Kotlin Android-dependent classes have not been compiled against your Android SDK here. Native camera capture, ML Kit inference, Canvas compositing, gallery publication, native activity result delivery and full React Native typechecking still require device validation. The archive is a source update, not an APK.

After device verification:

```powershell
git status
git diff
git add .
git commit -m "Complete Phase 5.4 AR photo capture and gallery integration"
git push
```
