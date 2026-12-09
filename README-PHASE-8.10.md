# IVEditor — Phase 8.10: Status, Guide & Export Experience

## Baseline and installation
This incremental overlay assumes the Phase 8.9 update and previous phases have been installed, including the luminous Home Screen assets. It was prepared from our previous source packages, not a live GitHub checkout. Commit or back up local changes first; extract into `C:\IVEditor`, merging any newer local edits. No native files, dependencies, assets, signing rules or ProGuard changes are included.

```powershell
cd C:\IVEditor
npx tsc --noEmit
node scripts/test-studio-status.cjs
node scripts/test-photo-studio-ui.cjs
node scripts/test-video-studio-ui.cjs
node scripts/test-smart-initialization.cjs
```
Stop Metro if running and restart with `npx react-native start --reset-cache`; in another terminal run `npx react-native run-android`. A native rebuild is not specifically required by this TypeScript-only update if the current native app already includes the earlier native phases.

## Changes
- Shared compact StudioStatus component supports progress, loading, success and error; only finite, nonnegative progress is shown as a percentage. Existing native progress and model bytes are the sources of truth; saving and unknown-duration work stay indeterminate.
- Photo editor shows a clear initial-load error rather than an indefinite spinner, with a retry that reopens the original media session. Saving has a distinct label and a dismissible success card containing the actual returned filename and dimensions. Existing edit history is preserved on dismiss; underlying processing/export algorithms are unchanged.
- Video editor displays a dismissible inline success card with Play saved file and Dismiss actions. Files retains recent exports. Existing cancel action is retained, including the saving-state cancellation restriction; video playback resources are released during export. AI preparation shows download progress only for custom model downloads with known bytes. ML Kit preparation remains indeterminate. Export errors still use the existing expandable error details.
- Shared model notice uses compact controls and real byte progress; ready states disappear, cancel/retry remain connected. Native permission prompts and permission checks remain unchanged; errors returned by those checks are surfaced in existing editor error pathways. No new permission screen or permission policy.
- Three-step illustrated getting-started guide uses existing premium assets, supports dark/light theme, next/previous/skip, and returns to Home when completed.

## Source verification
32/32 JavaScript regression scripts passed, including 7/7 new Studio Status checks, 23/23 Photo Studio checks, and 17/17 Video Studio checks. 15/15 Python release-audit unit tests passed. 72 TS/TSX files transpiled without syntax diagnostics. The tests use mocked platform/native services where applicable. The initial-photo retry is exercised via the UI callback mock; the real native session reopening path still needs device testing. Full project TypeScript type checking, Android compilation, real rendering, native processing and signed APK size are not verified here. No device or Android SDK was used.

## Device checklist
- Open guide; advance, go back, skip and finish in both themes.
- Import a photo; check loading and a recoverable invalid/unavailable image (do not delete originals). Try opening again.
- Export JPEG and PNG; verify filename, actual file in gallery and Continue editing; ensure existing edits remain.
- Test video and MP3 export, progress, cancel, save, playback and dismiss. Check the Files panel still lists exports.
- First-use model download with internet, cancellation, retry and offline use after setup; ML Kit progress should not claim a percentage.
- Check small screens and large fonts, including landscape video. Confirm permission denial still gives actionable error information.
- Before final handover, build a signed ARM64 APK with existing signing credentials and run compression/release audits to verify <=35,000,000 bytes. No new APK was built for this update.

## Rollback
Restore the previous committed version of the modified files and remove the two new files if needed. The native engines and release configuration are not modified.

## Files
- `scripts/test-photo-studio-ui.cjs`
- `scripts/test-studio-status.cjs`
- `scripts/test-video-studio-ui.cjs`
- `src/app-kit/components/StudioStatus.tsx`
- `src/app/screens/StudioGuideScreen.tsx`
- `src/core/ai/ModelPreparationNotice.tsx`
- `src/features/photo-editor/PhotoEditorScreen.tsx`
- `src/features/photo-editor/hooks/usePhotoEditor.ts`
- `src/features/video-editor/VideoEditorScreen.tsx`
