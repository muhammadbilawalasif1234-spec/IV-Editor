# IVEditor — Phase 7.2: Seamless user experience & smart initialization

Source overlay based on the four latest uploaded ZIPs (`src.zip`, `src(1).zip`, `AiSuperResolution.zip`, `BackgroundMaskMathTest.zip`). All four archives passed CRC checks; the 33 duplicated Kotlin sources matched byte-for-byte. Keep your current 34.517 MB build configuration, signing key, dependencies, and on-demand model architecture. This overlay changes 23 source/test files (16 updated, 7 new); it does not contain a replacement APK.

## What changed

- Camera permission is requested automatically when AR Studio first opens. Permission grant, returning from system Settings, and normal resume all use a guarded, idempotent startup path. Denial is handled without repeated unsolicited requests. Camera startup has a 15-second preview watchdog; the plain preview is bound before face analysis is requested. Optional analysis is attached only after preview starts and the face module is ready. If analysis fails, try restoring the plain preview; show an actionable retry instead of silently hanging. Status and retry controls are visible outside the scrollable controls. Effects-dependent capture is gated until face analysis is ready; ordinary capture remains possible with effects off. Microphone and legacy storage permissions are requested at capture time, not at camera launch. An explicit capture request can resume after grant within the same activity and within 30 seconds; no automatic recording after leaving the activity or a long delay. Denied mic access offers silent recording, rather than secretly recording or asking repeatedly. Camera generation guards discard stale callbacks.
- Unbundled ML Kit face detection: installation request acknowledgement is not treated as module availability. A worker checks actual module readiness with bounded polling (approximately two minutes plus API call timeouts) and closes stale detectors. Face-dependent still/video exports preserve their existing rendering behavior. Face blur preparation respects its cancellation callback. This uses the existing Google Play Services dependency and `ModuleInstallClient`. See https://developers.google.com/android/guides/module-install-apis and https://developer.android.com/media/camera/camerax/architecture.
- Custom ONNX model downloads start automatically for selected photo AI actions and video AI enhancement. Background-photo selection and Magic Eraser start preparing while the user picks/draws; video AI, face blur and object blur start preparing when their panel is selected. The object detector uses a synthetic local image readiness probe, with bounded retry for SDK UNAVAILABLE; it never sends selected user media to a model host. Export requires an explicit export action/range; a queued export waits for readiness, and can be cancelled before native export starts. Photo operations wait for the required models and automatically continue with the validated action; failed operations can retry without losing a staged background or mask. Settings remains optional for managing cached downloads.
- Model manager: shared requests in JS and native Kotlin, real byte progress, cancellation, bounded transfer size, SHA-256 verification, HTTPS-only redirects, same-directory atomic rename, private storage, and safe cleanup. No new npm, Gradle or model dependencies. Existing model IDs, sizes, hashes and source URLs are unchanged. Downloads may use mobile data; the notice shows size, progress and cancellation. Wi-Fi is advisable for the 28.08 MB Magic Eraser model. Downloads are worker-thread tasks within the running app process, not an Android service that guarantees survival across force-stop or OS process death. If interrupted, the next request restarts; installed verified files are reused offline. Google-managed model installation cannot be cancelled by this app; cancelling a queued export prevents the export, not the system's model download.
- Settings displays live progress, independent cancel, storage totals, and a delete confirmation. Existing R8, ABI splits, native/JS compression, security and signing configuration are left untouched. No ads or premium features are introduced. Development-only AI video generation remains gated in release.

## Installation on Windows

1. Back up your current working source or create a branch (`git status`, `git switch -c feature/seamless-ux`). Do not discard local changes. Extract this ZIP into `C:\IVEditor` with the folder paths preserved; replace only listed updated files, add new files. If you modified any of them after the supplied ZIPs, merge those differences instead. Keep the current 34.517 MB APK separately for rollback.
2. From `C:\IVEditor` run:

