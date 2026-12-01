package com.rnnordicdfu

import android.app.Activity
import no.nordicsemi.android.dfu.DfuBaseService

/**
 * Nordic DFU foreground service used by DfuServiceInitiator.
 * Host apps can override notification target via their own activity if needed.
 */
class DfuService : DfuBaseService() {
  override fun getNotificationTarget(): Class<out Activity>? {
    return null
  }

  override fun isDebug(): Boolean {
    return BuildConfig.DEBUG
  }
}
