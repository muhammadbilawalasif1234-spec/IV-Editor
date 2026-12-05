# I&V Editor — Phase 1 source overlay

This is an overlay for a newly initialized React Native CLI project, NOT a complete native project. It does not include android/, ios/, package.json or node_modules. Preserve the CLI-generated files and replace App.tsx with this version. Extract the archive contents into the project root, beside package.json. Android-first; iOS permissions and integration are not tested.

## Windows PowerShell setup

From the parent of the empty I&V-Editor directory:

```
npx @react-native-community/cli@latest init IVEditor --directory "I&V-Editor" --title "I&V Editor" --pm npm
cd "I&V-Editor"
npx react-native doctor
npm run android
```

Verify the stock build first. Then copy this overlay and install:

```
npm install --save-exact @react-navigation/native@7 @react-navigation/native-stack@7 react-native-screens react-native-safe-area-context react-native-image-picker react-native-video@6
npx tsc --noEmit
node scripts/test-timeline.cjs
npm start
```

In another terminal run `npm run android`. Confirm compatible versions with `npm ls` and commit package-lock.json. Do not force peer dependency installation. Check the React Navigation and react-native-screens Android setup for your installed version, including MainActivity setup if required. A video picker can return a read-only content:// URI; preview directly in Phase 1; copy to app-controlled storage before persistent projects or editing. On older Android versions, check image-picker's AndroidX activity/backported photo picker setup. For iOS, use NSPhotoLibraryUsageDescription and complete the appropriate native dependency installation before attempting a build.

## Actual functionality

Gallery selection, image preview, video playback using native controls, metadata, cancellation and error handling. The timeline domain implements trim/split/remove/replace as pure clip-list transformations. It does not render or export media; not connected to the editor UI yet. No stub editing buttons or simulated AI. The original CLI App smoke test may need native-library mocks after adding navigation and video; the supplied standalone timeline test is independent of React Native/Jest. Test UI and native builds on a real device.

## Next phases

1. App-controlled media files and native photo crop/rotate/export.
2. Native video rendering proof: Media3 Transformer trim and MP4 export; then connect timeline and add cut/merge/replace.
3. Audio mute/replacement, MP3 encoder, timed and regional blur.
4. AI enhancement and live AR SDK feasibility in parallel; integrate after core exports. No credentials or API keys in the app.

Phase 1 does not install Firebase, ads, premium, localization, or storage services. Reintroduce selectively. No version-specific native files are overwritten.
