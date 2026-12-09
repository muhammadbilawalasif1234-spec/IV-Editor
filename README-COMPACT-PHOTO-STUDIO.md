# IVEditor — Phase 8.3 Compact Photo Studio

## Baseline and installation
This is an incremental overlay for Phase 8.3 CanvasFirst, following the premium home and Phase 8.3 PhotoStudio updates. It contains seven modified UI files and one updated regression script. Back up or commit your current local work before extraction. Extract the archive into `C:\IVEditor` (not a nested folder), replacing the included files. Merge any newer local edits instead of overwriting them.

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-photo-studio-ui.cjs
node scripts/test-studio-ui.cjs
node scripts/test-smart-initialization.cjs
```
Stop the previous Metro session (Ctrl+C), then run `npx react-native start --reset-cache`. In another PowerShell terminal, run `npx react-native run-android`. No npm install, Gradle clean or native changes required for this overlay.

## Layout changes
- Single-line Photo Editor header; removed the secondary IVEDITOR eyebrow. Header vertical padding 8 -> 2 dp; icon targets retain 48 dp minimum height. Back/history icons no longer use individual card backgrounds, and Export is smaller visually. Export stays icon-only at narrow widths or large system font sizes. The title shortens to Photo on narrow screens with large fonts, retaining the accessible full name.
- Fixed flex image canvas, contain scaling (no intentional cropping/stretching), smaller corner radius and outer gutters. Compact Before/After overlay. Image dimensions and edit count remain visible.
- Toolbar: smaller icon tiles (18 dp icons, 11 sp labels, 48 dp minimum height), reduced padding and spacing. Hide/Show control now sits at the end of the fixed category toolbar, outside its horizontal scroll. No separate 44 dp dock heading on normal Transform.
- Default Transform uses one horizontal tool row, compact display labels with original full accessibility labels, and on-demand resize fields. Its content cap is 72 dp at ordinary font sizes (previously 104), with more room at large font scales. Extended panels use up to 24% of the measured workspace (30% for large fonts), capped at 176 dp. The actual panel height follows its content up to the cap. The lower panel scrolls independently. Media Details is accessible from the Export panel rather than duplicated in every workspace.
- Adjustments and Filters: compact pinned headers, smaller margins, icons, preset swatches, controls and panel padding. Controls max height 28% instead of 34%; scroll inside the panel to access remaining actions on shorter devices. The photo-only compact slider variant retains 48 dp step buttons and drag target; video callers retain their previous styling.
- Crop: compact header and footer without changing crop geometry or handles.
- No change to editing engines, operation callbacks, AI models, navigation routes, native sources, signing or compression. No new assets or dependencies.

## Verification
Locally reconstructed the uploaded source plus Phase 7.2 and 8.x overlays; 26/26 JavaScript regression scripts, including 17/17 Photo Studio mock checks, passed. 15/15 release-audit unit tests passed. 67 TypeScript/TSX files transpiled with zero diagnostics (syntax check, not full type checking). New tests verify the compact touch target minima, fixed collapse button, transform panel cap, media-details relocation and unchanged default slider styles. Tests use mocked React Native dependencies and do not measure Yoga layout or prove the actual visual appearance. Full TypeScript type check, Android build, rendering, actual APK size and regression on a physical device remain to be verified. There is no exact percentage guarantee for the visible image: aspect ratio and safe-area/device dimensions determine its fitted bounds.

## Device checks
Check portrait and landscape media, narrow displays, dark/light mode, larger system fonts, horizontal tool scrolling, collapse/expand, resize, undo/redo, comparison, crop, adjustment/filter Apply and Cancel, auto enhance, AI status/downloads, and JPEG/PNG export. Confirm that the photo stays visible when scrolling lower controls. If a local regression occurs, restore the prior CanvasFirst files or revert the overlay commit. Keep the release AR/ONNX ProGuard hotfixes intact and verify the 35 MB signed APK limit at the next release build.
