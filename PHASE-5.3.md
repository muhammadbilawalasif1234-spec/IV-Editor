# IVEditor Phase 5.3 — Advanced AR accessories and makeup

## Scope and baseline
Requires the working Phase 5.2 live camera. This overlay is based on the previously delivered Phase 5.2 ZIP, not a direct GitHub checkout. No Gradle, manifest, Codegen, React Native, model, permission or package-registration changes. Preserve any local modifications.

Four existing Kotlin files are replaced: `LiveFaceCameraActivity.kt`, `LiveFaceOverlay.kt`, `ArFilterGeometry.kt`, `ArFilterRenderer.kt`. Two new Kotlin files are added: `ArMakeupGeometry.kt`, `ArMakeupRenderer.kt`. The existing AR geometry test is updated for the expanded filter enum; `ArMakeupGeometryTest.kt` is new. All files use paths relative to the IVEditor root.

## Install (Windows PowerShell)
Extract the ZIP into `C:\IVEditor` retaining directory structure. Review `git diff` (including the corrected manifest, which must remain unchanged).

```powershell
cd C:\IVEditor
npx tsc --noEmit
cd android
.\gradlew.bat :app:compileDebugKotlin
cd ..
npx react-native run-android
```
Keep Metro running, or start `npm start` in another terminal. Native rebuild required; no Codegen regeneration or Gradle clean required for this update.

## Use
1. Home > Live AR camera. Swipe the horizontal filter row to find Cat, Round glasses, Star crown and Neon mask. The six Phase 5.2 accessories remain available.
2. Expand **Makeup controls**. Scroll vertically through the lower control area if necessary. The area is height-bounded to reserve space for the camera preview.
3. Set intensity above zero (try 50–70%). Default is 0% to preserve the original look.
4. Select Rose, Peach or Berry; independently toggle Blush and Lip tint. Makeup works with any accessory, including None. To disable makeup, set intensity to 0 or turn off both switches.
5. Tilt, move and change distance from camera; test two faces and both cameras. Existing smoothing, debug overlays, permission and retry controls are retained. Makeup settings are restored on activity recreation; not persistent across a fresh camera session.

## Rendering
New vector accessories use existing eye midpoint, inter-eye distance, head roll and smoothed tracking pose. Makeup converts actual ML Kit cheek and mouth landmarks into eye-relative coordinates using the inverse of the unsmoothed pose, then draws soft color gradients in the smoothed face coordinate system. Missing, duplicate or implausible landmarks are skipped. Lip tint is an approximate soft ellipse derived from mouth corners and bottom, not a full lip segmentation mask. Three palettes and independent feature switches are provided. All overlays render in native Canvas; no new network calls or image assets. Neither camera pixels nor skin texture are retouched. No dense face mesh, 3D occlusion, skin smoothing, or media capture is implemented. Extreme angles, movement and missing landmarks may cause misalignment or disappearance. Verify on device.

## Tests
Locally executed 11 new makeup geometry checks, including 5,000 randomized transform round trips; 12 AR geometry and 11 live-face geometry checks; 192 previous TypeScript logic checks and nine backend checks. Total 235 checks. These are logic tests, not Android rendering or camera integration tests. Android SDK/runtime compilation was not available in this environment. Verify native compilation and camera behavior on your own device. If Kotlin CLI is installed, you can reproduce the 34 geometry checks (PowerShell):

```powershell
$media = 'android/app/src/main/java/com/iveditor/media'
$jar = Join-Path $env:TEMP 'iv-ar-tests.jar'
kotlinc "$media/LiveFaceGeometry.kt" "$media/ArFilterGeometry.kt" "$media/ArMakeupGeometry.kt" scripts/LiveFaceGeometryTest.kt scripts/ArFilterGeometryTest.kt scripts/ArMakeupGeometryTest.kt -include-runtime -d $jar
java -cp $jar com.iveditor.media.LiveFaceGeometryTestKt
java -cp $jar com.iveditor.media.ArFilterGeometryTestKt
java -cp $jar com.iveditor.media.ArMakeupGeometryTestKt
```

## Device verification
- All ten accessories and None; selection, scaling, head tilt, multiple faces.
- Intensity 0/50/100, all three palettes, both independent toggles, makeup + accessory.
- Verify eye, cheek and mouth placement on front/rear cameras, including mirrored view and head tilt. Test disappearing faces, partially visible faces and moving faces. Missing mouth landmarks must not produce a guessed lip tint.
- Expand/collapse makeup controls and scroll; rotate device, minimize and reopen; verify permission retry and camera switch.
- Test offline and check previous photo/video tools.

For camera errors: `adb logcat -d -s IVLiveCamera`. For build errors: send the exact failing Gradle task and first error.

## Commit after testing
```powershell
git status
git diff
git add .
git commit -m "Complete Phase 5.3 advanced AR accessories and makeup overlays"
git push
```

Next: Phase 5.4, filtered photo capture and gallery export. Do not mistake the current preview for a saved photo or video.
