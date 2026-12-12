# IVEditor APK Optimization Report

## Initial analysis

- Original ARM64 release APK: `android/app/build/outputs/apk/release/app-arm64-v8a-release.apk`
- Original size: 115,897,566 bytes (110.51 MB decimal / 115.90 MiB)
- Build identification: signed? The artifact was an existing release APK. Signing was not reverified because signing credentials were unavailable in this session.
- Original native architecture: arm64-v8a only for this artifact.
- Existing APK output also included arm64-v8a, armeabi-v7a, x86 and x86_64 release split APKs.
- AAB baseline: `android/app/build/outputs/bundle/release/app-release.aab`, 165,060,199 bytes (157.4 MiB).

### Initial ARM64 native and asset breakdown

| Component | Compressed size |
|---|---:|
| lib/arm64-v8a native libraries | 72,329,368 bytes |
| Assets | 41,917,739 bytes |
| resources/classes/root entries | 8,668,498 bytes |
| Android resources | 1,192,145 bytes |

### Bundled ONNX models

| Model | Size |
|---|---:|
| migan_pipeline_v2.onnx | 28,079,181 bytes |
| u2netp.onnx | 4,574,861 bytes |
| super-resolution-10.onnx | 240,078 bytes |
| Total | 32,894,120 bytes |

### Largest baseline entries

1. migan_pipeline_v2.onnx - 28,079,181 bytes
2. libonnxruntime.so - 18,214,224 bytes
3. libavcodec.so - 11,627,240 bytes
4. libmlkitcommonpipeline.so - 10,989,136 bytes
5. libface_detector_v2_jni.so - 8,520,960 bytes
6. libreactnative.so - 7,048,592 bytes
7. u2netp.onnx - 4,574,861 bytes
8. classes.dex - 6,870,000 bytes compressed listing / 3,311,332 bytes uncompressed
9. libavformat.so - 3,140,208 bytes
10. libavfilter.so - 2,916,080 bytes
11. libhermesvm.so - 2,705,536 bytes

## Optimization results

| Optimization Stage | Size Before | Size After | Reduction | Test Status |
|---|---:|---:|---:|---|
| Architecture-aware Gradle ABI filtering | 115,897,566 bytes existing ARM64 APK | Not separately rebuilt as release | N/A | Verified source configuration and ARM64 debug build |
| R8/resource shrinking configuration | Existing release configuration already enabled R8 and resource shrinking | Not separately rebuilt because signing credentials unavailable | N/A | Kotlin and debug compilation passed |
| ONNX model migration | 115,897,566 bytes | ARM64 debug APK 121,018,182 bytes | N/A (debug differs in optimization and DEX layout) | 3 models confirmed excluded from migrated debug APK |

The 121,018,182-byte migrated ARM64 debug APK is not directly comparable with the 115,897,566-byte release APK. The estimated release delta from removing 32,894,120 bundled model bytes is approximately 31.36 MB, but this is not claimed as an actual signed release measurement.

## Final results

- Final signed ARM64 APK: not generated; upload signing credentials were unavailable.
- Signed ARM64 APK size: not measured.
- Maximum 35 MB requirement: not verified as achieved.
- Final AAB size: not regenerated; existing 165,060,199-byte artifact remains.
- Additional model download sizes:
  - super-resolution-10.onnx: 240,078 bytes
  - u2netp.onnx: 4,574,861 bytes
  - migan_pipeline_v2.onnx: 28,079,181 bytes
- Supported architectures: Gradle now applies `reactNativeArchitectures`; default remains all four splits, CLI ARM64 builds filter to arm64-v8a.
- Remaining APK contributors: native ONNX Runtime, FFmpeg, ML Kit, CameraX/Media3, Hermes and React Native.
- Physical-device tests: pending.

## Native-library compression and ML Kit follow-up

- Current verified ARM64 release APK before follow-up: 85,769,862 bytes.
- Native libraries in that release: 72,331,640 bytes, all stored uncompressed.
- AGP packaging was configured with `packagingOptions.jniLibs.useLegacyPackaging=false`.
- The merged manifest kept direct-mapped JNI extraction disabled, and AGP 9/16 KB packaging could not be changed to ZIP-compressed `.so` entries without weakening native alignment.
- An attempted explicit `extractNativeLibs=true` manifest override was rejected by the package task and removed.
- No actual signed or release APK was regenerated after native packaging because the four upload signing variables remain unavailable.
- An ARM64 debug build after the Play Services face-detector migration is 108,473,422 bytes.
- That package dropped native library count from 28 to 27 and removed `libface_detector_v2_jni.so` plus the bundled detector assets. Exact signed-release savings remain pending a credentials-enabled release build.

