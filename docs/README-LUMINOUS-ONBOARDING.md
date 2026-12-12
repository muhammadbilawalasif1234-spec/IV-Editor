# IVEditor — Phase 8.10A luminous onboarding refinement

Apply after Phase 8.10 Launch Experience and Launch Refinement. This is a source overlay, not a complete project. It replaces the three listed source/test files and updates/adds ten JPEG assets. Back up local edits first. No native changes, new permissions, packages, or billing integration. Splash artwork and minimum 1.35-second splash interval are unchanged. The Home Screen, launcher, editing engines, and native preference module are unchanged.

## Visual changes
- Compact glass-style Next, Get started and Start creating buttons, about 58% of screen width, capped at 232 dp. The visible pill has a 40–44 dp minimum height and its surrounding accessible touch area is at least 48 dp. Larger font sizes may expand the pill.
- Onboarding illustrations extracted from the latest luminous design board, with blended edges and proportional sizing; no screenshot used as an interactive screen. Full-frame backdrop with continuous lower wave decoration. Artwork uses contain; button and card textures fill their bounds.
- Centered heading, concise text, small dots, fixed action footer. Short or large-text screens can scroll the content without losing the action.
- Premium: larger glowing crown, four differently colored feature surfaces, fixed Start creating button, dismissible Close. A concise note explains that all current tools are available without a subscription; no paywall is implemented.

## Installation (PowerShell)
Extract at C:\IVEditor, preserving directories, and replace the included files. Run:
```
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-launch-experience.cjs
node scripts/test-premium-dashboard.cjs
```
Stop existing Metro, then run `npx react-native start --reset-cache`. In a second terminal, use the following to restart the installed debug app and reset ONLY the onboarding flag:
```
adb shell am force-stop com.iveditor
adb shell run-as com.iveditor rm -f shared_prefs/iv_launch_preferences.xml
adb shell am start -n com.iveditor/.MainActivity
```
`run-as` works only for the installed debuggable application. Do not clear entire app data; that can delete downloaded models. If the debug app is not already installed, use `npx react-native run-android`. A release APK must be rebuilt to include the new JS/assets; Metro reset alone will not change an installed signed release.

## Verification and limits
- 12/12 mocked launch-flow tests passed (compact visual pill, accessible hit target, responsive dimensions, unique card textures, pinned footer, preference recovery, first/subsequent launch).
- All 33 JavaScript regression scripts passed; all 15 release audit unit tests passed.
- 76 TypeScript/TSX source files transpiled without syntax diagnostics. Strict checking of pure launchLayout.ts passed. This does not replace full project type checking.
- Ten JPEG files validated. New referenced assets total 185,903 bytes; replaced artwork/old wave totaled 87,686 bytes (net +98,217 bytes before packaging). Shared home artwork still used elsewhere is not removed.
- Based on previously delivered source, not a live GitHub checkout. No attached device screenshot, actual Android rendering, full React Native typecheck, or new signed APK was available. Verify size <=35,000,000 bytes and device appearance locally. If the visual result differs, capture screenshots of all onboarding pages and Premium for precise spacing adjustments.
