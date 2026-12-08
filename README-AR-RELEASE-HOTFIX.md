# IVEditor — Phase 7.2 AR release hotfix

## Diagnosis
The screenshot shows a working preview but ML Kit initialization fails with Object.getClass() on a null reference. The supplied ProGuard file had no custom rules. Inspection of the previous 34,517,054-byte APK DEX confirmed that CommonComponentRegistrar, VisionCommonRegistrar, FaceRegistrar, DefaultObjectsRegistrar and VkpRegistrar have no declared constructors. This matches the reported AGP 9 strict R8 rule issue. The latest Phase 7.2 APK and its full Logcat stack trace were not supplied, so the current failure is not independently confirmed.

## Change
Only android/app/proguard-rules.pro is changed, preserving the uploaded existing content and adding targeted registrar constructor rules. No new libraries, bundled models, signing changes or packaging changes. If you edited the file locally since uploading it, merge the appended rules rather than replacing your edits.

## Install and rebuild
1. Back up android/app/proguard-rules.pro. Extract this ZIP into C:\IVEditor.
2. With the existing four IV_UPLOAD_* signing variables configured in the same terminal, run from C:\IVEditor\android:
   .\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
3. From C:\IVEditor run:
   py -3 scripts/verify-apk-compression.py android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
   py -3 scripts/audit-release.py android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
4. Install the newly generated APK using adb install -r android/app/build/outputs/apk/release/app-arm64-v8a-release.apk. Do not uninstall or clear data if signatures differ; resolve the signing mismatch first.
5. Start the release app with internet access and current Google Play Services. Open AR Studio, allow camera permission, let automatic model preparation finish, test landmarks, glasses, makeup, front/rear camera, photo/video capture, and intelligent face/object blur. Test offline after model setup.
6. If it fails, run adb logcat -c, then adb shell am force-stop com.iveditor, open the application and reproduce the problem. Run adb logcat -d -v threadtime > ar-release-error.txt. Share relevant ML Kit, ComponentDiscovery, AndroidRuntime and IVLiveCamera lines after reviewing for private information.

## Verification limits
The old DEX was inspected directly and the updated rule file and archive were checked. No new signed APK has been built in this environment. Final size (35,000,000 bytes maximum), signature, face-model availability, and device functionality remain to be verified.

References:
https://issuetracker.google.com/issues/574078150
https://github.com/aitsuki/google-mlkit-liveness-sample
