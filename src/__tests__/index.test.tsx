import { NativeEventEmitter } from 'react-native';

const mockStartDfu = jest.fn(async () => 'DFU_COMPLETED');
const mockAbortDfu = jest.fn(async () => true);

jest.mock('../NativeRnNordicDfu', () => ({
  __esModule: true,
  default: {
    startDfu: (options: unknown) => mockStartDfu(options),
    abortDfu: () => mockAbortDfu(),
    addListener: jest.fn(),
    removeListeners: jest.fn(),
  },
}));

describe('react-native-nordic-dfu-turbo', () => {
  beforeEach(() => {
    mockStartDfu.mockClear();
    mockAbortDfu.mockClear();
  });

  it('starts dfu with required options', async () => {
    const api = require('../index');
    await api.startDfu({
      deviceAddress: 'AA:BB:CC:DD:EE:FF',
      filePath: '/tmp/firmware.zip',
    });

    expect(mockStartDfu).toHaveBeenCalledWith(
      expect.objectContaining({
        deviceAddress: 'AA:BB:CC:DD:EE:FF',
        filePath: '/tmp/firmware.zip',
      })
    );
  });

  it('rejects when options are missing', async () => {
    const api = require('../index');
    await expect(
      api.startDfu({ deviceAddress: '', filePath: '' })
    ).rejects.toThrow(/deviceAddress is required/);
  });

  it('aborts dfu', async () => {
    const api = require('../index');
    await expect(api.abortDfu()).resolves.toBe(true);
    expect(mockAbortDfu).toHaveBeenCalled();
  });

  it('exposes event emitter helpers', () => {
    const api = require('../index');
    expect(api.DFUEmitter).toBeInstanceOf(NativeEventEmitter);
    expect(typeof api.addDfuProgressListener).toBe('function');
    expect(typeof api.addDfuStateListener).toBe('function');
    expect(typeof api.addDfuErrorListener).toBe('function');
  });
});
