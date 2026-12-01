export type DfuState =
  | 'DFU_PROCESS_STARTING'
  | 'DFU_PROCESS_STARTED'
  | 'DEVICE_CONNECTING'
  | 'DEVICE_CONNECTED'
  | 'DEVICE_DISCONNECTING'
  | 'DEVICE_DISCONNECTED'
  | 'ENABLING_DFU_MODE'
  | 'DFU_UPLOAD_STARTING'
  | 'DFU_UPLOAD_PROGRESS'
  | 'DFU_UPLOAD_FINISHED'
  | 'DFU_COMPLETED'
  | 'DFU_ABORTED'
  | 'DFU_FAILED'
  | 'UNKNOWN';

export interface StartDfuOptions {
  /**
   * BLE device address / identifier.
   * Android: MAC address (e.g. "AA:BB:CC:DD:EE:FF")
   * iOS: UUID string from CBPeripheral.identifier
   */
  deviceAddress: string;

  /**
   * Absolute path or file:// URI to Nordic DFU ZIP package.
   */
  filePath: string;

  /**
   * Optional display name used in Android notifications.
   */
  deviceName?: string;

  /**
   * Keep bond information during DFU when supported.
   * @default false
   */
  keepBond?: boolean;

  /**
   * Android: force DFU in foreground service notification channel.
   * @default true
   */
  enableUnsafeExperimentalButtonlessDfu?: boolean;

  /**
   * Disable resume of previously interrupted upload.
   * @default false
   */
  disableResume?: boolean;

  /**
   * Number of packets in one connection interval burst (Android).
   */
  packetReceiptNotificationParameter?: number;
}

export interface DfuProgressEvent {
  percent: number;
  averageSpeed?: number;
  currentSpeed?: number;
  part?: number;
  partsTotal?: number;
  deviceAddress?: string;
}

export interface DfuStateEvent {
  state: DfuState;
  deviceAddress?: string;
  message?: string;
}

export interface DfuErrorEvent {
  state: 'DFU_FAILED';
  message: string;
  code?: number | string;
  deviceAddress?: string;
}
