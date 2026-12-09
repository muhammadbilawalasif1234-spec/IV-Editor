# IVEditor — Luminous AI Tools and centered AR navigation

## Install
Overlay this ZIP on the latest working `C:\IVEditor` project (after backing up or committing local changes). It assumes the latest Phase 8.10 launch updates and prior Phase 8.2 Luminous Home. No native code, dependency, settings, onboarding or engine changes.

## What changed
- HomeScreen.tsx is the shared Home and AI Tools workspace. The existing Home content and shortcuts are retained. AI Tools receives a luminous chip hero, violet information card, separate photo/video sections, and seven actual illustrative crops from the previously generated design. These are decorative examples, not live AI results.
- Full-bleed backgrounds use explicit absolute edges, independent of foreground padding and with clipped rounded shapes. Dark mode uses emerald artwork; light mode uses neutral readable cards and the same illustrations.
- Both docks use Home / Photo / AR / Video / AI tools. The center camera has a glittered circular image and continuous rim, raised relative to the dock background, within the parent touch bounds. Widths below 340dp use a smaller 48dp circle. Tabs stay in one row; labels can wrap at larger font sizes. No animation or new permissions.
- All seven AI shortcuts retain existing picker and editor routing; the center camera uses the existing native camera launch and media result routing. Development-only AI video generation stays development-only. No monetization changes.

## Verification commands (PowerShell)
```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-premium-dashboard.cjs
node scripts/test-home-dashboard.cjs
node scripts/test-dashboard-initialization.cjs
```
Stop Metro and restart with `npx react-native start --reset-cache`, then reload the existing compatible debug application. If needed run `npx react-native run-android` in another terminal. No onboarding reset or native rebuild required solely for this overlay.

## Device checks
- Home/AI Tools dark and light: inspect artwork, full card borders and hero contrast. Check normal and large system font sizes.
- Confirm both navigation rows are Home, Photo, AR, Video, AI tools and camera button is circular, raised, tappable and unclipped. Check narrow display widths and gesture navigation.
- Open each of seven AI shortcuts, cancel the picker, then select appropriate media; ensure initial editor tool is correct. Open camera and cancel, then capture and open in an editor.
- Confirm settings and prior launch experience still work. Rebuild signed release before final delivery and check the 35 MB target; no signed APK was built here.

## Verification and limitations
Reconstructed latest delivered source overlays from local packages, not a live GitHub checkout. All 33 JS regression scripts and 15 release audit unit tests passed; all source TS/TSX files passed transpilation syntax checks. Updated mocked UI tests cover both themes, 390dp/320dp with larger fonts, all 7 routes, navigation order and circle dimensions, background layer coverage and center camera cancellation/captured-video routing. These tests do not run Yoga layout, Android or actual native AI. Full TypeScript checking and rendered device screenshots remain pending. 12 new PNGs total 88,283 bytes before packaging. Existing 35 MB cap remains to be verified in a signed build.
