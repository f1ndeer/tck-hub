// PWA + Push-уведомления

export function registerPWA() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(
      (reg) => console.log('✅ SW registered:', reg.scope),
      (err) => console.warn('❌ SW error:', err)
    );
  });
}

export async function enablePushNotifications(): Promise<boolean> {
  if (!('Notification' in window)) return false;
  if (!('serviceWorker' in navigator)) return false;

  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return false;

  try {
    await navigator.serviceWorker.ready;
    return true;
  } catch {
    return false;
  }
}

export async function showSWNotification(title: string, body: string) {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    reg.showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      vibrate: [100, 50, 100],
    } as NotificationOptions);
  } catch {}
}