import { NativeEventEmitter, Platform } from 'react-native';
import NativeRnNordicDfu from './NativeRnNordicDfu';
import type {
  DfuErrorEvent,
  DfuProgressEvent,
  DfuStateEvent,
  StartDfuOptions,
} from './types';

export type {
  DfuErrorEvent,
  DfuProgressEvent,
  DfuState,
  DfuStateEvent,
  StartDfuOptions,
} from './types';

const emitter = new NativeEventEmitter(NativeRnNordicDfu as any);

function assertOptions(options: StartDfuOptions) {
  if (!options?.deviceAddress) {
    throw new Error(
      '[react-native-nordic-dfu-turbo] deviceAddress is required'
    );
  }
  if (!options?.filePath) {
    throw new Error('[react-native-nordic-dfu-turbo] filePath is required');
  }
}

/**
 * Start Nordic Secure DFU (OTA firmware update).
 *
 * Listen to progress/state events before calling this for full coverage:
 * - DFUProgress
 * - DFUStateChanged
 * - DFUError
 */
export async function startDfu(options: StartDfuOptions): Promise<string> {
  assertOptions(options);

  const payload = {
    deviceAddress: options.deviceAddress,
    filePath: options.filePath,
    deviceName: options.deviceName ?? 'Nordic DFU Target',
    keepBond: options.keepBond ?? false,
    enableUnsafeExperimentalButtonlessDfu:
      options.enableUnsafeExperimentalButtonlessDfu ?? true,
    disableResume: options.disableResume ?? false,
    packetReceiptNotificationParameter:
      options.packetReceiptNotificationParameter,
    platform: Platform.OS,
  };

  return NativeRnNordicDfu.startDfu(payload);
}

/**
 * Abort current DFU if one is running.
 * Returns true when abort was requested successfully.
 */
export async function abortDfu(): Promise<boolean> {
  return NativeRnNordicDfu.abortDfu();
}

export function addDfuProgressListener(
  listener: (event: DfuProgressEvent) => void
) {
  return emitter.addListener('DFUProgress', (event) =>
    listener(event as DfuProgressEvent)
  );
}

export function addDfuStateListener(listener: (event: DfuStateEvent) => void) {
  return emitter.addListener('DFUStateChanged', (event) =>
    listener(event as DfuStateEvent)
  );
}

export function addDfuErrorListener(listener: (event: DfuErrorEvent) => void) {
  return emitter.addListener('DFUError', (event) =>
    listener(event as DfuErrorEvent)
  );
}

/** @deprecated Use named listeners helpers instead */
export const DFUEmitter = emitter;

export default {
  startDfu,
  abortDfu,
  addDfuProgressListener,
  addDfuStateListener,
  addDfuErrorListener,
  DFUEmitter,
};
