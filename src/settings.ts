// Расширенные настройки и типы

export interface UserSettings {
  // Безопасность
  pinEnabled: boolean;
  pinHash: string; // SHA-256 хеш PIN
  biometricEnabled: boolean;
  autoLockMinutes: number;
  
  // Внешний вид
  fontFamily: 'sf' | 'inter' | 'roboto' | 'serif' | 'mono';
  fontSize: number; // 80-120
  animationsEnabled: boolean;
  autoTheme: boolean; // день/ночь по времени
  
  // Чёрный список
  blockedUsers: string[];
  
  // Напоминания
  remindersEnabled: boolean;
  
  // Прочее
  notificationSound: boolean;
  vibrationEnabled: boolean;
  readReceiptsEnabled: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  pinEnabled: false,
  pinHash: '',
  biometricEnabled: false,
  autoLockMinutes: 5,
  fontFamily: 'sf',
  fontSize: 100,
  animationsEnabled: true,
  autoTheme: false,
  blockedUsers: [],
  remindersEnabled: true,
  notificationSound: true,
  vibrationEnabled: true,
  readReceiptsEnabled: true,
};

// SHA-256 хеш для PIN
export async function hashPin(pin: string): Promise<string> {
  const enc = new TextEncoder();
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(pin + 'TCKHUB_SALT_2026'));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// WebAuthn для Face ID / Touch ID
export async function registerBiometric(userId: string): Promise<boolean> {
  if (!window.PublicKeyCredential) return false;
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'TCK HUB', id: window.location.hostname },
        user: {
          id: new TextEncoder().encode(userId),
          name: userId,
          displayName: userId,
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        timeout: 60000,
        attestation: 'none',
      },
    });
    return !!cred;
  } catch (e) {
    console.warn('Biometric registration failed:', e);
    return false;
  }
}

export async function verifyBiometric(): Promise<boolean> {
  if (!window.PublicKeyCredential) return false;
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    await navigator.credentials.get({
      publicKey: {
        challenge,
        timeout: 60000,
        userVerification: 'required',
      },
    });
    return true;
  } catch { return false; }
}

// Проверка доступности биометрии
export async function isBiometricAvailable(): Promise<boolean> {
  if (!window.PublicKeyCredential) return false;
  try {
    const available = await (window.PublicKeyCredential as any).isUserVerifyingPlatformAuthenticatorAvailable();
    return available;
  } catch { return false; }
}

// Шифрование localStorage ключом
export function encryptStorage(key: string, data: any, password: string): void {
  try {
    const text = JSON.stringify(data);
    let r = '';
    for (let i = 0; i < text.length; i++) {
      r += String.fromCharCode(text.charCodeAt(i) ^ password.charCodeAt(i % password.length));
    }
    localStorage.setItem(key, 'ENC::' + btoa(encodeURIComponent(r)));
  } catch (e) { console.error('Encrypt storage failed:', e); }
}

export function decryptStorage(key: string, password: string): any {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    if (!raw.startsWith('ENC::')) return JSON.parse(raw);
    const d = decodeURIComponent(atob(raw.slice(5)));
    let r = '';
    for (let i = 0; i < d.length; i++) {
      r += String.fromCharCode(d.charCodeAt(i) ^ password.charCodeAt(i % password.length));
    }
    return JSON.parse(r);
  } catch { return null; }
}

// Авто-тема
export function getAutoTheme(): 'light' | 'dark' {
  const h = new Date().getHours();
  return h >= 7 && h < 21 ? 'light' : 'dark';
}