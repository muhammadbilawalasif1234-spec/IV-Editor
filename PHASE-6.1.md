# IVEditor — Phase 6.1 | Midnight Mint

## Scope
A source-only UI overlay built on the previously delivered Phase 5.5 archive (including the Phase 5.3 hotfix). No direct GitHub checkout. It changes the presentation layer and one native camera activity's visual styling; it does not change the native image/video engines, processing domains, model assets, backend, media capture methods or bridge signatures. Do not overwrite your independent changes without review.

- Default dark workspace, with light and system options under Settings. The choice is held in memory and resets to dark after a process restart. Camera, media-preview surfaces, video tool panels and full-screen photo tool modals remain dark intentionally, including in light mode.
- Home creation dashboard, photo and video import, native AR camera and development-only AI generator entry. Guide is an optional three-step introduction, not a mandatory first-launch wizard.
- Photo workspace has Transform, Enhance, AI tools and Export categories; original/edited comparison, undo, redo and reset remain available. Export tab contains JPEG/PNG and quality. Background color swatches retain existing preset values.
- Video workspace has 11 horizontally scrollable tool chips, with the active tool visually selected. Existing timeline logic and panel state are retained. The timeline is a range rail, not a thumbnail-based editor. Mint denotes retained trim range; red denotes removed range.
- AI generator retains local USB backend, authentication, explicit paid submission confirmation, cost estimate, recovery and save workflows. No change to provider pricing or billing behavior.
- AR camera native layout and behavior remain intact with updated color, header, buttons and shutter appearance. No new effect or capture capabilities.

## Installation (Windows / React Native CLI)
1. Start with your verified Phase 5.5 working tree. Run `git status` and ensure changes are backed up. Extract `IVEditor_Phase6_1_ProfessionalUI.zip` into `C:\IVEditor`, keeping directory paths. Review any local changes, especially App.tsx and LiveFaceCameraActivity.kt.
2. No npm packages, Gradle dependencies, permission changes, model downloads, Codegen regeneration or Gradle cleaning are required. Keep all working manifest/dependency changes from previous phases.
3. From project root:

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-studio-ui.cjs
cd android
.\gradlew.bat :app:compileDebugKotlin
cd ..
```

4. Run Metro in a separate terminal:

```powershell
npm start -- --reset-cache
```

Then in another terminal:

```powershell
npx react-native run-android
```

A native rebuild is needed because the camera activity styling changed.

## Validation performed in source environment
- 38/38 semantic text/color contrast pairs meet 4.5:1 (calculated from palette values, not rendered screenshots).
- 5/5 groups of static source wiring assertions (home, photo, video, navigation, camera).
- 30/30 changed or new TypeScript files transpile without syntax errors.
- All 213 existing independent TypeScript logic checks and nine backend tests passed in this environment.
- No full React Native dependency tree, Android Gradle build, emulator or device was available; full typechecking, native compilation and rendered UI/interaction tests remain unverified. The contrast checks are not a complete accessibility audit.

## Device verification
- Home: test both imports, AR camera, debug-only generator, settings and guide. Test cancellation and return navigation.
- Appearance: select dark, light, and system; verify status bar, navigation, text and buttons. Dark media panels and camera should remain dark. Reopen the app process to verify documented reset.
- Photo: test every category, actual crop/filter/adjustment modals, AI upscale, background removal, color and custom photo replacement, object removal, rotate/flip/resize, original comparison, undo/redo/reset, JPEG/PNG export and saved file playback.
- Video: swipe through all eleven tools; test trim, cut, split, merge, replace, audio, MP3, timed blur, AI enhance, face blur and object blur. Test progress, cancel, latest export playback. Ensure trim handles and red cut handles behave as before.
- AR: verify filter selection, makeup slider, front/rear camera, photo save, video save and editor integration. Confirm the previous makeupStrength compilation fix still works.
- AI generator: use the prior free fixture server setup first; no paid request is needed for UI integration testing. Check token, prompt, reference image, settings selection, estimate, preview, recovery and gallery/editor flow.
- Test small displays, large font size, keyboard open, landscape, and system navigation bar. UI behavior still needs real device review; this is not a final release-ready accessibility or performance audit.

## Commit
```powershell
git status
git diff
git add .
git commit -m "Complete Phase 6.1 Midnight Mint UI redesign"
git push
```

Do not commit any API key or temporary token. Next: performance and memory optimization (Phase 6.2), then monetization and production readiness.
