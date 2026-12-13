package com.quickpay.customer

import android.app.Activity
import android.os.Build
import android.view.WindowManager
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

/**
 * Screen-capture protection (review B6, E14), screen by screen.
 *
 * FLAG_SECURE used to cover the whole app. That turned every screenshot and
 * screen recording black, and Google Play's review took the black capture for
 * an app that never loads (versionCode 3 rejected, Broken Functionality).
 * Now the window is secure only:
 *  - while a screen shows a secret: PIN entry, a one-time code, a new API key.
 *    JS asks for it with useSecureScreen, through SecureScreenModule;
 *  - in the app switcher. Android 13+ takes no recents snapshot at all. Older
 *    versions turn the flag on as the app goes to the background, as iOS
 *    covers its window with a blur.
 *
 * Touched on the UI thread only.
 */
object SecureWindow {
  private var secretOnScreen = false
  private var inBackground = false

  fun onCreate(activity: Activity) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      activity.setRecentsScreenshotEnabled(false)
    }
    apply(activity)
  }

  fun onResume(activity: Activity) {
    inBackground = false
    apply(activity)
  }

  fun onPause(activity: Activity) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) return
    inBackground = true
    apply(activity)
  }

  fun setSecretOnScreen(activity: Activity?, secret: Boolean) {
    secretOnScreen = secret
    if (activity != null) apply(activity)
  }

  private fun apply(activity: Activity) {
    val flag = WindowManager.LayoutParams.FLAG_SECURE
    if (secretOnScreen || inBackground) {
      activity.window.addFlags(flag)
    } else {
      activity.window.clearFlags(flag)
    }
  }
}

/** `NativeModules.SecureScreen.setSecure(bool)`, from src/hooks/useSecureScreen.ts. */
class SecureScreenModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = NAME

  @ReactMethod
  fun setSecure(secure: Boolean) {
    UiThreadUtil.runOnUiThread {
      SecureWindow.setSecretOnScreen(reactApplicationContext.currentActivity, secure)
    }
  }

  companion object {
    const val NAME = "SecureScreen"
  }
}

class SecureScreenPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
      if (name == SecureScreenModule.NAME) SecureScreenModule(reactContext) else null

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider = ReactModuleInfoProvider {
    mapOf(
        SecureScreenModule.NAME to
            ReactModuleInfo(
                SecureScreenModule.NAME,
                SecureScreenModule::class.java.name,
                false, // canOverrideExistingModule
                false, // needsEagerInit
                false, // isCxxModule
                false, // isTurboModule
            ),
    )
  }
}
