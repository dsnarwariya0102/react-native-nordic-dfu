import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  /**
   * Start Secure DFU / OTA update.
   * Resolves with final state string on success path handoff.
   * Progress and detailed state are emitted via events.
   */
  startDfu(options: Object): Promise<string>;

  /**
   * Abort an in-progress DFU update when possible.
   */
  abortDfu(): Promise<boolean>;

  /**
   * Required for NativeEventEmitter compatibility.
   */
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

export default TurboModuleRegistry.getEnforcing<Spec>('RnNordicDfu');
