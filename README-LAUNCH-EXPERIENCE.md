# IVEditor Phase 8.10A — Launch Experience

## Scope
Native splash on launch, branded React Native preparation screen while local preferences load, three onboarding pages (photo, video, AI & AR), optional Premium-style welcome, and adaptive Android launcher icons. The home dashboard no longer shows the Getting started banner; the guide remains accessible in Settings. No subscriptions, ads, purchases, payment SDKs, analytics, new permissions, or additional package dependencies. All existing editing features remain free. Launch screens intentionally use Midnight Mint dark branding regardless of session appearance.

## Install
This is a file overlay for the previously delivered Phase 8.10 source, not a full repository. Back up or commit local changes before extraction. Extract into C:\IVEditor. Preserve any newer local changes to App.tsx, MainActivity.kt, MainApplication.kt, AndroidManifest.xml and styles.xml by merging rather than replacing if necessary. Existing RN codegen config must still specify name IVEditorSpecs, type modules, jsSrcsDir src/core/native/specs, android javaPackageName com.iveditor.media. No package.json edits are included.

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-launch-experience.cjs
node scripts/test-premium-dashboard.cjs
node scripts/test-studio-status.cjs
cd android
.\gradlew.bat :app:generateCodegenArtifactsFromSchema :app:compileDebugKotlin -PreactNativeArchitectures=arm64-v8a
cd ..
npx react-native run-android
```
Native rebuild required. Reloading Metro alone will not install native resources or the preferences module. If Metro has stale assets, stop it and start `npx react-native start --reset-cache` in another terminal.

## Behavior
- The native system splash uses the mint mark (Android 12+) or centered themed window background (Android 7–11). React Native shows the branded loading view only while the local completion flag is read; no artificial sleep.
- First launch (including upgrading from a build without this flag): Next, Back, Skip. Last page and Skip both lead to the welcome screen. Start creating or Close persist onboarding completion and open Home. Back from welcome returns to the last onboarding page.
- Private SharedPreferences stores only the boolean completion flag; writing is committed on a worker. Failed writes show retry and continue-for-this-session actions. Missing/failed preference reads fall back to onboarding. No editor gating or forced paywall.
- Returning launches skip onboarding and welcome after successfully saved completion. On Android debug builds, reset only this preference to test again:

```powershell
adb shell am force-stop com.iveditor
adb shell run-as com.iveditor rm shared_prefs/iv_launch_preferences.xml
adb shell am start -n com.iveditor/.MainActivity
```
If the file does not exist, onboarding has not yet been saved. `run-as` requires a debuggable app. Do not clear all app storage solely to repeat onboarding: that would also remove downloaded models and temporary editing data.

## Release check
Retain all four signing environment variables and existing release ProGuard fixes. Build the signed ARM64 APK using the established procedure:

```powershell
cd C:\IVEditor\android
.\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
cd ..
py -3 scripts/verify-apk-compression.py android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
py -3 scripts/audit-release.py android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
```
Adaptive foreground/background density assets, themed monochrome icon on API 33+, and legacy launcher icons replace the previous launcher artwork. The final icon intentionally uses no tiny lettering. Assets included in overlay: 270,859 bytes total, approximately 204,245 bytes above the old launcher bitmap set before packaging. APK size not measured; validate <=35,000,000 bytes on the new signed build. The older optimized APK size is not the size of the current project.

## Verification performed
33 JavaScript regression scripts passed (including 9/9 new mocked launch flow checks); 15 release audit unit tests passed. TS/TSX syntax transpilation passed (76 files including App.tsx); strict type checking of pure launchFlow.ts passed. All added/replaced image assets and XML parse successfully. Full project type checking, Android resource linking, Kotlin compilation, signed APK size and physical device testing have not been performed here. Native preferences are Android-only in this overlay. No live GitHub checkout was used.

## Device checklist
Cold launch, fresh install/upgrade onboarding, skip/back, welcome Close and Start creating, second cold launch directly Home, no extra guide card on Home, guide accessible in Settings, tall/narrow screens and larger font scaling, adaptive circle/squircle and themed icons, light theme after launch, photo/video/AR launch and AI preparation unchanged. Verify signed APK on a physical device as well.