### ML Kit face detector migration

- Replaced `com.google.mlkit:face-detection:16.1.7` with `com.google.android.gms:play-services-mlkit-face-detection:17.1.0`.
- Object detection remains `com.google.mlkit:object-detection:17.0.2`.
- Added `FaceModelAvailability.kt` for Google Play Services availability checks and optional face-module installation.
- Live camera now displays preparation/download status and retry errors instead of silently clearing unavailable landmark detection.
- Compiled Kotlin and TypeScript successfully after migration.
- No device test was run; first-use offline behavior and model installation remain pending.

## Implemented source changes

- Added [AiModelManager.kt](android/app/src/main/java/com/iveditor/media/AiModelManager.kt): private storage, SHA-256 verification, pinned HTTPS sources, atomic download temp files, cancellation, delete, status and storage checks.
- Added model status/download/cancel/delete methods to [NativeIVImageProcessor.ts](src/core/native/specs/NativeIVImageProcessor.ts).
- Added native TurboModule implementations in [IVImageProcessorModule.kt](android/app/src/main/java/com/iveditor/media/IVImageProcessorModule.kt).
- Updated super-resolution, background-removal and object-removal native processors to load verified private-storage models.
- Updated [StudioSettingsScreen.tsx](src/app/screens/StudioSettingsScreen.tsx) with model management and privacy information.
- Removed the three bundled ONNX assets.
- Updated ABI filtering in [build.gradle](android/app/build.gradle) to honor `reactNativeArchitectures`.
- Updated [audit-release.py](scripts/audit-release.py), [build-release.ps1](scripts/build-release.ps1) and [test-release-audit.py](scripts/test-release-audit.py) for on-demand models.
- Added [analyze-apk-size.ps1](scripts/analyze-apk-size.ps1).
- Added [FaceModelAvailability.kt](android/app/src/main/java/com/iveditor/media/FaceModelAvailability.kt) for Play Services face-module preparation.

## Dependency and Gradle changes

No application dependency versions were changed. Release R8 and resource shrinking were already enabled in the existing working tree. ABI split configuration now reads the Gradle architecture property.

## Remaining technical proposal

A custom FFmpeg audio-only build and a reduced-operator ONNX Runtime build may be technically useful, but were not claimed or substituted without a reproducible build and actual compatibility validation. The existing model migration is the largest measured safe optimization without removing features.

## Rollback instructions

1. Restore the three files under `android/app/src/main/assets/models/` from Git.
2. Restore the native AI model asset-loading lines in `AiSuperResolution.kt`, `AiBackgroundRemoval.kt` and `AiObjectRemoval.kt`.
3. Remove `AiModelManager.kt` and the model manager TurboModule methods.
4. Restore the previous Settings screen and Gradle ABI configuration.

## Release instructions

Install dependencies:
```powershell
npm install
```

Run checks:
```powershell
npx tsc --noEmit
python scripts/test-release-audit.py
cd android
.\gradlew.bat :app:compileDebugKotlin
.\gradlew.bat -PreactNativeArchitectures=arm64-v8a :app:assembleDebug
```

Set signing environment variables securely, without printing them:
```powershell
$env:IV_UPLOAD_STORE_FILE = "C:\secure\iv-upload.jks"
$env:IV_UPLOAD_KEY_ALIAS = "iv-upload"
$env:IV_UPLOAD_STORE_PASSWORD = "..."
$env:IV_UPLOAD_KEY_PASSWORD = "..."
```

Build:
```powershell
cd C:\IVEditor
.\scripts\build-release.ps1
```

Analyze:
```powershell
.\scripts\analyze-apk-size.ps1 -Baseline android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
python scripts/audit-release.py android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
```

Verify signing/alignment:
```powershell
apksigner verify --verbose --print-certs android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
zipalign -c -P 16384 -v 4 android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
```
