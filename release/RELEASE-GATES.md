# Release gates — all initially unchecked

- [ ] Team owner approves app name, package ID, versionCode and upload key custody.
- [ ] Actual merged release manifest: no debug, no cleartext, no unwanted broad media or advertising permissions; only intended launcher/activity exports and provider URI grants. Camera/mic optional at runtime; verify camera/mic hardware features are not unnecessarily required.
- [ ] All actual resolved SDK/native and model redistribution rights verified; include required notices. Check FFmpeg fork build options, LGPL/GPL obligations, source availability and codec/patent issues. Check ONNX Model Zoo super-resolution, U2NetP weights and MI-GAN weights/upstream training model terms separately; no license approval is implied by model downloads.
- [ ] Signed APK and AAB audited, upload certificate confirmed, Play App Signing configured. No debug key, API key, local secrets or keystore in Git.
- [ ] Inspect all 64-bit native libraries for 16 KB ELF alignment; verify bundletool PAGE_ALIGNMENT_16K and generated APKs. Run on real or emulator 16 KB device; test FFmpeg, ONNX, ML Kit and RN/Hermes. Fix offending dependencies before publishing.
- [ ] Check device-specific compressed download sizes in Play Console. No assumptions from ZIP size alone.
- [ ] Fresh release install runs without Metro or USB server. Text/image-to-video development route hidden; local AI and AR remain accessible.
- [ ] Verify photo editing, transparency, all video edits, audio/MP3, AI tools, AR photo/video, permissions denied/regranted, offline inference after setup, lifecycle, low storage, cancellation, smaller screens, dark/light themes. Test Android 7–9 if advertised, Android 10+, API 36 and 16 KB device.
- [ ] Confirm ML Kit data handling and inspect actual dependency tree, SDK disclosures and traffic; do not mark no data collected solely because media inference is local. Complete Data safety and content rating, target audience, app access, no ads declaration (after verifying actual build).
- [ ] Publish approved policy on public HTTPS URL, set src/app/config/releaseInfo.ts and rebuild. Verify link in Settings and Play listing. Complete draft operator/contact/date/retention/user rights.
- [ ] Verify no secrets previously committed; rotate any exposed credential, coordinate history remediation if necessary. Do not upload developer-only backend or test fixtures to Play.
- [ ] Actual screenshots and final app icon/feature graphic approved. Internal test via Play Console, resolve pre-launch report, then closed testing if applicable; no public production rollout until all gates pass.

Official references:
- Target API: https://developer.android.com/google/play/requirements/target-sdk
- Signing: https://developer.android.com/studio/publish/app-signing
- 16 KB: https://developer.android.com/guide/practices/page-sizes
- Bundletool: https://developer.android.com/tools/bundletool
- Data safety: https://support.google.com/googleplay/android-developer/answer/10787469
- ML Kit: https://developers.google.com/ml-kit/android-data-disclosure
- Permissions: https://support.google.com/googleplay/android-developer/answer/16558241
- Testing: https://support.google.com/googleplay/android-developer/answer/14151465
