package com.iveditor.media

import android.content.Context
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import java.util.concurrent.Executors

/** Only a local completion flag; no personal data, network calls or media permissions. */
class IVLaunchPreferencesModule(context: ReactApplicationContext) : NativeIVLaunchPreferencesSpec(context) {
    companion object { const val NAME = "NativeIVLaunchPreferences" }
    private val worker = Executors.newSingleThreadExecutor()
    private val appContext = context.applicationContext
    private fun prefs() = appContext.getSharedPreferences("iv_launch_preferences", Context.MODE_PRIVATE)
    override fun getName() = NAME
    override fun isOnboardingComplete(promise: Promise) {
        worker.execute {
            try { promise.resolve(prefs().getBoolean("onboarding_v1_complete", false)) }
            catch (e: Exception) { promise.reject("LAUNCH_READ", e) }
        }
    }
    override fun completeOnboarding(promise: Promise) {
        worker.execute {
            try { promise.resolve(prefs().edit().putBoolean("onboarding_v1_complete", true).commit()) }
            catch (e: Exception) { promise.reject("LAUNCH_WRITE", e) }
        }
    }
    override fun invalidate() {
        worker.shutdown()
        super.invalidate()
    }
}
