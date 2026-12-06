# IVEditor Phase 5.2 — Live AR accessories

## Baseline and scope
Requires the device-tested Phase 5.1 CameraX/ML Kit camera. No changes to Gradle, manifest, native registration, Codegen, React Native or AI models. This overlay replaces only `LiveFaceCameraActivity.kt` and `LiveFaceOverlay.kt`, adds `ArFilterGeometry.kt`, `ArFilterRenderer.kt`, and the JVM test. Original vector art is rendered by Android Canvas over the live preview; no external PNG assets required. No capture/recording is included in this phase.

## Installation (Windows PowerShell)
Extract the ZIP into `C:\IVEditor`, retaining folders. Inspect `git diff` and preserve any independent Phase 5.1 edits. Do not overwrite your corrected AndroidManifest.xml.

```powershell
cd C:\IVEditor
npx tsc --noEmit
cd android
.\gradlew.bat :app:compileDebugKotlin
cd ..
npx react-native run-android
```
Keep Metro running if already open; otherwise start `npm start` in another terminal. Native rebuild required, no Codegen regeneration or clean necessary.

## Use
Home > Live AR camera. Swipe the filter row horizontally to select None, Sunglasses, Heart glasses, Dog, Crown, Mask, Cheek hearts. Debug boxes/landmarks/eye guide are off by default, still independently selectable. Smooth tracking is enabled by default; turn it off to compare responsiveness. The selected filter and debug flags survive activity recreation. Flip switches lenses using the existing lifecycle path.

## Geometry and rendering
Both detected eyes are needed, on screen, at least 8 preview pixels apart; extreme in-plane tilt beyond 75 degrees is skipped. Screen-space eye ordering makes mirrored preview rotation consistent. Translation is the eye midpoint, scale the inter-eye distance, rotation the eye line angle. Accessories are original vector shapes in normalized eye coordinates, including approximate crown, dog nose and cheek placement. A time-aware exponential smoothing filter per unique tracking ID reduces jitter. Missing/duplicate IDs render unsmoothed; absent or invalid faces are removed immediately on new detector results, and stale results are cleared by the existing one-second watchdog. Smoothing resets on large position/scale/angle jumps, gaps over 300ms, lens switch or preview size change. All drawing happens in the native view. It is not a dense face mesh, depth/occlusion pipeline or skin retouching engine.

## Verification
Run the following optional JVM test if standalone Kotlin CLI is installed (no Gradle required):

```powershell
$k = 'android/app/src/main/java/com/iveditor/media'
kotlinc "$k/LiveFaceGeometry.kt" "$k/ArFilterGeometry.kt" scripts/ArFilterGeometryTest.kt -include-runtime -d "$env:TEMP/iv-ar-test.jar"
java -jar "$env:TEMP/iv-ar-test.jar"
```
Expected 12/12 tests. Previous face geometry 11/11, TypeScript 192/192 and backend 9/9 also passed in the preparation environment (224 total checks). These do not verify Android rendering or actual inference. Android SDK/build and camera device not available here. The update is based on the delivered Phase 5.1 package, not the user's GitHub checkout.

## Device tests
- Select each of six filters; None must remove effect.
- Move closer/farther, tilt and move laterally; check alignment and scaling.
- Compare smoothing on/off; rapid movements may still cause visible lag.
- Test two faces, one leaving and returning, no face, partial face, head turned sideways. Missing landmarks should hide corresponding accessory, not leave stale overlays after fresh detections.
- Test front mirror and rear lens, rotation, activity background/foreground, permission denial/recovery and offline use.
- Check small-screen control layout and scroll all filters. Portrait is the intended layout; landscape needs additional polish.
- Verify debug toggle behavior and previous photo/video tools. No media should be saved by preview.
- On camera failure: `adb logcat -d -s IVLiveCamera`.

## Commit after verification
```powershell
git status
git diff
git add android/app/src/main/java/com/iveditor/media/LiveFaceCameraActivity.kt android/app/src/main/java/com/iveditor/media/LiveFaceOverlay.kt android/app/src/main/java/com/iveditor/media/ArFilterGeometry.kt android/app/src/main/java/com/iveditor/media/ArFilterRenderer.kt scripts/ArFilterGeometryTest.kt PHASE-5.2.md
git commit -m "Complete Phase 5.2 live AR filters and tracking smoothing"
git push
```
