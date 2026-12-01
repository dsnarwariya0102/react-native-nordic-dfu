# react-native-nordic-dfu-turbo

Modern **Nordic Secure DFU / OTA** library for React Native **New Architecture (TurboModules)**.

Use this to update nRF51/nRF52 (and Secure DFU capable Nordic devices) firmware from a React Native app, with:

- `startDfu` / `abortDfu`
- Progress listener
- State listener
- Error listener
- Promise result for final success/failure

> Package name: `react-native-nordic-dfu-turbo`

---

## Requirements

- React Native 0.73+ (New Architecture recommended)
- Nordic DFU ZIP package (Secure DFU)
- Bluetooth permissions in your app
- Android: BLE device MAC address
- iOS: `CBPeripheral.identifier` UUID string

---

## Installation

```sh
npm install react-native-nordic-dfu-turbo
# or
yarn add react-native-nordic-dfu-turbo
```

### iOS

```sh
cd ios && pod install && cd ..
```

### Android permissions

Ensure your app manifest/runtime permissions include Bluetooth + notifications (Android 12+/13+ as required by your target SDK).

---

## Quick usage

```tsx
import {
  startDfu,
  abortDfu,
  addDfuProgressListener,
  addDfuStateListener,
  addDfuErrorListener,
} from 'react-native-nordic-dfu-turbo';

const progressSub = addDfuProgressListener((e) => {
  console.log('Progress', e.percent);
});

const stateSub = addDfuStateListener((e) => {
  console.log('State', e.state, e.message);
});

const errorSub = addDfuErrorListener((e) => {
  console.log('Error', e.message, e.code);
});

async function updateFirmware() {
  try {
    const result = await startDfu({
      deviceAddress: 'AA:BB:CC:DD:EE:FF', // iOS: peripheral UUID
      filePath: '/path/to/firmware.zip', // or file://...
      deviceName: 'My Nordic Device',
      keepBond: false,
    });
    console.log('Done:', result); // DFU_COMPLETED
  } catch (e) {
    console.log('DFU failed/aborted', e);
  }
}

function stopUpdate() {
  abortDfu();
}

// cleanup
progressSub.remove();
stateSub.remove();
errorSub.remove();
```

---

## API

### `startDfu(options)`

Starts OTA and returns a Promise.

| Option | Type | Required | Description |
|---|---|---|---|
| `deviceAddress` | string | yes | Android MAC / iOS UUID |
| `filePath` | string | yes | Absolute path or `file://` to ZIP |
| `deviceName` | string | no | Notification/display name |
| `keepBond` | boolean | no | Keep bond (Android) |
| `disableResume` | boolean | no | Disable resume (Android) |
| `enableUnsafeExperimentalButtonlessDfu` | boolean | no | Buttonless DFU (default true) |
| `packetReceiptNotificationParameter` | number | no | PRN value (Android) |

### `abortDfu()`

Requests abort of an in-progress update. Resolves `true` if abort was requested.

### Listeners

- `addDfuProgressListener`
- `addDfuStateListener`
- `addDfuErrorListener`

---

## DFU states covered

- `DFU_PROCESS_STARTING`
- `DFU_PROCESS_STARTED`
- `DEVICE_CONNECTING`
- `DEVICE_CONNECTED`
- `ENABLING_DFU_MODE`
- `DFU_UPLOAD_STARTING`
- `DFU_UPLOAD_PROGRESS`
- `DFU_UPLOAD_FINISHED`
- `DEVICE_DISCONNECTING`
- `DEVICE_DISCONNECTED`
- `DFU_COMPLETED`
- `DFU_ABORTED`
- `DFU_FAILED`

---

## OTA scenarios handled

1. **Normal Secure DFU success** → progress events → `DFU_COMPLETED`
2. **Invalid/missing ZIP** → Promise reject `DFU_FILE_NOT_FOUND` / start failure
3. **Invalid device id** → reject with clear message (especially iOS UUID)
4. **User abort** → `abortDfu()` → `DFU_ABORTED`
5. **Transfer/runtime failure** → `DFUError` + `DFU_FAILED`
6. **Already running DFU** → reject `DFU_IN_PROGRESS`

---

## Native stacks

- **Android:** `no.nordicsemi.android:dfu`
- **iOS:** `NordicDFU` CocoaPod
- **JS bridge:** TurboModule + `NativeEventEmitter`

---

## Example app

```sh
yarn
yarn example start
yarn example android
# or
yarn example ios
```

---

## Notes

- This library performs DFU only. Scanning/connecting peripherals should be done with your BLE library (`react-native-ble-plx`, etc.).
- Always register listeners **before** calling `startDfu`.
- Test with real Nordic hardware and Secure DFU ZIP packages.

## License

MIT
