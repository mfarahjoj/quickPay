package com.quickpay.merchant

import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "QuickPayMerchant"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  /**
   * No app-switcher previews, and no screenshots or recordings of screens
   * that show a secret (review B6, E14): see SecureWindow.
   *
   * null rather than savedInstanceState, as react-native-screens requires.
   */
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
    SecureWindow.onCreate(this)
  }

  override fun onResume() {
    super.onResume()
    SecureWindow.onResume(this)
  }

  override fun onPause() {
    SecureWindow.onPause(this)
    super.onPause()
  }
}
