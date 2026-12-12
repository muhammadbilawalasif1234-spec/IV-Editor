# IVEditor Phase 8.2 — Home Dashboard and Navigation

## Scope
Based on the uploaded src.zip and installed Phase 7.2 and 8.1 overlays. The actual local Git checkout was not accessed. Preserve any additional local changes when merging. The previous release ProGuard fixes and native engines are not modified by this UI-only overlay.

- Rebuilt Home dashboard with branded header, hero, four workspace cards, four AI shortcuts, guide and settings.
- Dedicated AI Tools route containing four photo and three video tools. Bottom navigation gives Home, Photo, Video, AR and AI tools access. Photo/Video actions open the system picker directly; AR uses the existing native camera bridge. Settings remains in the header. Back returns to the workspace that launched the editor.
- AI shortcuts carry typed initialAiTool parameters. Photo tools open the AI panel with the relevant section first and start model preparation after the preview is available. Video tools preselect the matching mode and prepare its model once the video duration is ready. Processing is still initiated through the existing editing/export controls; do not apply an edit or export silently. Cancelling media selection starts no AI model download. Existing model management handles progress, retry and cancellation.
- Existing media selection, AR result routing and dev-only generator are retained. Shared launch gate blocks concurrent picker/camera calls. No new packages or native files. Fifteen small monochrome PNG icons (18,489 bytes total) use theme tinting. Light/dark, narrow screen and large font layout support. This is not yet the full editor redesign and there is no saved-project manager or new gallery implementation.

## Install on Windows
1. Ensure Phase 8.1 is installed and working. Save a Git checkpoint on feature/complete-ui-redesign. Inspect `git status` and keep a backup of any newer local edits. Extract ZIP contents at C:\IVEditor, replacing only the listed files. Do not replace the entire src folder or revert release signing/ProGuard.
2. Run from C:\IVEditor:

```powershell
npx tsc --noEmit
node scripts/test-home-dashboard.cjs
node scripts/test-redesign-foundation.cjs
node scripts/test-studio-ui.cjs
node scripts/test-smart-initialization.cjs
```

3. Reload Metro / existing debug app or run `npx react-native run-android`. No native changes are required. Metro must pick up the new local PNG assets.
4. On a phone, verify Home, AI Tools, Settings, Guide and all five bottom actions. Test cancelled photo/video selection, rapid repeated taps, Android Back from AI Tools and both editors, and AR capture opening the correct editor. Check both themes, small screen and increased system font size. For all seven AI shortcuts confirm media type, tool selection, automatic preparation, progress/cancellation/retry and offline reuse. Test regular Photo and Video entry still opens default transform/trim. Check actual editing and export. AI photo input size limits remain unchanged.
5. Debug success does not prove release success. Keep existing release signing variables configured and, when ready, run from android:

```powershell
.\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
```

From C:\IVEditor:

```powershell
py -3 scripts/verify-apk-compression.py android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
py -3 scripts/audit-release.py android/app/build/outputs/apk/release/app-arm64-v8a-release.apk
```

Verify the signature and install/test the actual signed release, especially AR and ONNX inference. The last verified 34,517,054-byte baseline predates subsequent hotfixes and UI changes. This overlay introduces no new dependencies, but the 35,000,000-byte limit is not guaranteed until measured.

## Verification performed
- 23/23 available JavaScript regression scripts passed, including 24/24 new home dashboard checks, 39/39 foundation checks, 17/17 smart initialization checks and 38/38 prior contrast pairs.
- 15/15 existing Python release audit tests passed.
- All 64 TS/TSX files passed TypeScript syntax transpilation; the pure studioTools domain module passed strict TypeScript checking.
- These are pure logic tests, source assertions, and icon integrity checks, not mounted React Native rendering or device interaction tests. Full RN type checking, Android build, release size and runtime verification remain local tasks. No claim of pixel-perfect rendering or device verification.

## Rollback
Revert the five modified files to your Phase 8.1 checkpoint; remove the new catalog module, glyph component, 15 icons, and home test script. No native rollback is needed.

## File inventory

Modified files:
- `src/app/navigation/RootNavigator.tsx`
- `src/app/navigation/types.ts`
- `src/app/screens/HomeScreen.tsx`
- `src/features/photo-editor/PhotoEditorScreen.tsx`
- `src/features/video-editor/VideoEditorScreen.tsx`

New files:
- `scripts/test-home-dashboard.cjs`
- `src/app/navigation/studioTools.ts`
- `src/app/screens/assets/arrow.png`
- `src/app/screens/assets/background.png`
- `src/app/screens/assets/camera.png`
- `src/app/screens/assets/chevron.png`
- `src/app/screens/assets/enhance.png`
- `src/app/screens/assets/eraser.png`
- `src/app/screens/assets/face.png`
- `src/app/screens/assets/guide.png`
- `src/app/screens/assets/home.png`
- `src/app/screens/assets/object.png`
- `src/app/screens/assets/photo.png`
- `src/app/screens/assets/replace.png`
- `src/app/screens/assets/settings.png`
- `src/app/screens/assets/sparkles.png`
- `src/app/screens/assets/video.png`
- `src/app/screens/components/StudioGlyph.tsx`
