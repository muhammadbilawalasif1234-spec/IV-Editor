# Phase 8.2 dashboard initialization hotfix

The reported HomeScreen.tsx:95:427 failure corresponds to `Radii.control` being read while `Radii` is undefined. The subsequent HomeScreen export error is likely cascading. The distributed Phase 8.1 package has the correct token, so the exact reason for the local mismatch (incomplete overlay, stale Metro module state or other local changes) has not been established.

This overlay changes HomeScreen to import the tokens, shared UI components and theme hook directly from their defining files. It also includes the unchanged matching Phase 8.1 barrel exports, visual tokens, colors, StudioUI and PrimaryButton to restore compatibility. No navigation actions, AI logic, native modules, Gradle settings or ProGuard configuration are changed. Apply on top of the complete Phase 8.2 package; icons and all other Phase 8.2 files must already exist. Back up or merge any newer local modifications to the six included source files.

1. Stop Metro (Ctrl+C) and close the app on the phone. Extract this ZIP into C:\IVEditor, keeping folder structure and accepting replacements after backup.
2. In a PowerShell terminal at C:\IVEditor:
   ```powershell
   npx tsc --noEmit
   node scripts/test-dashboard-initialization.cjs
   node scripts/test-home-dashboard.cjs
   node scripts/test-redesign-foundation.cjs
   node scripts/test-smart-initialization.cjs
   npx react-native start --reset-cache
   ```
3. In another PowerShell terminal at C:\IVEditor, run `npx react-native run-android` (or reload the installed debug app connected to this Metro server).
4. Verify Home, AI Tools, all picker routes, Settings and both appearances. If errors remain, provide the current HomeScreen.tsx, app-kit/index.ts, app-kit/theme/visualTokens.ts and complete TypeScript error or Metro stack trace.

Verification in source reconstruction: dashboard initialization smoke test passed using the actual TS/TSX modules with mocked platform dependencies; home dashboard 24/24, foundation 39/39, smart initialization 17/17. Not a full React Native build or device test.
