# IVEditor — Phase 8.9 Luminous Settings refinement

Apply after the latest Phase 8.10 FullBleedLaunch and BlankScreenHotfix. This overlay uses the delivered Settings source, not a live GitHub checkout. It updates only Settings and its test; no edits to onboarding, Premium, Home, editing engines, signing, model preparation, or native code.

## Changes
- Branding card: full-bleed luminous emerald wave and continuous highlight border.
- AI model management: complete dark-mode panel lighting, not just the storage summary.
- Storage summary: independent full-bleed lighting and border.
- Each outer surface clips a separate noninteractive absolute artwork layer and outline to its rounded corners. Content padding is applied only to a foreground view. No removed absoluteFillObject API.
- Light theme retains its neutral model cards for text contrast; branding stays emerald. Existing download, cancel, delete, refresh, and storage calculations remain unchanged.
- Three small procedural JPEG textures, totaling 10,418 bytes. Existing shared assets remain unchanged.

## Install
Back up local edits and extract the ZIP at C:\IVEditor, preserving paths. Run from that directory in PowerShell:

```powershell
npx tsc --noEmit
node scripts/test-settings-studio.cjs
node scripts/test-launch-experience.cjs
```

Stop Metro (Ctrl+C), then run `npx react-native start --reset-cache`. Reload the installed compatible debug app, or run `npx react-native run-android` in another terminal. No native rebuild required for this overlay alone. No onboarding reset or app data clearing required.

## Verification
10/10 mocked Settings checks, all 33 JavaScript regression scripts, and 15 release audit unit tests passed in the reconstructed source tree. JPEG integrity checked. These are source/mock checks, not an Android layout or model inference test. Full project TypeScript checking, real device rendering and release APK size need local verification. Check the branding, long AI card and storage summary in dark mode, light mode contrast, and scrolling during model download. The 35 MB APK target is unchanged.

## Rollback
Restore the previous Settings screen and test from Git or backup. The new assets are only used by this screen and can then be removed.