```powershell
npx tsc --noEmit
node scripts/test-smart-initialization.cjs
Get-ChildItem .\scripts\test-*.cjs | ForEach-Object {
  node $_.FullName
  if ($LASTEXITCODE -ne 0) { throw "Test failed: $($_.Name)" }
}
py -3 scripts/test-release-audit.py
```

If you have standalone Kotlin compiler installed, the new model transfer tests can also be run (optional; no Android SDK needed for these pure JVM tests):

```powershell
kotlinc android/app/src/main/java/com/iveditor/media/ModelTransfer.kt scripts/ModelTransferTest.kt -include-runtime -d "$env:TEMP\iv-model-transfer.jar"
java -jar "$env:TEMP\iv-model-transfer.jar"
```

3. The new native video TurboModule method changes the codegen specification. Compile the native code; do not use Metro reload alone:

```powershell
cd C:\IVEditor\android
.\gradlew.bat :app:compileDebugKotlin -PreactNativeArchitectures=arm64-v8a
```

Gradle regenerates codegen as part of its task graph. If an error explicitly references stale generated specs, run ` .\gradlew.bat :app:generateCodegenArtifactsFromSchema` (without the leading space in the command), then retry compile. If that task is unavailable, use ` .\gradlew.bat :app:tasks --all` to find the generated-code task; do not edit generated code manually.

4. Check that the successful compression configuration is still present:

```powershell
cd C:\IVEditor
Select-String -Path .\android\app\build.gradle -Pattern "useLegacyPackaging|enableBundleCompression"
```

Expected: `useLegacyPackaging = true` and `enableBundleCompression = true`. Do not replace the working Gradle file with the older uncompressed configuration.

5. In the SAME PowerShell session that has your existing upload signing variables configured, build the standalone signed ARM64 release:

```powershell
cd C:\IVEditor\android
.\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
```

Do not print signing passwords. If they are missing, configure the existing upload key from your secure local keystore using `Read-Host -AsSecureString` as before. Do not create a new key if the existing signing key is available. Do not build APK and AAB together for this size measurement: the existing Gradle configuration disables resource shrinking in the combined build.

6. Check the newly generated APK and both existing release gates from the project root:

```powershell
cd C:\IVEditor
$apk = Get-Item .\android\app\build\outputs\apk\release\app-arm64-v8a-release.apk
$apk | Select-Object FullName,Length,LastWriteTime
py -3 scripts/verify-apk-compression.py $apk.FullName
py -3 scripts/audit-release.py $apk.FullName
```

Use the actual current filename if different. The gate is 35,000,000 bytes. Verify its signature with your installed SDK build-tools `apksigner.bat verify --verbose --print-certs <APK>` and compare the certificate to your existing team key. Do not disable a failing size or release check.

7. On your ARM64 Android phone (same signing certificate), install as an update:

```powershell
adb devices
adb install -r $apk.FullName
```

If signatures differ, do not uninstall or erase app data without backing up and obtaining approval. To test first-use camera permission without wiping existing data, revoke Camera permission via Settings > Apps > IVEditor > Permissions, then open Live AR Camera. For first-use ONNX downloads, use Settings > AI model management to delete the relevant model (does not delete media). A separate fresh test install/device is needed to reliably verify an uninstalled Google-managed face module. Do not clear production device data merely to test this.

## Device acceptance checklist

