# IVEditor Phase 8.2 — Premium Home refinement

Requires Phase 8.2 and its initialization hotfix. Extract the ZIP into C:\IVEditor, after backing up local changes. The two changed source files, nine artwork PNGs and three tests form the complete overlay. Do not replace the Android configuration or editor engines.

## Visual implementation
- Reference-derived decorative crops from the supplied Midnight Mint V2 dashboard: logo, overlapping photo/video hero art, mountain, clapperboard, AR accessory, AI chip. Blended with compact emerald lighting and wave gradients. All titles and controls are native React Native UI, not a flattened screenshot.
- Rounded glowing-look cards, white and mint type, five horizontal quick AI entries (adds existing object blur as shortcut), mint selected navigation, illuminated guide banner. The 9 PNGs total 122,214 bytes before packaging.
- The reference's carousel dots were not included because this implementation is a static hero, not a fake carousel. The debug-only generator remains available on the AI Tools page, not the home dashboard. Dark and light use their existing base theme; illustrated cards remain dark for legibility. Compact/large-font layout stacks cards and scrolls quick tools. This is a close visual adaptation, not a pixel-perfect device screenshot.
- No npm/native dependencies, no additional AI models, no changes to signing, R8, compression, processing, permission logic or auto-downloads. Actual APK size needs measurement after a local signed build.

## Run (PowerShell)
```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-premium-dashboard.cjs
node scripts/test-home-dashboard.cjs
node scripts/test-redesign-foundation.cjs
node scripts/test-dashboard-initialization.cjs
```
Stop any running Metro session, then `npx react-native start --reset-cache`. In another terminal run `npx react-native run-android` or reload the existing debug app when Metro is running.

## Verification
25 JavaScript regression scripts passed, including four mocked theme/size renders of both workspaces, routing/cancellation tests, and static asset checks. The 15 release-audit unit tests passed. Previous source-based tests were updated for five quick tools and the new compact layout. Full React Native type-check, device rendering, and latest release size not verified in this environment. Test actual portrait display, light/dark, all home actions and all AI shortcuts on your phone. If the look differs, share the new device screenshot and screen size so layout can be tuned. No release rebuild required for initial debug UI testing.
