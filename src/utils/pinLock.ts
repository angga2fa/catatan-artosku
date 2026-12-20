const PIN_STORAGE_PREFIX = 'catatan_pin_lock_v1_';
const PIN_SESSION_PREFIX = 'catatan_pin_unlocked_v1_';

export interface StoredPinConfig {
  hash: string;
  salt: string;
  digits: number;
  recoveryHash?: string;
  securityQuestion?: string;
  securityAnswerHash?: string;
  enabledAt: string;
}

export interface SetPinOptions {
  securityQuestion?: string;
  securityAnswer?: string;
  storage?: Pick<Storage, 'setItem'>;
}

export function normalizeSecurityKeyword(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

function getPinStorageKey(userId: string): string {
  return `${PIN_STORAGE_PREFIX}${userId || 'guest'}`;
}

function getSessionUnlockKey(userId: string): string {
  return `${PIN_SESSION_PREFIX}${userId || 'guest'}`;
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

function generateSalt(): string {
  const bytes = new Uint8Array(12);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateRecoveryCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

function fallbackHash(input: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

async function hashSecretWithSalt(secret: string, salt: string): Promise<string> {
  const payload = `catatan-pin:${salt}:${secret}`;
  if (
    typeof globalThis.crypto !== 'undefined' &&
    globalThis.crypto.subtle &&
    typeof TextEncoder !== 'undefined'
  ) {
    try {
      const encoded = new TextEncoder().encode(payload);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // Fallback below
    }
  }
  return fallbackHash(payload);
}

export function loadPinConfig(
  userId: string,
  storage: Pick<Storage, 'getItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): StoredPinConfig | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(getPinStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPinConfig>;
    if (
      typeof parsed.hash === 'string' &&
      parsed.hash.length >= 8 &&
      typeof parsed.salt === 'string' &&
      parsed.salt.length >= 4 &&
      typeof parsed.digits === 'number' &&
      parsed.digits >= 4 &&
      parsed.digits <= 6
    ) {
      return {
        hash: parsed.hash,
        salt: parsed.salt,
        digits: parsed.digits,
        recoveryHash: typeof parsed.recoveryHash === 'string' ? parsed.recoveryHash : undefined,
        securityQuestion:
          typeof parsed.securityQuestion === 'string' && parsed.securityQuestion.trim()
            ? parsed.securityQuestion.trim().slice(0, 80)
            : undefined,
        securityAnswerHash:
          typeof parsed.securityAnswerHash === 'string' ? parsed.securityAnswerHash : undefined,
        enabledAt: typeof parsed.enabledAt === 'string' ? parsed.enabledAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function hasAppPin(
  userId: string,
  storage?: Pick<Storage, 'getItem'>
): boolean {
  return loadPinConfig(userId, storage) !== null;
}

export function hasPinRecoveryCode(
  userId: string,
  storage?: Pick<Storage, 'getItem'>
): boolean {
  return Boolean(loadPinConfig(userId, storage)?.recoveryHash);
}

export function hasPinSecurityKeyword(
  userId: string,
  storage?: Pick<Storage, 'getItem'>
): boolean {
  return Boolean(loadPinConfig(userId, storage)?.securityAnswerHash);
}

export function getPinSecurityQuestion(
  userId: string,
  storage?: Pick<Storage, 'getItem'>
): string | null {
  const cfg = loadPinConfig(userId, storage);
  if (!cfg || !cfg.securityAnswerHash) return null;
  return cfg.securityQuestion || 'Kata kunci keamanan pribadi';
}

export function getAppPinDigits(
  userId: string,
  storage?: Pick<Storage, 'getItem'>
): number {
  return loadPinConfig(userId, storage)?.digits ?? 4;
}

function isStorageLike(value: unknown): value is Pick<Storage, 'setItem'> {
  return Boolean(value && typeof value === 'object' && 'setItem' in value && typeof (value as Storage).setItem === 'function');
}

export async function setAppPin(
  userId: string,
  pin: string,
  optionsOrStorage?: SetPinOptions | Pick<Storage, 'setItem'>,
  explicitStorage?: Pick<Storage, 'setItem'>
): Promise<{ config: StoredPinConfig; recoveryCode: string }> {
  if (!isValidPinFormat(pin)) {
    throw new Error('PIN harus terdiri dari 4 hingga 6 angka.');
  }

  const options: SetPinOptions = isStorageLike(optionsOrStorage)
    ? { storage: optionsOrStorage }
    : optionsOrStorage || {};
  const storage =
    explicitStorage ??
    options.storage ??
    (typeof window !== 'undefined' ? window.localStorage : undefined);

  const normalizedKeyword = options.securityAnswer
    ? normalizeSecurityKeyword(options.securityAnswer)
    : '';
  if (options.securityAnswer !== undefined && normalizedKeyword.length < 2) {
    throw new Error('Kata kunci keamanan minimal 2 karakter.');
  }

  const salt = generateSalt();
  const recoveryCode = generateRecoveryCode();
  const [hash, recoveryHash, securityAnswerHash] = await Promise.all([
    hashSecretWithSalt(pin, salt),
    hashSecretWithSalt(`recovery:${recoveryCode}`, salt),
    normalizedKeyword.length >= 2
      ? hashSecretWithSalt(`keyword:${normalizedKeyword}`, salt)
      : Promise.resolve(undefined),
  ]);
  const cleanQuestion = options.securityQuestion?.trim().slice(0, 80);
  const config: StoredPinConfig = {
    hash,
    salt,
    digits: pin.length,
    recoveryHash,
    ...(securityAnswerHash
      ? {
          securityQuestion: cleanQuestion || 'Kata kunci keamanan pribadi',
          securityAnswerHash,
        }
      : {}),
    enabledAt: new Date().toISOString(),
  };
  if (storage) {
    storage.setItem(getPinStorageKey(userId), JSON.stringify(config));
  }
  return { config, recoveryCode };
}

export async function verifyAppPin(
  userId: string,
  pin: string,
  storage?: Pick<Storage, 'getItem'>
): Promise<boolean> {
  const config = loadPinConfig(userId, storage);
  if (!config) return true;
  if (!isValidPinFormat(pin)) return false;
  const candidate = await hashSecretWithSalt(pin, config.salt);
  return candidate === config.hash;
}

export async function verifyPinRecoveryCode(
  userId: string,
  rawCode: string,
  storage?: Pick<Storage, 'getItem'>
): Promise<boolean> {
  const config = loadPinConfig(userId, storage);
  if (!config || !config.recoveryHash) return false;
  const normalized = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalized.length < 4) return false;
  const candidate = await hashSecretWithSalt(`recovery:${normalized}`, config.salt);
  return candidate === config.recoveryHash;
}

export async function verifyPinSecurityKeyword(
  userId: string,
  rawAnswer: string,
  storage?: Pick<Storage, 'getItem'>
): Promise<boolean> {
  const config = loadPinConfig(userId, storage);
  if (!config || !config.securityAnswerHash) return false;
  const normalized = normalizeSecurityKeyword(rawAnswer);
  if (normalized.length < 2) return false;
  const candidate = await hashSecretWithSalt(`keyword:${normalized}`, config.salt);
  return candidate === config.securityAnswerHash;
}

export function clearAppPin(
  userId: string,
  storage: Pick<Storage, 'removeItem'> | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined,
  session: Pick<Storage, 'removeItem'> | undefined =
    typeof window !== 'undefined' ? window.sessionStorage : undefined
): void {
  try {
    storage?.removeItem(getPinStorageKey(userId));
    session?.removeItem(getSessionUnlockKey(userId));
  } catch {
    // ignore storage errors
  }
}

export function isSessionPinUnlocked(
  userId: string,
  session: Pick<Storage, 'getItem'> | undefined =
    typeof window !== 'undefined' ? window.sessionStorage : undefined
): boolean {
  if (!session) return false;
  try {
    return session.getItem(getSessionUnlockKey(userId)) === '1';
  } catch {
    return false;
  }
}

export function markSessionPinUnlocked(
  userId: string,
  session: Pick<Storage, 'setItem'> | undefined =
    typeof window !== 'undefined' ? window.sessionStorage : undefined
): void {
  try {
    session?.setItem(getSessionUnlockKey(userId), '1');
  } catch {
    // ignore storage errors
  }
}

export function clearSessionPinUnlocked(
  userId: string,
  session: Pick<Storage, 'removeItem'> | undefined =
    typeof window !== 'undefined' ? window.sessionStorage : undefined
): void {
  try {
    session?.removeItem(getSessionUnlockKey(userId));
  } catch {
    // ignore storage errors
  }
}
