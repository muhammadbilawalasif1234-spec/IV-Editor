# IVEditor — Phase 2A: Android photo processing

This overlay is based on the uploaded working IVEditor project: React Native 0.88.1, Kotlin 2.2.0, namespace com.iveditor, min SDK 24, compile SDK 37, target SDK 36, Hermes and New Architecture. No new npm package or Gradle dependency is required. No changes to video playback, media selection, theme, navigation, Gradle configuration or MainActivity.

## Install

1. Commit/back up your working project. Stop Metro before applying the overlay.
2. Extract the ZIP contents directly into `C:\IVEditor` (not a nested folder). Replace `package.json`, `android/app/src/main/AndroidManifest.xml` and `src/features/photo-editor/PhotoEditorScreen.tsx` if they are still the supplied versions. If changed since upload, merge instead. The package changes only add `codegenConfig`; the manifest changes only add a maxSdkVersion=28 legacy storage write permission. No new dependency versions are specified.
3. Locate `android/app/src/main/java/com/iveditor/MainApplication.kt`. In the existing `PackageList(this).packages.apply { ... }` block add the following line exactly once:

   ```kotlin
   add(com.iveditor.media.IVImageProcessorPackage())
   ```

   Keep all existing host and package code. If your template constructs the package list differently, add the instance to the actual list passed to the React host; do not replace the application class. The original MainApplication.kt was not supplied.
4. At the root in PowerShell:

   ```powershell
   npx tsc --noEmit
   node scripts/test-photo-operations.cjs
   cd android
   .\gradlew.bat :app:generateCodegenArtifactsFromSchema
   cd ..
   ```

   Codegen generates `NativeIVImageProcessorSpec` in `com.iveditor.media`. Do not manually create the generated class. If Codegen fails, share its first error and MainApplication.kt. No new dependencies or Gradle clean should be necessary; a native rebuild is required.
5. Terminal 1: `npm start -- --reset-cache`. Terminal 2: `npx react-native run-android`.
6. Import a JPEG or PNG and verify the editor controls, original comparison and gallery output. If using Android 7–9, accept the storage permission when exporting; Android 10+ uses MediaStore without broad storage permissions.

## Device acceptance tests

Copy `test-assets/photo-check-800x600.png` to your phone, for example via USB or `adb push test-assets/photo-check-800x600.png /sdcard/Download/` (it may take a gallery refresh). The image has four differently colored quadrants, asymmetric text/arrow and a transparent center. Reimport/reset as needed to isolate each test.

| Test | Expected result |
|---|---|
| Import fixture | 800 × 600, all quadrants and arrow visible |
| Rotate right | 600 × 800; red top-left moves to top-right |
| Horizontal flip from original | green moves to top-left; arrow mirrors |
| Vertical flip from original | blue moves to top-left |
| Crop from original x=0 y=0 width=400 height=300 | 400 × 300; only top-left quadrant (includes partial transparent hole) |
| Resize from original to 400 × 300 | 400 × 300; entire image retained |
| Undo / redo / reset | Correct preview and dimensions; original is unchanged |
| Invalid crop | Error; previous preview remains unchanged |
| PNG export | Opens in Gallery, dimensions match, transparency retained |
| JPEG quality 30 / 90 | Both outputs playable images; quality/file sizes may differ, transparency filled white |
| Back / reopen | New editing session; prior exported files persist |
| Airplane mode | Local import, processing and export work without network |
| JPEG from portrait camera | No accidental orientation rotation; compare with Gallery |

PNG encoding is lossless, but resizing/interpolation and color-space normalization may change pixel values. JPEG is lossy. Original files are not overwritten; exported files have unique names. Metadata (including GPS, EXIF and ICC profiles) is not copied; newer Android devices normalize to sRGB. API 24–27 handles JPEG EXIF orientation but does not promise full PNG metadata handling. Static JPEG/PNG only; HDR, animated images, RAW and HEIC not supported by this phase. The importer may convert some source formats before the editor receives them. Current limits: 64 MiB compressed input, 12 megapixels, 8192 pixels per side, 40 operations. Large images may still fail on low-memory devices. Cache previews and copied sources are cleaned on session close and stale-session cleanup; drafts are not persistent yet. No processing progress percentage or cancel button in this phase; the screen disables controls while processing. If a user leaves during an export, the already queued native export may still finish.

## Verification performed during preparation

- 12/12 pure TypeScript operation/history tests passed using locally available TypeScript 5.8.3, not the target TypeScript 6 toolchain.
- Syntax-transpilation checked all five new/modified TS/TSX files; this does not substitute for type checking against the installed RN dependencies.
- Manifest parsed as valid XML. package.json preserves supplied dependency versions.
- Android native module, Codegen, real pixel rendering, gallery permissions and physical-device tests NOT executed here: no matching Android/RN build environment. Run the above steps and report actual output.

## Next media work: native video trim feasibility (not in this overlay)

The existing `react-native-video` package already provides Android playback; do not add a guessed Media3 version. First inspect its resolved Android dependency graph on Windows:

```powershell
cd android
.\gradlew.bat :app:dependencyInsight --dependency media3-common --configuration debugRuntimeClasspath
.\gradlew.bat :app:dependencyInsight --dependency media3-exoplayer --configuration debugRuntimeClasspath
cd ..
```

Send both outputs and the current MainApplication.kt. Align Transformer to the resolved Media3 family before adding a Kotlin trim/export module; then test 5–20s on a 30s video and inspect the actual exported duration/audio. Existing video playback and timeline data logic are unchanged. No AI, video export, advanced filters or production project saving in Phase 2A.
