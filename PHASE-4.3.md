# IVEditor Phase 4.3 — AI Object Removal

This Android-only source overlay builds on Phase 4.2. It adds a brush-based mask editor and real MI-GAN ONNX inpainting, reusing the existing native photo module and ONNX Runtime 1.22.0. No new npm/Gradle dependencies or Codegen methods. The model is not included; the download script uses the official author repository and validates its SHA-256.

## Install (Windows PowerShell)

1. Ensure your Phase 4.2 work is committed; extract this ZIP into C:\IVEditor. Review any local customization before replacing these 3 existing files: IVImageProcessorModule.kt, PhotoEditorScreen.tsx, photoOperations.ts. All other files are new.
2. From the project root:

```powershell
cd C:\IVEditor
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-object-model.ps1
Test-Path .\android\app\src\main\assets\models\migan_pipeline_v2.onnx
npx tsc --noEmit
node scripts/test-object-removal.cjs
node scripts/test-background-removal.cjs
node scripts/test-ai-upscale.cjs
node scripts/test-photo-operations.cjs
node scripts/test-visual-crop.cjs
node scripts/test-photo-adjustments.cjs
node scripts/test-photo-filters.cjs
cd android
.\gradlew.bat :app:compileDebugKotlin
cd ..
```

3. Stop existing Metro process, restart `npm start -- --reset-cache` in terminal 1, and `npx react-native run-android` in terminal 2. Native rebuild required; no clean or Codegen regeneration needed unless a specific failure indicates otherwise.
4. If the download fails, download https://huggingface.co/andraniksargsyan/migan/resolve/406830d0fa60666da0071c342ad2fbc8f30c5c64/migan_pipeline_v2.onnx manually into android/app/src/main/assets/models/. Verify `Get-FileHash ... -Algorithm SHA256` returns `6f1f3530a1a2324b19752018ce756088b07973cda8d7d890034ace5c8a48c40b`. Keep both previous models. The file is about 28.1 MB.

## Use and verify

Open a 64–1024 px-per-side photo (crop/resize larger photos first). Press AI Magic Eraser. Paint over the unwanted object including its shadow. Use small/medium/large brushes, Restore (unselect), Undo stroke or Clear. Press Remove selected object (AI). The native result becomes one editing history operation. Compare with original, undo/redo, crop or filter afterward, export PNG or JPEG. Test offline. Use the included synthetic 640x480 test fixture and a real photo; AI quality is not guaranteed on either. Export PNG for comparison without JPEG re-encoding. Check that the unselected part of an opaque image stays unchanged and dimensions stay 640x480. Test portrait and landscape, edge strokes, multiple strokes, restore, cancel, no selection and mostly selected masks. A model error must not commit history or overwrite the source.

## Implementation and limits

The mask is a proportional raster with longest grid side 96 cells, serialized as a string of 0/1 values with image and grid dimensions; native validation rejects mismatched dimensions, empty masks and masks covering >85% of the grid. A stroke uses continuous line-segment distance to fill the mask, rather than separated dots. Model receives UINT8 NCHW RGB and mask (0 fill, 255 keep); output is composited only inside selection. Original alpha is retained. Model handles its internal resize; existing photo engine performs export. Current coarse selection, CPU processing, 64–1024 size range and at most 30 selection undo checkpoints are deliberate first-version limits. No zoom, automatic detection, feathering or AI cancellation. Native inference runs again during history replay and export; output can vary if model operators are stochastic. Model quality may be poor for large holes or complicated backgrounds. Avoid full image selection. Processing time and RAM need physical-device testing.

Model provenance: https://github.com/Picsart-AI-Research/MI-GAN and https://huggingface.co/andraniksargsyan/migan. Authors state MIT for model weights; review upstream license, training/teacher-model concerns (https://github.com/Picsart-AI-Research/MI-GAN/issues/25) and retain notices before distribution. For development, install the model locally; consider a model download step in CI rather than committing binaries to Git.

## Verified in development environment

10 new TypeScript brush/operation tests, 10 Kotlin mask tests, and 67 previous TypeScript photo regression tests passed (87 total). Four TS/TSX files passed syntax transpilation. Not verified: full React Native typecheck, Android native compilation, model download (DNS blocked), actual model inference and physical-device UI/export. Based on Phase 4.2 ZIP, not a checkout of latest GitHub branch.
