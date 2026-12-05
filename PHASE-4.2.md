# IVEditor — Phase 4.2: AI background removal

Android-first source overlay for the verified Phase 4.1 photo editor. No Gradle, npm, manifest, registration or Codegen method signature changes. Keep `com.microsoft.onnxruntime:onnxruntime-android:1.22.0`, Media3 and the working FFmpeg dependency. Preserve the existing super-resolution model.

## Install (PowerShell)

1. Ensure Git working tree is clean. Extract this ZIP at `C:\IVEditor`, preserving paths. Review `git diff` before building. Five existing source files are replaced: `IVImageProcessorModule.kt`, `PhotoEditorScreen.tsx`, `photoOperations.ts`, `ImageProcessor.ts`, `usePhotoEditor.ts`. Two new native helpers and a new domain file are added.
2. Run `cd C:\IVEditor` and `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-background-model.ps1`.
3. Verify `Test-Path .\android\app\src\main\assets\models\u2netp.onnx` and `Get-FileHash .\android\app\src\main\assets\models\u2netp.onnx -Algorithm MD5`. Expected MD5: `8e83ca70e441ab06c318d82300c84806` (published by rembg; consistency check, not a cryptographic signature). Model not included; its host was not reachable in the preparation environment. Download source: https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx . Do not install mismatched bytes.
4. Run `npx tsc --noEmit`, `node scripts/test-background-removal.cjs`, `node scripts/test-ai-upscale.cjs`, `node scripts/test-photo-operations.cjs`, `node scripts/test-visual-crop.cjs`, `node scripts/test-photo-adjustments.cjs`, `node scripts/test-photo-filters.cjs`.
5. `cd android` then `.\gradlew.bat :app:compileDebugKotlin`, then `cd ..`.
6. Start Metro `npm start -- --reset-cache` and, in another terminal, `npx react-native run-android`. Native rebuild required to package the model and Kotlin changes. No manual Codegen regeneration needed because signatures unchanged.

## Usage and acceptance tests

- Open a JPEG/PNG photo with one distinct subject (person, animal or product) and a contrasting background. Press Remove background (PNG). Wait for native processing. Save as PNG and inspect transparency with a viewer that displays alpha. JPEG intentionally flattens onto white.
- Undo to the pre-removal state. Select a color preset and press Replace with selected color. Export JPEG or PNG. Check the foreground, dimensions and selected background.
- Undo again, press Choose background photo and select a JPEG/PNG. The background fills the canvas with a centered crop, preserving aspect ratio. Cancel the picker and verify no edit is applied. Verify undo/redo and export use the same selected photo. Repeat with a portrait and landscape background.
- Test offline with airplane mode. Test crop/rotate/filter after removal and AI upscale before removal on a small photo. Verify earlier AI upscale and video/MP3 features.
- If model missing, run installer and rebuild. If model/native runtime error appears, collect `adb logcat -d | Select-String 'IVAiBackground|ONNX|UnsatisfiedLinkError|IMAGE_PROCESSING'` after reproducing the issue.

## Architecture

U2NETP ONNX input: float32 NCHW `[1,3,320,320]`; first output foreground mask `[1,1,320,320]`. RGB preprocessing follows rembg's mean/std and maximum-value normalization, with existing transparent pixels composited onto white for inference. Output min-max normalized, bilinearly sampled to original dimensions and multiplied by original alpha. Color or photo replacement composites the foreground onto an opaque background. Inference and file IO use the existing single photo worker. Backgrounds are session-private files and retained for history; no new native methods, stage request is carried in the existing renderPreview JSON protocol. No network inference.

## Scope and limits

This is a lightweight salient foreground model, not precise hair matting or multi-object selection. A uniform mask is rejected; complex backgrounds, small objects and hair may be imperfect. Output geometry unchanged, maximum 12 MP/8192 px as before; both source photos and backgrounds limited to static JPEG/PNG and 64 MiB per file. Eight imported backgrounds and 256 MiB aggregate per session; imports retained until session closes, including failed edit attempts after successful staging. Reopen to reset cache. Undo before trying another backdrop, because applying the operation again segments the current image. No persistent draft, mask brush, live preview, progress percentage or cancellation. AI inference re-runs on replay/export, can be slow and use significant memory.

## Verification performed

10 new TypeScript operation tests, 13 pure Kotlin math tests and 57 existing photo regression tests passed (80 total). Five TS/TSX syntax transpilation checks passed. Full RN typecheck, Android compilation, actual model inference, output quality and physical-device acceptance tests not run here. Source overlays used, not live GitHub checkout.

## Model provenance / release review

U²-Net: Xuebin Qin et al., https://github.com/xuebinqin/U-2-Net (repository Apache-2.0). ONNX distribution and preprocessing/checksum: https://github.com/danielgatis/rembg/blob/main/rembg/sessions/u2netp.py (rembg MIT). The model weights are separately downloaded; review weight-specific licensing and include applicable notices before distributing your app/model. No model bytes included in this ZIP.
