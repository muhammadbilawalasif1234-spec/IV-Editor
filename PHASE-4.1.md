# IVEditor Phase 4.1 — offline AI 3x super-resolution

Source overlay based on Phase 2.3 photo source; Phase 3.6 video files and the working MP3 hotfix are NOT replaced. Back up local changes and review git diff. This is Android-only CPU neural inference, not a cloud service or a general-purpose generative restoration model.

## Installation (PowerShell)
1. Extract ZIP into C:\IVEditor. Replace only IVImageProcessorModule.kt, PhotoEditorScreen.tsx, photoOperations.ts; other files are new.
2. Add `implementation("com.microsoft.onnxruntime:onnxruntime-android:1.22.0")` inside android/app/build.gradle dependencies, retaining the existing React Native, Media3 and FFmpeg dependencies.
3. From C:\IVEditor run `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-ai-model.ps1`. The script downloads the official model and verifies its publisher SHA256. Execution-policy bypass is process-scoped; inspect the script before running. The binary is not in the ZIP because outbound model download was unavailable in the authoring environment.
4. Verify `Test-Path .\android\app\src\main\assets\models\super-resolution-10.onnx` is True. If script fails, use https://huggingface.co/onnxmodelzoo/super-resolution-10/blob/main/super-resolution-10.onnx to download manually to the same path, then verify `Get-FileHash .\android\app\src\main\assets\models\super-resolution-10.onnx -Algorithm SHA256` matches `85f36ff88cc504a24af5e0602148bc56a8aa09a58eca8c0da2756f3e8186035e`.
5. `npx tsc --noEmit`; `node scripts/test-ai-upscale.cjs` (8 tests). Existing scripts test-photo-operations.cjs, test-visual-crop.cjs, test-photo-adjustments.cjs, test-photo-filters.cjs passed locally. Optional Kotlin CLI test: `kotlinc android/app/src/main/java/com/iveditor/media/AiTileMath.kt scripts/AiTileMathTest.kt -include-runtime -d ai-test.jar` then `java -jar ai-test.jar` (14 assertions/test cases). Do not commit the jar.
6. `cd android`; ` .\gradlew.bat :app:dependencyInsight --dependency onnxruntime-android --configuration debugRuntimeClasspath`; ` .\gradlew.bat :app:compileDebugKotlin`; `cd ..`. No Codegen changes. No clean unless specifically needed. Do not use pickFirst on C++ libs blindly if a duplicate-library failure appears.
7. Stop previous Metro, start `npm start -- --reset-cache` in one terminal, `npx react-native run-android` in another.
8. Import test-assets/ai-upscale-test-320x240.png, tap AI upscale 3x. Expected 960x720. Test original comparison, undo, redo, crop after AI, JPEG/PNG export, reopen exported file, and airplane mode. Test a normal low-resolution photo against a normal resize at the same output dimensions. Check video trim and MP3 still work.

## Design and limitations
Input 1–640 px per side; output 3x per dimension. The 640 cap is intentional for a CPU-first prototype; larger photos must be cropped or resized manually first. No automatic downsampling. The model is run in 224x224 luminance tiles with 16-pixel context on each side and 192-pixel core; edge padding clamps to image bounds. The native algorithm reconstructs output luminance with interpolated chroma/alpha (bilinear Android scaling rather than the model card's bicubic reference). Output is stored as an ordinary history operation so repeated render/export re-runs inference. No live progress percentage or cancellation yet; existing busy spinner is shown. Model does not perform semantic face restoration, denoising or object removal. Artifacts and tile seams are possible. Transparent edge quality needs device verification. No GPU provider is configured. New dependency may increase APK size and interact with existing native libraries; actual ABI, R8 and 16 KB compatibility must be verified before release. For R8, follow official ONNX runtime Android keep-rule guidance. Neither the runtime AAR nor the model could be downloaded here, so native inference and Android compilation have not been verified. All logic tests are distinct from model quality validation.

## Sources / attribution
ONNX Model Zoo super-resolution-10, Apache-2.0 model card: https://huggingface.co/onnxmodelzoo/super-resolution-10
Model SHA256: https://huggingface.co/onnxmodelzoo/super-resolution-10/blob/main/super-resolution-10.onnx
ONNX Runtime Java: https://onnxruntime.ai/docs/get-started/with-java
Android build and R8 guidance: https://onnxruntime.ai/docs/build/android.html
Runtime source: https://github.com/microsoft/onnxruntime (MIT). Review and retain applicable licenses/notices and dependency security before distributing.
