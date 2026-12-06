# IVEditor Phase 4.7 — AI video generation (USB developer prototype)

Based on delivered Phase 4.6 overlays, not a checkout of your GitHub repo. Five existing files are replaced: HomeScreen, RootNavigator, navigation/types, NativeIVVideoProcessor spec, and IVVideoProcessorModule. Review Git diff before merging. No npm or Gradle dependency changes. The new screen is debug-only; the Android download method also checks the application debuggable flag. All offline tools remain unchanged.

## Architecture

Android app (USB adb reverse, 127.0.0.1:8787) → local Node 22+ server → Google Gemini Interactions API → server job state / in-memory MP4 → authenticated video preview or native gallery copy. API key only in backend environment. The server is intentionally bound to IPv4 loopback; do not expose it on a public interface or use a tunnel to the internet. Each launch prints a random 64-hex-character bearer token; enter that token, not your API key, into the app. The local transport is cleartext only over the USB development tunnel; release builds hide the feature. Use your device only. A production deployment needs HTTPS, user authentication, per-user authorization, durable queue and storage, billing/credit enforcement, consent, privacy controls, and abuse prevention. Do not deploy this prototype unchanged.

Model `gemini-omni-1.2-flash`; REST endpoint `/v1beta/interactions`; supported app settings: 3/5/8 seconds, 16:9/9:16, 360p/720p, one optional JPEG/PNG (max 3 MiB after resize). 5–1000 character prompt. Actual provider availability depends on your region/account/billing; no live API request was made here. Google documentation: https://aistudio.google.com/docs/omni ; pricing: https://aistudio.google.com/docs/pricing . The adapter reads the documented model_output steps array, inline base64 MP4. One paid POST per accepted job, no automatic retry; GET polling only when provider reports an active status. Provider may reject inputs or fail. Model output is AI generated and may have errors. Only upload images you have permission to send.

## 1. Install the source

Extract ZIP into C:\IVEditor. Keep all working dependencies, models, manifest and registration. Run from PowerShell:

```
cd C:\IVEditor
node --test server/ai-video/test.cjs
npx tsc --noEmit
cd android
.\gradlew.bat :app:generateCodegenArtifactsFromSchema
Select-String -Path '.\app\build\generated\source\codegen\java\com\iveditor\media\NativeIVVideoProcessorSpec.java' -Pattern 'saveGeneratedVideo'
.\gradlew.bat :app:compileDebugKotlin
cd ..
```

Start Metro (`npm start -- --reset-cache`) and install (`npx react-native run-android`) in separate terminals. Then connect the phone via USB with debugging enabled and execute `adb reverse tcp:8787 tcp:8787`. Check `adb reverse --list`. If multiple devices are attached, specify the correct serial with `adb -s SERIAL reverse tcp:8787 tcp:8787`.

The existing debug build normally allows localhost HTTP for Metro. If you see `CLEARTEXT communication ... not permitted`, inspect the merged debug manifest. Only in `android/app/src/debug/AndroidManifest.xml`, merge `android:usesCleartextTraffic="true"` into its application element (and use tools:replace="android:usesCleartextTraffic" if the merger requires it; declare xmlns:tools="http://schemas.android.com/tools"). Keep release cleartext disabled, do not overwrite unrelated debug settings. Rebuild debug.

## 2. No-cost integration test first

Open a separate PowerShell terminal:

```
cd C:\IVEditor
$env:IV_TEST_FIXTURE = (Resolve-Path '.\test-assets\ai-generation-fixture-3s.mp4').Path
node server/ai-video/server.cjs
```

Server prints FIXTURE TEST MODE and a random USB development token. Keep server running. Open app → Generate AI video → enter printed token → type any valid prompt → Generate video → confirm. Job should become ready and be visibly marked TEST FIXTURE. This returns a prerecorded test pattern with sound, not AI-generated output; settings do not change fixture. Test Play preview, Save MP4 to gallery, Open in video editor, then trim or convert to MP3. Native save validates content type, declared byte length (up to 64 MiB), received length and presence of a video track; uses existing Movies/IVEditor publishing.

## 3. Real generation (paid)

Only after no-cost test passes. Obtain your own key from https://aistudio.google.com/apikey and enable paid access for the associated project. Verify model availability and pricing in your account. Stop fixture server (Ctrl+C); in its PowerShell terminal:

```
Remove-Item Env:IV_TEST_FIXTURE -ErrorAction SilentlyContinue
$env:GEMINI_API_KEY = Read-Host 'Enter your Gemini API key (not saved in command history)'
node server/ai-video/server.cjs
```

Input the NEW local token printed by the server. For the first paid test select 3s / 360p / 16:9; prompt: A small paper boat drifts along a clear stream, gentle camera movement, natural ambient water sounds. Confirm estimated charge. Wait for status Ready; preview, save, and open in editor. For image-to-video, choose a permitted image and describe desired motion before submitting a second job.

Estimated video output-only price per provider docs: $0.023/sec (360p) and ~$0.07/sec (720p). A 3s 360p job is about $0.07, 8s 720p about $0.56, plus input/other applicable charges. Verify actual billing. Server caps accepted live submissions at three per UTC day, counting failures too, using server/ai-video/.quota.json. This is a local submission guard, not a provider spending guarantee. Do not delete or bypass ledger. Fixture uses a separate ledger. No payment or API requests were made in this environment.

## 4. Job behavior and limits

Latest job only; memory-only video, disappears on restart or next accepted submission. Recover latest job if connection fails or you leave screen (same server and token). A server restart loses job state, but does not cancel a provider request or reset the local quota. No provider cancellation/refund guarantee. Never automatically submit again if response is ambiguous. Save finished output before starting another job. Native download uses only fixed loopback URL, bearer auth and no redirects. The app can preview over the local server; if remote preview fails, save first and play local URI. File size max 64 MiB. No production credentials, public API exposure, user accounts or background notification support in this prototype. Use one device/server session.

## 5. Verification

- New Node tests: 9/9 (validation, exact REST payload, response parsing, authentication, running guard, polling/status, HTTP range download, local quota, no automatic POST retry).
- Real test MP4 streamed byte-for-byte through the HTTP server; ffprobe verified 3s, 640x360, 24fps, H.264 + AAC.
- 192 prior independent TypeScript logic checks passed on the assembled Phase 4.6 source; five updated TS/TSX files passed syntax transpilation.
- Not verified: full RN typecheck, Android build, device cleartext/USB/preview/save behavior, real provider API requests, generated quality or billing. No paid provider key available here.

## 6. Git

Review `git diff` and `git status`. Never commit API keys, session tokens or private generated images/videos. Server .gitignore excludes quota and .env files. After successful device tests, `git add .`, `git commit -m "Complete Phase 4.7 AI video generation developer integration"`, `git push`. Remove key from the PowerShell session after stopping server: `Remove-Item Env:GEMINI_API_KEY`.
