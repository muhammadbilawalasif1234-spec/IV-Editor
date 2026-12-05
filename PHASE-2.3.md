# IVEditor Phase 2.3 — Native photo filters

Requires the working Phase 2.2 Android project. This ZIP is a source overlay, not a complete React Native project. It was built from the previous supplied source packages, not a checkout of your GitHub repository. Review your local changes before replacing files.

## Install
1. Keep your current Git checkpoint. Extract the ZIP into `C:\IVEditor` with directory structure preserved.
2. Four existing files are replaced: `IVImageProcessorModule.kt`, `PhotoEditorScreen.tsx`, `domain/photoOperations.ts`, `services/ImageProcessor.ts`. All other existing files remain unchanged. New files: `PhotoFilters.kt`, `domain/filters.ts`, `components/PhotoFiltersModal.tsx`, two test scripts and this guide.
3. Run `npx tsc --noEmit` and `node scripts/test-photo-filters.cjs` from the project root.
4. Run the regression scripts: `node scripts/test-photo-adjustments.cjs`, `node scripts/test-photo-operations.cjs`, `node scripts/test-visual-crop.cjs`, `node scripts/test-timeline.cjs`.
5. `cd android`; `.\gradlew.bat :app:compileDebugKotlin`; `cd ..`.
6. Start Metro (`npm start -- --reset-cache`) in one terminal; run `npx react-native run-android` in another. A native rebuild is required. No additional packages, Codegen changes, Gradle cleanup or module re-registration are needed for this update.

## Usage
Import a JPEG or PNG. Open Photo filters, choose a preset, adjust intensity from 0–100, release slider to update the native preview, compare before/after, and apply. One applied filter is one undo operation. Cancel does not commit changes. Original and zero intensity do not create history. Multiple filters can be stacked by reopening the tool. Original inside the filter modal means the current image before the new filter, not removal of previous committed filters. Undo the previous filter or reset the editor to remove committed effects. Export JPEG or PNG as usual.

## Verification
Try grayscale at 100 (R=G=B), sepia, warm and cool, intensity 0/50/100, switching between presets, cancellation, undo/redo, crop and adjustments before/after a filter, JPEG and PNG export, PNG alpha, airplane mode. Verify exported file dimensions and actual colors in the gallery.

Local tests passed: 10 TypeScript filter tests, 13 JVM filter pixel tests, 47 existing TypeScript regression tests and 16 JVM adjustment tests (86 total). Five changed/new TypeScript source files passed syntax transpilation. Pure JVM tests do not validate Android Bitmap behavior or native integration. Full React Native typechecking, Gradle compilation and device tests are required locally.

## Limits
13 custom matrix-based color looks plus Original; no licensed Snapchat filters, LUT imports, AR, live camera lenses or AI. The preset selector uses text labels and a single actual processed preview (no thumbnail strip yet). Preview resolution remains at most 1024px on the longest side and refreshes on slider release; apply/export renders the full edited resolution. Existing 12MP, 8192-pixel-side, 64MiB source and 40-operation limits are unchanged. No new npm dependencies or native method signatures.
