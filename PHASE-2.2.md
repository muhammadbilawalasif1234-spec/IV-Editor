# IVEditor — Phase 2.2: Photo adjustments and enhancement

Source overlay for the working Phase 2.1 visual crop release. Assumes that the previous native image module is registered and already works. It does not change MainApplication.kt, IVImageProcessorPackage.kt, the TurboModule spec, package.json, the manifest, Gradle files, visual crop, media picker, or video playback.

## Install on Windows (PowerShell)

1. Confirm your Phase 2.1 commit is saved (`git status`). Extract the ZIP into `C:\IVEditor`, maintaining directories. If your current files differ from the supplied Phase 2.1 versions, review the diff and merge instead of blindly overwriting. Four existing files change; the others are new.
2. Run `npx tsc --noEmit` from the project root. Run `node scripts/test-photo-adjustments.cjs`, `node scripts/test-photo-operations.cjs`, and `node scripts/test-visual-crop.cjs`. The previous timeline test may also be run. No npm installation or Codegen schema change is needed.
3. Compile the native update: `cd android`, `./gradlew.bat :app:compileDebugKotlin`, `cd ..`. If it fails, send the full first error. Do not change working native registration or dependencies.
4. Start Metro (`npm start -- --reset-cache`) and run `npx react-native run-android` in a second terminal. Native Kotlin code changed, so reinstallation is mandatory; a Metro reload alone is insufficient. Incremental build is sufficient initially.
5. Open a JPEG/PNG image. Tap **Adjust / Enhance photo**. Select a tool, drag the slider (or use +/- for five-point steps), release to render a temporary preview. Choose additional tools, compare before/after, or apply Auto enhance. Apply adjustments commits the entire set as one history operation, Cancel discards the draft, Reset clears the draft only. Main editor Undo/Redo/Reset remain available. Save to gallery as JPEG or PNG to verify actual file output.

## Implementation

- `adjustments.ts`: tool ranges, neutral values, preset, validation and slider mapping.
- `photoOperations.ts`: new `{type:'adjust', values:...}` operation; original history model unchanged.
- `ImageProcessor.ts`: draft request uses the existing native `renderPreview` method with a JSON object envelope. No new native interface or Codegen requirements.
- `PhotoAdjustmentsModal.tsx` and `AdjustmentSlider.tsx`: full-screen preview, touch control, compare, apply, cancel, reset and retry. Only one preview request at a time; slider value updates during the gesture; native rendering occurs on release. This avoids a growing queue of full-resolution native renders.
- `IVImageProcessorModule.kt`: renders drafts from the last committed image, separate from committed preview files. Drafts capped at 1024px longest edge, with up to two draft files kept per session. The original image + ordered editing operations are replayed at full resolution on apply/export. The existing 12MP/8192px/64MiB/40-operation limits remain.
- `PhotoAdjustments.kt`: pure Kotlin tone, saturation, warmth, tint, vignette and four-neighbor sharpening algorithms. Uses row buffers, preserves alpha and clamps channels. The automatic preset is fixed, not adaptive or AI. Exposure is a display-space approximation; not RAW processing. Sharpness detail and fine resampling may differ at draft resolution vs full export.

## Device acceptance tests

Reset the main editor between independent cases. Use the previous `test-assets/photo-check-800x600.png` or a real midtone photo with shadows, highlights and fine detail.

| Test | Expected |
|---|---|
| Brightness +60 / -60 | Lighter / darker pixels |
| Contrast +50 | More separation of bright and dark areas |
| Saturation -100 | Grayscale pixels (including gallery PNG) |
| Exposure +50 / -50 | Brighten / darken |
| Warmth +70 / -70 | Warmer / cooler colors |
| Tint +60 / -60 | More magenta / green |
| Highlights -60 | Bright areas reduced more than dark areas |
| Shadows +60 | Dark areas lifted more than highlights |
| Sharpness +80 | More edge detail; inspect exported full-resolution image |
| Vignette +80 | Darker corners with comparatively unchanged center |
| Auto enhance | Multiple modest changes applied together; edit any slider afterward |
| Before/after | Switches between current pre-adjustment image and draft |
| Cancel / modal reset | Does not add editing history |
| Apply + undo + redo | One new history operation; undo restores prior state; redo reapplies it |
| Rotate/crop then adjust | Coordinates and image dimensions retained |
| Adjust then crop | Correct selected adjusted region |
| Save JPEG/PNG | Real changed image saved in Pictures/IVEditor; dimensions preserved |
| Transparent PNG | Alpha preserved (JPEG remains white-flattened as before) |
| Airplane mode | All tools work without internet |

## Verification performed

Independent TypeScript tests using TypeScript 5.8.3: 10 adjustment tests, 12 previous photo history tests, 17 visual crop tests (including 2,000 generated drag calculations), and 8 previous timeline tests. Pure Kotlin/JVM tests using Kotlin 1.9.0: 16 pixel-math tests. Total 63 independent checks. The native pixel tests compile only the platform-independent `PhotoAdjustments.kt`, not the Android module. The test file is included for reference; if a standalone Kotlin compiler is available, run `kotlinc android/app/src/main/java/com/iveditor/media/PhotoAdjustments.kt scripts/PhotoAdjustmentsTest.kt -include-runtime -d photo-adjust-tests.jar` then `java -jar photo-adjust-tests.jar`. No need to install Kotlin separately for normal Android integration.

Full React Native type-checking against the user's installed dependencies, Android native compilation, module runtime, gesture behavior, image decoder/encoder output, performance and gallery export on a device have NOT been verified in this environment. Test locally before committing this phase. The previous GitHub commit was not fetched or modified; this overlay was prepared from the earlier provided ZIPs.
