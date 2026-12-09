# IVEditor Phase 8.3 — Canvas-first refinement

Apply on top of the Phase 8.3 Photo Studio ZIP and previous working dashboard/hotfixes. Back up or commit local changes before overwriting the six files. Do not replace the complete src folder. No native changes or assets/dependencies are introduced.

## Layout changes
- Fixed header, flex-fill photo canvas and Before/After control. The image is no longer inside a vertical ScrollView. Uses contain, retaining the full photo without cropping/stretching; actual painted image size depends on aspect ratio.
- Fixed tool-category dock; horizontal crop/rotate/flip/resize/reset tools. Swipe the transform row for more actions; resize fields appear only on request. Media details and long AI/export settings remain accessible in the bounded scrolling control panel.
- Hide controls collapses the lower panel to maximize image space; tap Show controls or a tool category to reopen. Export opens its panel directly. Progress/errors/saved output bring attention to the panel; cancel/retry actions remain inside the scrollable area.
- Default transform panel content cap: 104 dp (140 dp at large font scale), also capped proportionally to measured usable workspace. Other tools cap at 27% (32% with larger font), up to 210 dp. No guarantee of specific image percentage on every aspect ratio, orientation, keyboard state, or font setting.
- Adjust and Filters modals reserve up to 34% of safe-area height for scrollable controls, rather than 60%. Apply is pinned in the header. Reset, auto enhance, slider, filter presets, errors and retry are still available. Crop already used a flex canvas; Magic Eraser's dedicated mask UI is unchanged for Phase 8.4.
- All processing hooks, history, native engines, AI preparation, signing, ProGuard and APK compression are untouched.

## Install and verify (PowerShell)
```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-photo-studio-ui.cjs
node scripts/test-studio-ui.cjs
node scripts/test-smart-initialization.cjs
```
Stop Metro with Ctrl+C, then `npx react-native start --reset-cache`. In a second terminal run `npx react-native run-android`.

## Device checklist
1. Import portrait and landscape photos. Scroll the lower panel and swipe tools; the canvas and header must not scroll. Hide/show controls and confirm canvas expands/contracts. Check large font and narrow screens; check rotation if enabled.
2. Crop, rotate both ways, flip both ways; tap Resize image, enter dimensions, apply; undo/redo/reset.
3. Adjust and Filters: swipe presets, drag/release slider, compare, auto enhance, reset, apply and cancel. Apply stays at top; preview stays above controls.
4. AI shortcuts and direct AI tools: model preparation, download cancellation/retry, error, success and before/after. Scroll controls to reach remaining AI options. Magic Eraser remains the existing modal.
5. Export JPEG/PNG, verify saved message and MediaDetails; keyboard must not hide inputs permanently. Check light and dark.
6. Verify final signed APK size with scripts/verify-apk-compression.py and audit-release.py when rebuilding for delivery.

## Verification limits
26 JavaScript regression scripts passed, including 14 photo studio checks (mock module/render-tree, layout budget, handlers, not actual Yoga layout). 15 release audit tests passed. TypeScript transpilation checked all 67 TS/TSX source files. Full RN type checking, Android visual/device tests and signed APK build/size not performed here. Actual pixel layout may differ by device. The baseline is the prior supplied Phase 8.3 source, not a newly pulled GitHub checkout.
