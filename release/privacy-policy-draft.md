# IVEditor privacy policy — draft for owner review

**Do not publish this draft until the placeholders are completed, SDK data flows have been verified, and the owner approves it.** This describes the planned ad-free release, not the debug-only video-generation service.

Effective date: [DATE]
App operator: [LEGAL DEVELOPER OR COMPANY NAME AS SHOWN ON GOOGLE PLAY]
Privacy contact: [MONITORED EMAIL ADDRESS]

## Media and permissions
IVEditor lets you select photos, videos and audio for editing, or capture photos and videos using your device camera. Microphone access is requested if you choose to record audio. The release is intended to process your media locally, including image adjustments, AI image editing, short-clip video effects and facial landmark overlays. Facial landmarks are used to position effects or blur faces, not to recognize or identify people. Your original imported media is preserved by the editor. You choose whether to save or share exported files.

## Storage, retention and deletion
The app may copy selected media into private working storage and create temporary files during processing. Normal editing-session cleanup removes many working files; interrupted processing may leave cached files. You may clear app cache/data using Android settings, or uninstall the app to remove app-private data. Exported media is saved in shared gallery folders and can be deleted separately through the gallery or file manager. Files already shared with other services are governed by those services.

## Network and third-party SDKs
The app uses Google ML Kit for face and object detection. Some models may require internet access for initial download. Google documents that ML Kit SDKs collect device and app information, performance metrics and other diagnostic/usage information. Review the exact versions and complete the disclosure of collection, sharing, purposes, retention and deletion before publication. See https://developers.google.com/ml-kit/android-data-disclosure and https://policies.google.com/privacy . [CONFIRM EXACT SDK DATA PRACTICES, RETENTION AND AVAILABLE USER CONTROLS BEFORE PUBLISHING.]

The development-only online video-generation feature is not available in the public release. The planned release does not include advertising, subscriptions, purchases or user accounts. [VERIFY FINAL DEPENDENCIES AND NETWORK BEHAVIOR.]

## Security and contact
The release configuration blocks cleartext traffic for Android networking APIs that honor network security configuration. No system can guarantee absolute security. If you have questions about this policy or wish to request information about data handling, contact [MONITORED EMAIL ADDRESS]. [ADD APPLICABLE RIGHTS, JURISDICTION, RETENTION AND REQUEST HANDLING DETAILS WITH OWNER REVIEW.]

Changes to the policy will be posted at [PUBLIC POLICY URL] with an updated effective date.
