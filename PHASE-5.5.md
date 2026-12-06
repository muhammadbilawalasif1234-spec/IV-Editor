# IVEditor Phase 5.5 — AR video recording (short clip prototype)

Base: confirmed Phase 5.4 overlay, including Phase 5.3 receiver hotfix. Not a checkout of the user's GitHub repository. Merge independent changes rather than overwriting them.

## Changed files

Replace `android/app/src/main/java/com/iveditor/media/LiveFaceCameraActivity.kt` and `src/app/screens/HomeScreen.tsx`. Add `ArVideoRecording.kt`, `ArVideoPlan.kt`, `src/features/media-picker/arMediaResult.ts`, `scripts/test-ar-video.cjs`, `scripts/ArVideoPlanTest.kt` at the packaged paths. Keep Phase 5.4 `ArPhotoCapture.kt`, `arPhotoResult.ts`, bridge, spec, navigation and earlier files unchanged. The existing activity result extra accepts a JSON string, so the same bridge transports video metadata. No new codegen method is required.

## Installation (Windows PowerShell)

1. Extract the ZIP into `C:\IVEditor` (not a new nested folder).
2. Add `implementation("androidx.camera:camera-video:1.5.3")` in `android/app/build.gradle` inside the existing dependencies block, unless already explicitly declared. Preserve all existing CameraX 1.5.3 and other dependencies.
3. Add `<uses-permission android:name="android.permission.RECORD_AUDIO" />` directly under `<manifest>` in `android/app/src/main/AndroidManifest.xml`, outside `<application>`. If already declared, do not duplicate. Keep the existing CAMERA and legacy WRITE_EXTERNAL_STORAGE (maxSdkVersion=28) permission and LiveFaceCameraActivity declaration unchanged. The latter must be a sibling of MainActivity.
4. From `C:\IVEditor`, run `npx tsc --noEmit`, `node scripts/test-ar-video.cjs`, and `node scripts/test-ar-photo.cjs`.
5. `cd android`; ` .\gradlew.bat :app:dependencyInsight --dependency camera-video --configuration debugRuntimeClasspath`; `.\gradlew.bat :app:compileDebugKotlin`.
6. `cd C:\IVEditor`; `npx react-native run-android` with Metro running (restart with `npm start -- --reset-cache` if needed). No new npm dependencies or model downloads. No codegen changes or clean needed.

## Behavior

Open Live AR camera. Choose an accessory and makeup. Select Switch to video mode. The camera rebinds with analysis and video capture. When the preview is ready, choose Record video. Record audio is enabled by default; grant the microphone permission, then tap Record video again. For a silent clip, uncheck Record audio. Stop after 1–5 seconds, or allow the recording duration limit to stop automatically. Do not leave the activity during recording/rendering. The controls are locked while a recording or rendering operation is active; settings are captured at record start. The raw recording remains in private app cache. After Stop, the worker samples frames at 10 fps, at most 50 frames, rounds duration down to a 100 ms boundary, re-detects landmarks on actual decoded frames, draws makeup and accessories, and saves temporary PNGs. The existing Media3 image-sequence technique encodes H.264 with the corresponding AAC audio when enabled. No face effects are applied on a frame where landmarks are unavailable; if effects are enabled but no frame has usable landmarks, no output is published. Debug guides are excluded. The saved file is in Movies/IVEditor. Choose Open in editor to return video metadata to React Native, or Continue camera. Switch to photo mode to use the unchanged still-photo capture workflow.

## Verification

- Test photo capture before and after video mode (regression).
- Test 2–3 second front camera recording with glasses and microphone audio. Speak/count aloud and move head; review exported file in gallery for visible AR effects, orientation, audio and synchronization.
- Test makeup plus accessory, rear camera, two faces, silent video, automatic stop at limit, clip shorter than one second (rejected), cancel during recording/render/encoding, retry, backgrounding and camera release, airplane mode, Open in editor, trim and re-export.
- On devices unable to bind preview+analysis+video simultaneously, switch back to photo mode. Test another device/lens; this combination is hardware-dependent.
- Logs: `adb logcat -d -s IVLiveCamera IVArVideo`.

## Limits and known risks

This is capture-then-render, not a real-time GPU recording compositor. 1–5 seconds source, 10 fps output, maximum 960 px long side, fixed effects settings per clip. No per-frame tracking smoothing in exported video, no preview crop or selfie mirror parity guarantee. Orientation, actual audio synchronization, device camera compatibility and encoder output must be verified. Frame processing can take substantial time and cache storage. Cancellation is cooperative during frame extraction/inference and is not available once final publication starts. Leaving the activity cancels recording/rendering, but an in-progress gallery publish can finish. Temporary files are cleaned on normal completion/cancellation/failure; process death may leave cached files until system/app cache cleanup. No automatic publishing of raw footage. This is not a production-ready full-length recorder.

## Executed checks

11 new TypeScript camera-result tests, 9 new pure Kotlin plan tests (5,000 randomized cases), 202 previous TS logic checks, 34 previous AR/face/makeup geometry checks, 9 backend tests = 265 checks. Both updated/new TS files passed syntax transpilation. Full project typechecking, Android/Gradle compilation, camera permission and real device recording/rendering/encoding were not executed in this environment. Test results apply to the isolated checks only.
