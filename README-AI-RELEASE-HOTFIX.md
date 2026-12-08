# IVEditor AI release hotfix

Based on the previously delivered AR release hotfix, retaining its ML Kit registrar rules. Adds the official ONNX Runtime Android R8 keep rule. No changes to dependencies, model downloads, signing, compression or editing engines.

Evidence: the earlier 34,517,054-byte APK DEX has no class definition named ai.onnxruntime.TensorInfo, and NodeInfo and OnnxTensor have no declared constructors. The current crashing APK and runtime trace were not supplied. This supports the R8/JNI diagnosis but does not prove the latest crash cause.

Back up android/app/proguard-rules.pro and merge the new ONNX rule if you made further changes. Otherwise extract the archive into C:\IVEditor, retaining paths.

Before rebuilding, optionally capture the existing crash with adb logcat -c, reproduce it, then adb logcat -b crash -d -v threadtime. Save the full log if the crash buffer is empty. Review logs for secrets before sharing.

With existing signing credentials configured in the same PowerShell session, from C:\IVEditor\android run:

    .\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a

From C:\IVEditor run:

    py -3 scripts/verify-apk-compression.py android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
    py -3 scripts/audit-release.py android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
    adb install -r .\android\app\build\outputs\apk\release\app-arm64-v8a-release.apk

Use the actual generated file name if different. Verify signature with Android SDK apksigner. Do not uninstall or clear app data if an installation signature conflict occurs. Keep internet on for first-use downloads; test background removal on a small photo, then larger photos, background replacement, upscaling, object removal, video enhancement, offline reuse, and AR filters.

If crash persists capture adb logcat -b crash -d -v threadtime and adb logcat -d -v threadtime; supply the crashing APK and mapping/release/mapping.txt if available (review for sensitive information). Native aborts and low-memory kills require different fixes; do not remove R8 or change models blindly.

No Android build or device test performed here. The previous size margin was 482,946 bytes before Phase 7.2 and AR hotfix; actual new size must be measured. No assurance of size or runtime success until verified.
