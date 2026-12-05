# IVEditor Phase 2.1 — interactive crop

This overlay assumes the working Phase 2 PhotoEngine source is installed. It changes the crop UI only. Do not replace your working Kotlin registration or package.json.

1. Back up `src/features/photo-editor/PhotoEditorScreen.tsx`. Extract this ZIP into `C:\IVEditor`, preserving directories. Replace only that screen; the other source files are new. If you customized the screen after Phase 2, merge its changes instead.
2. In PowerShell at the project root run `npx tsc --noEmit`, then `node scripts/test-visual-crop.cjs`, then `node scripts/test-photo-operations.cjs`.
3. With the existing native app installed and Metro running, reload the app. If Metro is not running, use `npm start`. No native rebuild is required for this JS-only update. Use `npm start -- --reset-cache` only if Metro does not pick up the new files.
4. Import a photo and tap Crop image. The initial selection is the full image. Drag corners or sides inward to resize, then drag the interior to move. Reset restores the full selection. Cancel does not add an edit. Apply crop invokes the existing native engine and updates the edited preview. A full-image selection is a no-op. Save to gallery uses the existing JPEG/PNG exporter.

## Manual verification
- Import the existing 800x600 test PNG. Drag the lower-right handle to the center of the image, leaving the upper-left corner fixed. The selection should be approximately 400x300; the displayed pixel dimensions update as you drag. Apply and verify the red quadrant and resulting dimensions; exact dimensions depend on finger placement.
- Move the crop selection, drag each corner and edge, and try dragging past image bounds. Try portrait and landscape images. Rotate first and then crop; coordinates refer to the current processed image. Confirm undo, redo, reset, JPEG and PNG export, Android Back/Cancel, and device rotation.
- The selection uses normalized coordinates, an image-fit frame, a roughly 48-point minimum for comfortable touch interaction (subject to available display size), and rounds to valid image pixels. There is no pinch zoom or fixed aspect-ratio mode yet. Very small crops on large images are limited by the on-screen touch minimum. Native limits remain unchanged.

## Verification performed in the preparation environment
17 independent crop geometry/history tests passed using TypeScript 5.8.3. TS/TSX syntax transpilation passed. Full React Native type checking and touch interaction on Android have not been run here; verify locally with your actual RN 0.88.1 project. The existing native engine is unchanged. The scripts require the Phase 2 domain/photoOperations.ts and installed TypeScript. 
