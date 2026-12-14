/**
 * A PIN the server never checked is not a wrong PIN. Play's reviewer was told
 * a right PIN was wrong when App Check rejected every check (2026-12-13).
 *
 * Errors are shaped as React Native Firebase delivers them: a bare code
 * ('unauthenticated'), not the web SDK's 'functions/unauthenticated'.
 */
const mockCallable = jest.fn();
const mockClearDeviceCredential = jest.fn(async () => undefined);

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('../firebase.config', () => ({
  auth: () => ({ signInWithCustomToken: jest.fn(async () => undefined) }),
  firestore: jest.fn(),
  functions: () => ({ httpsCallable: () => mockCallable }),
}));
jest.mock('../accountLabel', () => ({ firstName: jest.fn(), maskPhone: jest.fn() }));
jest.mock('../customerToken.service', () => ({ clearReceiveTokenCache: jest.fn() }));
jest.mock('../notification.service', () => ({ unregisterPushNotifications: jest.fn() }));
jest.mock('../device.service', () => ({
  clearDeviceCredential: () => mockClearDeviceCredential(),
  getDeviceCredential: jest.fn(async () => ({ deviceId: 'device-1', deviceSecret: 'secret' })),
  hasDeviceCredential: jest.fn(),
  storeDeviceCredential: jest.fn(),
}));
jest.mock('../signInFlags', () => ({ pinVerifiedFlag: { set: jest.fn() } }));
jest.mock('@react-native-firebase/auth', () => ({}));
jest.mock('@react-native-async-storage/async-storage', () => ({}));
jest.mock('../../i18n', () => ({ __esModule: true, default: { t: (key: string) => key, language: 'en' } }));
jest.mock('../../utils/logger', () => ({ logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn() } }));

import {
  DeviceNotTrustedError,
  IncorrectPinError,
  PinLockoutError,
  loginWithPin,
  validatePin,
} from '../auth.service';

function callableError(code: string, message: string, details?: unknown): Error {
  return Object.assign(new Error(message), { code, details });
}

beforeEach(() => {
  mockCallable.mockReset();
  mockClearDeviceCredential.mockClear();
});

describe('validatePin', () => {
  it('passes on what the server decided', async () => {
    mockCallable.mockResolvedValueOnce({ data: { success: true, data: { valid: true } } });
    await expect(validatePin('123456')).resolves.toBe(true);
    mockCallable.mockResolvedValueOnce({ data: { success: true, data: { valid: false } } });
    await expect(validatePin('123456')).resolves.toBe(false);
  });

  it('reports an App Check rejection as a failed check, not a wrong PIN', async () => {
    mockCallable.mockRejectedValueOnce(callableError('unauthenticated', 'Unauthenticated'));
    await expect(validatePin('123456')).rejects.toThrow('auth.appLock.verifyError');
  });

  it('reports a network failure as a failed check', async () => {
    mockCallable.mockRejectedValueOnce(callableError('unavailable', 'UNAVAILABLE'));
    await expect(validatePin('123456')).rejects.toThrow('auth.appLock.verifyError');
  });

  it('spots a lockout with the bare code and with the prefixed one', async () => {
    mockCallable.mockRejectedValueOnce(
      callableError('resource-exhausted', 'Too many', { secondsLeft: 30 }),
    );
    const bare = await validatePin('123456').catch((e) => e);
    expect(bare).toBeInstanceOf(PinLockoutError);
    expect(bare.secondsLeft).toBe(30);

    mockCallable.mockRejectedValueOnce(
      callableError('functions/resource-exhausted', 'Locked', { hardLocked: true }),
    );
    const prefixed = await validatePin('123456').catch((e) => e);
    expect(prefixed).toBeInstanceOf(PinLockoutError);
    expect(prefixed.hardLocked).toBe(true);
  });
});

describe('loginWithPin', () => {
  it("calls only the server's own answer a wrong PIN", async () => {
    mockCallable.mockRejectedValueOnce(callableError('unauthenticated', 'Incorrect PIN.'));
    await expect(loginWithPin('123456')).rejects.toBeInstanceOf(IncorrectPinError);
  });

  it('does not call an App Check rejection a wrong PIN', async () => {
    mockCallable.mockRejectedValueOnce(callableError('unauthenticated', 'Unauthenticated'));
    const err = await loginWithPin('123456').catch((e) => e);
    expect(err).not.toBeInstanceOf(IncorrectPinError);
    expect(err).not.toBeInstanceOf(DeviceNotTrustedError);
    expect(mockClearDeviceCredential).not.toHaveBeenCalled();
  });

  it('drops a credential the server no longer recognises', async () => {
    mockCallable.mockRejectedValueOnce(callableError('permission-denied', 'Not recognised'));
    await expect(loginWithPin('123456')).rejects.toBeInstanceOf(DeviceNotTrustedError);
    expect(mockClearDeviceCredential).toHaveBeenCalledTimes(1);
  });

  it('spots a lockout', async () => {
    mockCallable.mockRejectedValueOnce(callableError('resource-exhausted', 'Too many', { secondsLeft: 60 }));
    await expect(loginWithPin('123456')).rejects.toBeInstanceOf(PinLockoutError);
  });
});
