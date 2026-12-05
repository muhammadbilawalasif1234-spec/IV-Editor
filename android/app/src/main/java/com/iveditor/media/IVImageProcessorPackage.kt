package com.iveditor.media

import android.util.Log
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class IVImageProcessorPackage : BaseReactPackage() {
    override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? {
        if (name != IVImageProcessorModule.NAME) return null
        Log.i("IVImageProcessor", "getModule requested: $name")
        return IVImageProcessorModule(reactContext).also {
            Log.i("IVImageProcessor", "Native module instance created: ${it.getName()}")
        }
    }

    override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
        Log.i("IVImageProcessor", "Providing TurboModule metadata: ${IVImageProcessorModule.NAME}")
        mapOf(
            IVImageProcessorModule.NAME to ReactModuleInfo(
                name = IVImageProcessorModule.NAME,
                className = IVImageProcessorModule.NAME,
                canOverrideExistingModule = false,
                needsEagerInit = false,
                isCxxModule = false,
                isTurboModule = true
            )
        )
    }
}
