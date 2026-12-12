# IVEditor Phase 8.3 — Premium Photo Studio

## Base and scope
Apply on top of the verified Phase 8.2 Premium Home update and previous hotfixes. This overlay contains only changed/new React Native source, small local PNG glyphs, one test and this guide. No native code, dependencies, signing or ProGuard files are changed. The home screen remains untouched.

The editor uses a custom safe-area header, compact undo/redo/export actions, responsive media-first canvas, Before/After segmented control, horizontal Transform/Adjust/Filters/AI tools toolbar and themed transform/export panels. Adjust and Filters open their existing full-screen draft workspaces immediately. Their controls, crop workspace and slider are restyled, with real native previews retained. Filter tiles use illustrative tonal swatches rather than claiming to show processed thumbnail previews. No retouch/text/sticker feature is added. The dedicated AI mask workspace will be redesigned in Phase 8.4; its current behavior is preserved.

## Install (PowerShell)
Back up or commit your current branch and check `git status`. Extract ZIP into `C:\IVEditor`, preserving paths. Merge any newer local changes before replacing files. Do not replace your entire src folder.

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-photo-studio-ui.cjs
node scripts/test-studio-ui.cjs
node scripts/test-home-dashboard.cjs
node scripts/test-smart-initialization.cjs
```

Stop Metro and restart in one terminal:
```powershell
npx react-native start --reset-cache
```
Run in another:
```powershell
cd C:\IVEditor
npx react-native run-android
```

## Device checks
- Open a portrait and landscape photo; inspect canvas, header and toolbar in both themes. Try small screen / enlarged text, rotate device if supported.
- Rotate both ways, flip both ways, crop using handles, resize, undo/redo/reset. Confirm Before/After shows original vs edited media.
- Open Adjust directly; test all ten controls, auto enhance, preview, cancel and apply. Open Filters; test each preset and intensity, compare, cancel and apply.
- Open AI tools via home shortcut; ensure automatic preparation, cancel/retry and current AI actions still work. Magic Eraser UI is unchanged.
- Export JPEG and PNG; confirm gallery file and actual dimensions. Test header export scroll and Android back navigation.
- Test errors, busy states and no duplicate operations. Existing functional release regressions still need device testing, even if debug works.

## Verification performed
67 TS/TSX syntax/transpile checks; 25 pre-existing JavaScript regression scripts plus 10 new mocked photo studio checks; 15 release-audit unit tests. New mock test loads actual UI modules with stubbed React Native and image processing; it is not a render or physical-device test. Full project type checking, Android compilation, rendered UI and actual APK size are not verified here. New 22 PNG glyphs total 24,343 bytes uncompressed. No new npm/native dependencies. Keep the 35,000,000 byte release limit; verify using existing scripts after a signed build.

## Rollback
Restore the listed changed files from your last working Git commit and delete the new files only if reverting this phase. Preserve previous release fixes and premium home assets.
