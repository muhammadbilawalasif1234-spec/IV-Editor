package com.iveditor.media

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class IVLaunchPreferencesPackage : BaseReactPackage() {
    override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
        if (name == IVLaunchPreferencesModule.NAME) IVLaunchPreferencesModule(reactContext) else null

    override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
        mapOf(IVLaunchPreferencesModule.NAME to ReactModuleInfo(
            name = IVLaunchPreferencesModule.NAME,
            className = IVLaunchPreferencesModule.NAME,
            canOverrideExistingModule = false,
            needsEagerInit = false,
            isCxxModule = false,
            isTurboModule = true
        ))
    }
}
