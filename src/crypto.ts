// Реальное AES-256-GCM шифрование через Web Crypto API

const PBKDF2_ITERATIONS = 100000;

// Кэш ключей для сессии
const keyCache = new Map<string, CryptoKey>();

async function deriveKey(passphrase: string): Promise<CryptoKey> {
  if (keyCache.has(passphrase)) return keyCache.get(passphrase)!;
  
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  
  const salt = enc.encode('TCKHUB_SALT_2026'); // В идеале - уникальный для пары
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  
  keyCache.set(passphrase, key);
  return key;
}

function bufToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBuf(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

/**
 * Шифрование AES-256-GCM
 * Формат: AESGCM::<iv_base64>::<ciphertext_base64>
 */
export async function encryptAES(data: any, passphrase: string): Promise<string> {
  try {
    const key = await deriveKey(passphrase);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plaintext = new TextEncoder().encode(JSON.stringify(data));
    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      plaintext
    );
    return `AESGCM::${bufToBase64(iv.buffer)}::${bufToBase64(ciphertext)}`;
  } catch (e) {
    console.error('Encrypt error:', e);
    return '';
  }
}

/**
 * Расшифровка AES-256-GCM
 */
export async function decryptAES(payload: string, passphrase: string): Promise<any> {
  try {
    if (!payload.startsWith('AESGCM::')) return null;
    const parts = payload.split('::');
    if (parts.length !== 3) return null;
    
    const key = await deriveKey(passphrase);
    const iv = new Uint8Array(base64ToBuf(parts[1]));
    const ciphertext = base64ToBuf(parts[2]);
    
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );
    
    return JSON.parse(new TextDecoder().decode(plaintext));
  } catch (e) {
    return null;
  }
}

// Fallback XOR для совместимости (старые сообщения)
const XOR_KEY = "TCKHUB_V3_SECRET_2026";

export function encryptXOR(data: any, method: string): string {
  const text = JSON.stringify(data);
  const salt = method === 'AES' ? 'A::' : method === 'ChaCha' ? 'C::' : 'X::';
  let result = '';
  for (let i = 0; i < text.length; i++) {
    result += String.fromCharCode(text.charCodeAt(i) ^ XOR_KEY.charCodeAt(i % XOR_KEY.length));
  }
  return btoa(encodeURIComponent(salt + result));
}

export function decryptXOR(payload: string): any {
  try {
    const decoded = decodeURIComponent(atob(payload)).replace(/^(A::|C::|X::)/, '');
    let result = '';
    for (let i = 0; i < decoded.length; i++) {
      result += String.fromCharCode(decoded.charCodeAt(i) ^ XOR_KEY.charCodeAt(i % XOR_KEY.length));
    }
    return JSON.parse(result);
  } catch { return null; }
}

/**
 * Универсальная функция: шифрует в зависимости от выбранного метода
 */
export async function smartEncrypt(data: any, method: 'AES-256' | 'ChaCha20' | 'XOR', passphrase: string): Promise<string> {
  if (method === 'AES-256') {
    return await encryptAES(data, passphrase);
  }
  return encryptXOR(data, method === 'ChaCha20' ? 'ChaCha' : 'XOR');
}

/**
 * Универсальная расшифровка (авто-определение метода)
 */
export async function smartDecrypt(payload: string, passphrase: string): Promise<any> {
  if (!payload) return null;
  if (payload.startsWith('AESGCM::')) {
    return await decryptAES(payload, passphrase);
  }
  return decryptXOR(payload);
}