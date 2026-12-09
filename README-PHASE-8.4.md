# IVEditor Phase 8.4 — AI Photo Studio

## Baseline and scope
Apply after Phase 8.3 Compact Photo Studio and Phase 8.2 Luminous Home. This overlay was developed against the previous delivered source packages, not a live GitHub checkout. It contains two modified UI source files, one new photo-only model notice and an updated regression script. No native, engine, navigation, asset, dependency, signing or ProGuard changes.

## UI changes
- Four selectable AI workspaces: Enhance, Remove BG, Replace BG, Eraser. Only the active tool's controls render; the main image canvas remains outside the scroll view. Existing Home shortcuts initialize the corresponding tool.
- Selecting an AI tool prepares the model, but actual inference requires an explicit action. Existing native checks, preparation coordination, undo/redo, errors and retry paths remain in place.
- AI enhancement retains the 640 px maximum input side and 3× output; object removal retains the 64–1024 px per-side restriction.
- Background replacement has a horizontal color palette and separate color/photo actions. Transparent removal still selects PNG export. Undo before trying another replacement.
- Magic Eraser now uses the premium theme, a fixed image canvas, pinned Remove button and compact independently scrolling controls (28% maximum height). Brush sizes, restore, undo, clear and original mask logic remain unchanged. The Remove button requires a valid nonempty selection and awaits existing model preparation after submission.
- Photo-only model notice retains real download percentage, cancellation, retry and mobile-data warning. Shared video/settings progress UI is unchanged. A non-interactive processing badge remains visible on the image during processing.

## Install (PowerShell)
Commit or back up local changes, stop Metro, then extract the ZIP into C:\IVEditor. Merge instead of replacing if you have newer local edits to the included files.

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-photo-studio-ui.cjs
node scripts/test-background-removal.cjs
node scripts/test-object-removal.cjs
node scripts/test-smart-initialization.cjs
npx react-native start --reset-cache
```
In another terminal:
```powershell
cd C:\IVEditor
npx react-native run-android
```

## Verification performed
- 26/26 JavaScript regression scripts passed, including 21/21 mocked Photo Studio checks (4 added).
- 68/68 TS/TSX files transpiled without syntax errors. This is not full TypeScript checking.
- 15/15 release-audit unit tests passed (not an audit of a new APK).
- No Android SDK/device build or full React Native typecheck was performed here. Actual rendering, AI model downloads, inference and release size require local verification.

## Device checklist
Test each of the four AI tabs from the editor and Home shortcuts. Ensure the image remains visible while scrolling, and switching tools does not apply a change. Test automatic preparation, cancelling and retrying downloads, 3× enhancement, transparent removal and PNG export, solid color and custom photo replacement, Magic Eraser strokes (including restore/undo/clear and Remove), before/after, undo/redo, dark/light mode, narrow screens and large system text. Verify release APK functionality and <=35,000,000 bytes using existing scripts before delivery.