- Camera: open AR camera with permission not granted, confirm system prompt appears automatically, approve and verify preview without a second tap; deny permission and test retry/Settings; return from background and rotate; switch front/rear camera; preview should remain usable while AR prepares. With filters selected, capture waits for readiness; plain photos/videos can be used with effects off. Test fresh Play Services module install, already-installed module offline, and unavailable Play Services; ensure a clear error and retry. Test all 10 filters, makeup intensity, photo capture and video with audio. For mic permission grant, verify recording starts after approval if the original request is still valid; deny and verify silent recording is available. Test Android 7–9 storage permission if available.
- Photo AI: after deleting a model, select upscale on a supported input, remove/replace background, and Magic Eraser. Confirm one automatic download, progress, no trip to Settings, cancellation and retry; mask/background should survive a retry. Restart and repeat offline. Undo/redo/save must remain correct. Try corrupt/interrupted download and insufficient storage on a disposable test installation. Check original media remains unchanged.
- Video AI: select AI enhance, face blur and object blur; confirm model prep begins while range/settings can be adjusted. Select Export during prep; confirm export starts when ready, or cancel the queued export and ensure no late export appears. Verify actual MP4 outputs. Review detection outputs for missed subjects. Check all normal photo/video tools, trim/cut/split, merge/replace, audio mixing, MP3, manual blur, export and themes.
- Release: verify APK <=35,000,000 bytes, compression audit, ELF audit, cryptographic signature, install/run without Metro, and real-device behavior. Test on 16 KB page-size device if preparing for public distribution. Existing local models may need an initial download; Internet availability and Google Play Services are not guaranteed on all devices.

If the camera still fails, capture targeted logs immediately after reproducing it:

```powershell
adb logcat -c
# Open app, tap AR camera and grant permission, reproduce failure.
adb logcat -d -v threadtime | Select-String -Pattern "IVLiveCamera|CameraX|CameraController|Camera2|AndroidRuntime|FATAL EXCEPTION|MLKit|UnsatisfiedLinkError" -Context 2,6 | Out-File .\camera-error.txt
```

Review logs for private data before sharing. No original camera-error log was supplied, so the precise runtime cause is not established; the source-level permission, preview and model preparation problems have been addressed but must be tested on the device.

## Rollback

Restore the 16 modified files from your backup or pre-phase Git commit and remove the 7 newly added source/test files, keeping the prior Gradle/signing configuration. Rebuild before installing. Do not discard unrelated changes or remove user media.

## Files in this overlay

| Path | Action |
|---|---|
| `android/app/src/main/java/com/iveditor/media/AiModelManager.kt` | Updated |
| `android/app/src/main/java/com/iveditor/media/ArVideoRecording.kt` | Updated |
| `android/app/src/main/java/com/iveditor/media/FaceBlurFrames.kt` | Updated |
| `android/app/src/main/java/com/iveditor/media/FaceModelAvailability.kt` | Updated |
| `android/app/src/main/java/com/iveditor/media/IVImageProcessorModule.kt` | Updated |
| `android/app/src/main/java/com/iveditor/media/IVVideoProcessorModule.kt` | Updated |
| `android/app/src/main/java/com/iveditor/media/LiveFaceCameraActivity.kt` | Updated |
| `android/app/src/main/java/com/iveditor/media/ModelTransfer.kt` | New |
| `android/app/src/main/java/com/iveditor/media/ObjectModelAvailability.kt` | New |
| `scripts/ModelTransferTest.kt` | New |
| `scripts/test-smart-initialization.cjs` | New |
| `src/app/screens/StudioSettingsScreen.tsx` | Updated |
| `src/core/ai/ModelPreparationNotice.tsx` | New |
| `src/core/ai/modelPreparation.ts` | New |
| `src/core/ai/useModelPreparation.ts` | New |
| `src/core/native/specs/NativeIVVideoProcessor.ts` | Updated |
| `src/features/photo-editor/PhotoEditorScreen.tsx` | Updated |
| `src/features/photo-editor/components/ObjectRemovalModal.tsx` | Updated |
| `src/features/photo-editor/hooks/usePhotoEditor.ts` | Updated |
| `src/features/photo-editor/services/ImageProcessor.ts` | Updated |
| `src/features/video-editor/VideoEditorScreen.tsx` | Updated |
| `src/features/video-editor/components/AiVideoPanel.tsx` | Updated |
| `src/features/video-editor/components/ObjectBlurPanel.tsx` | Updated |
