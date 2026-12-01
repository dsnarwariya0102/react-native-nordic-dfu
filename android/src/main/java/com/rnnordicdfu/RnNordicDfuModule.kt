package com.rnnordicdfu

import android.os.Build
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.modules.core.DeviceEventManagerModule
import no.nordicsemi.android.dfu.DfuProgressListenerAdapter
import no.nordicsemi.android.dfu.DfuServiceController
import no.nordicsemi.android.dfu.DfuServiceInitiator
import no.nordicsemi.android.dfu.DfuServiceListenerHelper
import java.io.File

@ReactModule(name = RnNordicDfuModule.NAME)
class RnNordicDfuModule(private val reactContext: ReactApplicationContext) :
  NativeRnNordicDfuSpec(reactContext) {

  private var controller: DfuServiceController? = null
  private var activeDeviceAddress: String? = null
  private var pendingPromise: Promise? = null
  private var listenerRegistered = false

  private val progressListener = object : DfuProgressListenerAdapter() {
    override fun onDeviceConnecting(deviceAddress: String) {
      emitState("DEVICE_CONNECTING", deviceAddress)
    }

    override fun onDeviceConnected(deviceAddress: String) {
      emitState("DEVICE_CONNECTED", deviceAddress)
    }

    override fun onDfuProcessStarting(deviceAddress: String) {
      emitState("DFU_PROCESS_STARTING", deviceAddress)
    }

    override fun onDfuProcessStarted(deviceAddress: String) {
      emitState("DFU_PROCESS_STARTED", deviceAddress)
    }

    override fun onEnablingDfuMode(deviceAddress: String) {
      emitState("ENABLING_DFU_MODE", deviceAddress)
    }

    override fun onProgressChanged(
      deviceAddress: String,
      percent: Int,
      speed: Float,
      avgSpeed: Float,
      currentPart: Int,
      partsTotal: Int
    ) {
      val map = Arguments.createMap().apply {
        putDouble("percent", percent.toDouble())
        putDouble("currentSpeed", speed.toDouble())
        putDouble("averageSpeed", avgSpeed.toDouble())
        putInt("part", currentPart)
        putInt("partsTotal", partsTotal)
        putString("deviceAddress", deviceAddress)
      }
      emit("DFUProgress", map)
      emitState("DFU_UPLOAD_PROGRESS", deviceAddress, "Uploading $percent%")
    }

    override fun onFirmwareValidating(deviceAddress: String) {
      emitState("DFU_UPLOAD_FINISHED", deviceAddress, "Validating firmware")
    }

    override fun onDeviceDisconnecting(deviceAddress: String) {
      emitState("DEVICE_DISCONNECTING", deviceAddress)
    }

    override fun onDeviceDisconnected(deviceAddress: String) {
      emitState("DEVICE_DISCONNECTED", deviceAddress)
    }

    override fun onDfuCompleted(deviceAddress: String) {
      emitState("DFU_COMPLETED", deviceAddress, "OTA update completed")
      pendingPromise?.resolve("DFU_COMPLETED")
      clearSession()
    }

    override fun onDfuAborted(deviceAddress: String) {
      emitState("DFU_ABORTED", deviceAddress, "OTA update aborted")
      pendingPromise?.reject("DFU_ABORTED", "DFU update was aborted")
      clearSession()
    }

    override fun onError(deviceAddress: String, error: Int, errorType: Int, message: String?) {
      val errorMap = Arguments.createMap().apply {
        putString("state", "DFU_FAILED")
        putString("message", message ?: "Unknown DFU error")
        putInt("code", error)
        putString("deviceAddress", deviceAddress)
      }
      emit("DFUError", errorMap)
      emitState("DFU_FAILED", deviceAddress, message)
      pendingPromise?.reject("DFU_FAILED", message ?: "DFU failed with code $error")
      clearSession()
    }
  }

  override fun getName(): String = NAME

  override fun startDfu(options: ReadableMap, promise: Promise) {
    try {
      if (pendingPromise != null || controller?.isStopped == false) {
        promise.reject("DFU_IN_PROGRESS", "A DFU update is already running")
        return
      }

      val deviceAddress = options.getString("deviceAddress")
      val filePathRaw = options.getString("filePath")
      val deviceName = if (options.hasKey("deviceName")) options.getString("deviceName") else "Nordic Device"
      val keepBond = options.hasKey("keepBond") && options.getBoolean("keepBond")
      val disableResume = options.hasKey("disableResume") && options.getBoolean("disableResume")
      val buttonless = !options.hasKey("enableUnsafeExperimentalButtonlessDfu") ||
        options.getBoolean("enableUnsafeExperimentalButtonlessDfu")

      if (deviceAddress.isNullOrBlank() || filePathRaw.isNullOrBlank()) {
        promise.reject("DFU_INVALID_OPTIONS", "deviceAddress and filePath are required")
        return
      }

      val filePath = normalizePath(filePathRaw)
      val file = File(filePath)
      if (!file.exists()) {
        promise.reject("DFU_FILE_NOT_FOUND", "Firmware file not found at $filePath")
        return
      }

      ensureListener()
      activeDeviceAddress = deviceAddress
      pendingPromise = promise

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        DfuServiceInitiator.createDfuNotificationChannel(reactContext)
      }

      val starter = DfuServiceInitiator(deviceAddress)
        .setDeviceName(deviceName)
        .setKeepBond(keepBond)
        .setForceDfu(false)
        .setPacketsReceiptNotificationsEnabled(true)
        .setPrepareDataObjectDelay(300)
        .setUnsafeExperimentalButtonlessServiceInSecureDfuEnabled(buttonless)
        .setZip(filePath)

      if (disableResume) {
        starter.setDisableResume(true)
      }

      if (options.hasKey("packetReceiptNotificationParameter") &&
        !options.isNull("packetReceiptNotificationParameter")
      ) {
        starter.setPacketsReceiptNotificationsValue(
          options.getInt("packetReceiptNotificationParameter")
        )
      }

      emitState("DFU_PROCESS_STARTING", deviceAddress)
      controller = starter.start(reactContext, DfuService::class.java)
      emitState("DFU_UPLOAD_STARTING", deviceAddress)
    } catch (error: Exception) {
      pendingPromise = null
      promise.reject("DFU_START_FAILED", error.message, error)
    }
  }

  override fun abortDfu(promise: Promise) {
    val current = controller
    if (current == null || current.isStopped) {
      promise.resolve(false)
      return
    }

    current.abort()
    emitState("DFU_ABORTED", activeDeviceAddress, "Abort requested")
    promise.resolve(true)
  }

  override fun addListener(eventName: String?) {
    // Required for NativeEventEmitter
  }

  override fun removeListeners(count: Double) {
    // Required for NativeEventEmitter
  }

  private fun ensureListener() {
    if (!listenerRegistered) {
      DfuServiceListenerHelper.registerProgressListener(reactContext, progressListener)
      listenerRegistered = true
    }
  }

  private fun clearSession() {
    pendingPromise = null
    controller = null
    activeDeviceAddress = null
  }

  private fun emitState(state: String, deviceAddress: String?, message: String? = null) {
    val map = Arguments.createMap().apply {
      putString("state", state)
      if (!deviceAddress.isNullOrBlank()) putString("deviceAddress", deviceAddress)
      if (!message.isNullOrBlank()) putString("message", message)
    }
    emit("DFUStateChanged", map)
  }

  private fun emit(event: String, params: WritableMap) {
    if (!reactContext.hasActiveReactInstance()) return
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(event, params)
  }

  private fun normalizePath(path: String): String {
    return when {
      path.startsWith("file://") -> path.removePrefix("file://")
      else -> path
    }
  }

  companion object {
    const val NAME = "RnNordicDfu"
  }
}
