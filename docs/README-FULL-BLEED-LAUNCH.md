# IVEditor — Phase 8.10A Full-Bleed Launch Refinement

Base: LuminousOnboarding + BlankScreenHotfix, already installed. This overlay preserves the previous RN 0.88 background-positioning hotfix, splash timing, illustrations, welcome content, completion storage, and adaptive icon. It does not replace Home, Settings, editors or Android resources.

## Changes
- The Next, Get started and Start creating buttons have continuous emerald lighting. A separate absolutely positioned, unpadded background layer fills all four edges of the rounded surface. Foreground padding is now confined to a separate content layer. An independent outline spans the whole perimeter. Four Premium feature cards use the same full-bleed structure, with distinct teal, violet, blue and green textures. The existing compact visual sizing and 48 dp hit areas remain.
- Skip appears only on onboarding page 1. Pages 2 and 3 retain Back and Next/Get started. Returning to page 1 restores Skip.
- The Premium X appears after 3 seconds (3000 ms) after entering the Premium stage. There is no displayed countdown. The header reserves the same space before and after reveal. The accessible X saves completion and moves to Home, just like Start creating. Start creating is available immediately; there is no purchase or entitlement requirement. Android Back continues to return to the final onboarding page. A new Premium visit restarts the delay and pending timers are cancelled on exit/unmount. Storage failure still allows retry or continue for this session.
- No native changes, new permissions, or package dependencies.

## Install (PowerShell)
Back up or commit local changes before extracting this ZIP into `C:\IVEditor`. Overlay included files, not entire source directories.

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-launch-experience.cjs
npx react-native start --reset-cache
```

Stop the old Metro instance first. In a second terminal, reset the onboarding preference only in the existing compatible debug build, then relaunch:

```powershell
adb shell am force-stop com.iveditor
adb shell run-as com.iveditor rm -f shared_prefs/iv_launch_preferences.xml
adb shell am start -n com.iveditor/.MainActivity
```

`run-as` works only with debuggable builds. Do not use `pm clear` because it removes downloaded models. For release APK testing, rebuild and sign with the existing signing credentials; a release build cannot load changed JS from Metro. Returning users go directly to Home after splash; onboarding does not replay unless its saved preference is reset.

## Device verification
1. Page 1: Skip visible; Next has an uninterrupted full-width shine within the compact pill.
2. Pages 2 and 3: no Skip, Back works, Next/Get started remain accessible.
3. Premium: four evenly lit cards; Start creating works immediately; X is initially absent and appears about 3 seconds after entry, no countdown, no header jump.
4. Tap X; Home opens; relaunch skips onboarding. Verify Back and re-entry, large font sizes, and that previous splash and Home remain unchanged.

## Source verification and limitations
15/15 mocked launch-flow checks, 33/33 JavaScript regression scripts, 15/15 Python release-audit tests, 76/76 source TS/TSX transpilation checks, JPEG integrity and ZIP CRC. No live Android device, full RN type check or release build available here; source tests do not prove pixel-perfect rendering. The 35 MB APK ceiling must be verified on the final release. Five replacement textures total 16637 bytes (net 5305 bytes compared with previous art).
