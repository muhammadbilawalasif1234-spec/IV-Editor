# IVEditor APK compression fix

Based on the latest uploaded app-level build(4).gradle. Only the app Gradle file is replaced. The verifier is new; the existing audit and signing scripts are unchanged.

## Changes
- android.packagingOptions.jniLibs.useLegacyPackaging = true (previously false).
- react.enableBundleCompression = true (supported by RN Gradle plugin; may trade startup speed for a smaller APK).
- Keep all dependencies, R8, resource shrinking, ABI split logic, signing override, versions and security settings.
- Do not edit manifests to force extractNativeLibs. Inspect the generated release manifest for true after building.

## Build on Windows
1. Back up the previous android/app/build.gradle. Extract this ZIP into C:\IVEditor, replacing that file.
2. Ensure all four existing IV_UPLOAD_* signing variables are set in the same PowerShell session. Never print them.
3. Keep a copy of the previous APK outside the Gradle output directory if you need a baseline.
4. From C:\IVEditor\android run:
   .\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
5. From C:\IVEditor run:
   py -3 scripts/verify-apk-compression.py android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
   py -3 scripts/audit-release.py android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
   Use the actual generated filename if different. Check its timestamp.
6. Use Android SDK build-tools 37.0.0 apksigner verify --verbose --print-certs on the APK. Compare certificate with team upload key. Use aapt dump xmltree APK AndroidManifest.xml to inspect extractNativeLibs; should be true (boolean 0xffffffff). Test installation on a compatible ARM64 device, without deleting existing app data.

The existing build-release.ps1 requests assembleRelease and bundleRelease together. Use the standalone assembleRelease command above for this size measurement, because your existing Gradle file intentionally disables resource shrinking when bundleRelease is requested in the same invocation. Build the AAB separately if needed; the APK size gate is not an AAB size gate.

## Measured estimate (not a new build)
Previous APK: 73,323,058 bytes. Native entries: 27, all STORED, 63,810,680 bytes. DEFLATE level 6 test: 26,067,393 bytes. JS bundle: 1,555,256 -> 677,987 bytes. Estimated full APK: 34,702,502 bytes retaining all previous overhead. Actual compression and signing/alignment overhead may differ. Target: 35,000,000 bytes.

The supplied previous APK passed the existing audit-release.py with zero issues and CRC integrity. No signed build or device test has been performed here. Compression changes on-disk installed size and startup behavior, and does not change native ELF alignment. Keep the existing ELF audit. Retest AI model downloads and offline inference, ML Kit first-use preparation, MP3 conversion, all editors and AR capture on the new signed release. No ads or premium changes.

Rollback: restore backed-up android/app/build.gradle. The new verification script can be removed independently.
