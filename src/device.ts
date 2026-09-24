export type DeviceType = 'pc' | 'android' | 'ios';

export function detectDevice(): DeviceType {
  if (typeof navigator === 'undefined') return 'pc';
  const ua = navigator.userAgent.toLowerCase();

  // iOS
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  // iPad Pro на iOS 13+ определяется как Mac, но с touch
  if (ua.includes('macintosh') && navigator.maxTouchPoints > 1) return 'ios';

  // Android
  if (/android/.test(ua)) return 'android';

  // Десктоп
  return 'pc';
}

export function isMobileDevice(): boolean {
  const d = detectDevice();
  return d === 'android' || d === 'ios';
}

export function isPC(): boolean {
  return detectDevice() === 'pc';
}