# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:

# ML Kit / Firebase component discovery: AGP 9 strict R8 keep-rule semantics.
# Registrars are instantiated reflectively via their no-argument constructors.
# Keep these constructors explicitly; do not disable shrinking globally.
-keep class * implements com.google.firebase.components.ComponentRegistrar {
    public <init>();
}
-keep,allowshrinking interface com.google.firebase.components.ComponentRegistrar

# WorkManager instantiates this generated Room database reflectively at startup.
-keep class androidx.work.impl.WorkDatabase_Impl { *; }

# ONNX Runtime Android: preserve Java/JNI entry points under R8.
# https://onnxruntime.ai/docs/build/android.html
-keep class ai.onnxruntime.** { *; }
