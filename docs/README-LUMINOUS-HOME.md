# IVEditor — Phase 8.2 Luminous Home refinement

Apply over the Premium Home update and your latest Phase 8.3 Compact Photo Studio. This is a dashboard-only overlay. It is based on the previously delivered source, not a live GitHub checkout. Back up/commit local changes before replacing files; merge if you changed the same files independently.

## Changes
- Layered full-card emerald lighting on all four feature cards, plus hero, Quick AI cards, guide and dark bottom navigation.
- Gradient surfaces stretch to fill an absolute inset layer; foreground illustrations use contain (no deliberate stretching/cropping), anchored independently on the right with feathered edges. Decorative layers do not intercept touches or enter the accessibility tree.
- Refined mint edge highlights; dark text backing and text shadow remain; light mode and larger-text fallback retained.
- Home artwork is derived from the previously delivered reference assets. Hero remains static, not a carousel. No new editing or navigation behavior.
- Native engines, latest Photo Editor layout, model management, signing, compression and ProGuard files are untouched.

## Install (Windows PowerShell)
1. Stop Metro. Extract the ZIP into `C:\IVEditor`, preserving folder paths, and allow replacement of only the included files.
2. In project root:
```
npx tsc --noEmit
node scripts/test-premium-dashboard.cjs
node scripts/test-home-dashboard.cjs
node scripts/test-dashboard-initialization.cjs
```
3. Start Metro: `npx react-native start --reset-cache`.
4. In a second terminal from the project root: `npx react-native run-android`.

## Verification
All 26 existing JavaScript regression scripts passed after updating the premium dashboard test. The updated test exercises both theme variants at 390dp/normal font and 320dp/large font, verifies per-card full-bleed surface layers and contain-mode illustrations, tests AI and settings/guide routing, checks cancelled media selection and validates 12 asset signatures/size. All 15 release-audit unit tests passed. All 67 TS/TSX files transpiled with no syntax diagnostics. PNG decoding and foreground alpha were checked. The illustrative composition preview is not an Android screenshot. Full project type checking and rendered device verification were not performed in this environment.

Total premium artwork: 122,214 bytes before, 197,755 bytes after (+75,541 bytes). No additional dependency. APK impact is not identical to source asset size; rebuild and verify the signed APK remains within 35 MB before delivery.

Check dark/light themes, hero illustration, the four feature cards, quick AI card scrolling, guide, dock and all navigation on your phone. Check at normal and enlarged font size. Roll back via your pre-update Git commit if required.
