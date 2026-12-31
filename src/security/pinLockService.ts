const PIN_STORAGE_KEY = 'mosque_peace_pin_lock_v1';

export interface PinLockConfig {
  enabled: boolean;
  saltHex: string;
  pinHashHex: string;
  recoveryHashHex: string;
  idleMinutes: number; // 0 = disabled, 3, 5, 15
  updatedAt: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export function generateRecoveryCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  return `MP-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export async function hashSecretWithSalt(secret: string, saltHex: string): Promise<string> {
  const encoded = new TextEncoder().encode(`${saltHex}:${secret}`);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest));
}

export function isValidSixDigitPin(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

export function getPinConfig(): PinLockConfig | null {
  try {
    const raw = window.localStorage.getItem(PIN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PinLockConfig;
    return parsed?.enabled ? parsed : null;
  } catch {
    return null;
  }
}

export async function activatePinLock(params: {
  pin: string;
  recoveryCode: string;
  idleMinutes: number;
}): Promise<PinLockConfig> {
  if (!isValidSixDigitPin(params.pin)) {
    throw new Error('PIN harus terdiri dari tepat 6 digit angka.');
  }
  const normalizedRecovery = params.recoveryCode.trim().toUpperCase();
  if (!normalizedRecovery) {
    throw new Error('Recovery code tidak valid.');
  }

  const saltHex = generateSaltHex(16);
  const [pinHashHex, recoveryHashHex] = await Promise.all([
    hashSecretWithSalt(params.pin, saltHex),
    hashSecretWithSalt(normalizedRecovery, saltHex),
  ]);

  const config: PinLockConfig = {
    enabled: true,
    saltHex,
    pinHashHex,
    recoveryHashHex,
    idleMinutes: Math.max(0, Math.trunc(params.idleMinutes)),
    updatedAt: new Date().toISOString(),
  };

  window.localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(config));
  return config;
}

export async function verifyPin(pin: string): Promise<boolean> {
  const cfg = getPinConfig();
  if (!cfg) return true;
  const candidate = await hashSecretWithSalt(pin, cfg.saltHex);
  return candidate === cfg.pinHashHex;
}

export async function verifyAndConsumeRecoveryCode(code: string): Promise<boolean> {
  const cfg = getPinConfig();
  if (!cfg) return true;
  const normalized = code.trim().toUpperCase();
  const candidate = await hashSecretWithSalt(normalized, cfg.saltHex);
  if (candidate !== cfg.recoveryHashHex) {
    return false;
  }
  // One-time recovery code unlocks & disables PIN so user can set a new one safely
  disablePinLock();
  return true;
}

export function updatePinIdleMinutes(idleMinutes: number): void {
  const cfg = getPinConfig();
  if (!cfg) return;
  const updated: PinLockConfig = {
    ...cfg,
    idleMinutes: Math.max(0, Math.trunc(idleMinutes)),
    updatedAt: new Date().toISOString(),
  };
  window.localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(updated));
}

export function disablePinLock(): void {
  window.localStorage.removeItem(PIN_STORAGE_KEY);
}
