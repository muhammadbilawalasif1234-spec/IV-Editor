# IVEditor Phase 8.9 — Premium Settings Studio

Apply to the current Phase 8.8 Circular Lens Refinement codebase, including the earlier Luminous Home assets. Only StudioSettingsScreen.tsx and the new test are included. Merge any newer local changes first. No native changes, assets or dependencies are added. The screen reuses brand.png, guide.png, surface.png and StudioGlyph from the existing dashboard.

## Installation (PowerShell)
Extract at C:\IVEditor, preserving directories.

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-settings-studio.cjs
node scripts/test-smart-initialization.cjs
node scripts/test-premium-dashboard.cjs
```
Stop Metro, then run `npx react-native start --reset-cache`. In a second terminal run `npx react-native run-android`. Existing native debug build plus Metro reload is enough if already current.

## Changes
- Illuminated IVEditor branding, emerald cards, direct theme imports, segmented Dark / Light / System selector (session-only, as before).
- Live model list and actual native-reported byte counts, progress, ready count, cancellation, manual download and confirmed deletion. Storage bar shows downloaded bytes versus the downloadable model catalog, NOT free device storage. Face/object detection models are managed separately by Google Play Services; not included in these totals.
- Polls while focused, every 900 ms, with one status request at a time. Loading, read errors, stale-status notice and retry; per-model pending guard. Native verification and download behavior unchanged.
- Collapsible Storage & media, Privacy and About; existing Getting started navigation and optional approved HTTPS privacy-policy link retained. No invented version or privacy URL. Camera remains dark.

## Verification
31/31 JavaScript regression scripts passed including 8 mocked Settings Studio checks; 15/15 Python release audit unit tests; 71 TypeScript/TSX source files transpiled with no syntax diagnostics. These are source/mock checks, not a full project type check or Android rendering test. Native model downloads, cancellation, deletion, APK size and actual device appearance must be tested locally. Reconstructed from prior source packages, not live GitHub checkout.

## Device checks
- Dark, light, system appearance; larger font sizes and small displays.
- Native model status, loaded total, download progress, cancel, retry and confirmed delete. Use Wi-Fi; model deletion requires redownload next use.
- No model or network error should crash the screen. Test offline with a previously downloaded model.
- Storage and privacy disclosure, guide navigation, back to dashboard.
- Confirm camera and editors still function. Run signed release audit before handover (35 MB target).

Rollback: restore StudioSettingsScreen.tsx from your previous commit and remove scripts/test-settings-studio.cjs if needed.
