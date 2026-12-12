# IVEditor — Phase 8.10A blank screen hotfix

## Cause and scope
React Native 0.85 removed `StyleSheet.absoluteFillObject`. The project uses 0.88.1. The latest Luminous Onboarding source still used that removed API for its backdrop, pill background and Premium cards. An undefined style can let the background occupy normal flex space. Previous test mocks incorrectly exposed the obsolete API. The exact device symptom has not been reproduced here, but this incompatibility is verified in source.

This patch explicitly positions the background container using all four absolute edges, and background images using absolute positioning with 100% width and height. Same obsolete API removed from Settings and Getting Started guide. The existing illustrations, button sizing, splash timing, Premium flow and persisted completion behavior remain unchanged. No artwork or native files are replaced.

## Install
Apply over Phase8_10_LuminousOnboarding (and earlier launch experience/refinement patches). Back up or commit local changes. Extract ZIP directly into C:\IVEditor, retaining folder paths. Replace the six included source/test files. No new dependencies.

In PowerShell:
```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-launch-experience.cjs
node scripts/test-settings-studio.cjs
node scripts/test-studio-status.cjs
```
Stop the current Metro process (Ctrl+C), then run `npx react-native start --reset-cache`. In a second terminal, if the compatible debug app is already installed and connected to Metro:
```powershell
adb shell am force-stop com.iveditor
adb shell run-as com.iveditor rm -f shared_prefs/iv_launch_preferences.xml
adb shell am start -n com.iveditor/.MainActivity
```
`run-as` works only for debuggable builds. Reset only this preference to repeat onboarding, not all app data. If Metro is not connected, run `adb reverse tcp:8081 tcp:8081` and `npx react-native run-android`. A release APK needs rebuilding with the existing signing setup to include the new JS bundle.

## Verified here
13/13 launch checks, 9/9 settings checks, 7/7 status checks; all 33 JS regression scripts and 15 release-audit tests passed. Mocks no longer supply the removed style API, and new tests assert the actual style objects on rendered background elements. These are mocked-platform/source checks, not real Android layout or full TypeScript checking. Device rendering and final APK size are not verified. If blank screen persists, send a screenshot plus `adb logcat -d -s ReactNativeJS ReactNative AndroidRuntime` after reproducing. Review logs for private information before sharing.
