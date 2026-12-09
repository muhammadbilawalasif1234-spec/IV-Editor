# IVEditor Phase 8.10A — Launch refinement

Requires the installed Phase 8.10 LaunchExperience package. This is a small overlay, not a full project. It changes only the launch UI, launch timing, artwork and its tests; native preference storage, launcher icon, Android themes, approved dashboard/editors and billing status are unchanged.

## Changes
- Branded splash starts its 1,350 ms minimum display interval only after the safe-area frame first reports a positive layout. The local preference read runs concurrently and retains its original 2.5-second deadline and fallback. The splash has an indeterminate native-driven progress animation, no invented percentage. It is a React screen on cold app mounts, not an attempt to override Android 12+ system splash behavior or force it on warm resumes.
- Separate full-width luminous top/bottom wave artwork extracted from the supplied reference. Photo/video/AI illustrations are re-extracted as full-color JPEGs with softly blended edges. They are displayed in contain mode, not cropped or stretched. The three pages have shorter reference-style copy and round pagination dots.
- Artwork target is approximately 49% of measured safe-area height on regular portrait screens, constrained by available width and a 460 dp cap; shorter screens and larger font sizes have scrollable content. Onboarding header and CTA/footer remain outside that scroll area. CTA is a centered mint pill with 48–56 dp minimum height, about 85% of normal phone width, plus responsive safe-area spacing. Text can grow with system font scaling.
- Premium welcome remains dismissible; no subscription or purchase functionality added. Completion persists using the existing native preferences module.

## Installation
1. Back up or commit local changes. Extract the ZIP directly into C:\IVEditor and replace included files. Do not overwrite unrelated files.
2. In PowerShell at the project root:
   ```powershell
   npx tsc --noEmit
   node scripts/test-launch-experience.cjs
   node scripts/test-premium-dashboard.cjs
   ```
3. Stop Metro (Ctrl+C), restart `npx react-native start --reset-cache`, and reload the existing debug app. No native rebuild is necessary if the previous LaunchExperience native update is already installed. Otherwise use `npx react-native run-android`.
4. To observe a cold app launch:
   ```powershell
   adb shell am force-stop com.iveditor
   adb shell am start -n com.iveditor/.MainActivity
   ```
5. To replay onboarding only, on the debug build:
   ```powershell
   adb shell am force-stop com.iveditor
   adb shell run-as com.iveditor rm -f shared_prefs/iv_launch_preferences.xml
   adb shell am start -n com.iveditor/.MainActivity
   ```
   This removes only the onboarding completion preference, not downloaded AI models or gallery media. The run-as command requires a debuggable app. Avoid clearing all app data.

## Verification
11/11 mocked launch checks, 33/33 JS regression scripts, 15/15 release-audit unit tests, 76 source TS/TSX syntax checks, and strict TypeScript checks of the two pure launch helpers passed. JPEG integrity checked. Full RN project type checking, physical-device rendering, Android system splash behavior and signed APK size are not verified here. Based on previously delivered code, not a live GitHub checkout. The reference proportions are adapted to actual safe areas and font scaling, not an exact pixel-for-pixel guarantee. Test on the device in portrait and with larger system font size, and verify onboarding is skipped after completion on another cold start.
