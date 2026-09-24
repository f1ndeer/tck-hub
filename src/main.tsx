import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerPWA } from './pwa'
import { detectDevice } from './device'

const device = detectDevice();
document.documentElement.setAttribute('data-device', device);

// Авто-тема (применяется до рендера)
const savedTheme = localStorage.getItem('theme');
const autoTheme = localStorage.getItem('autoTheme') === '1';
if (autoTheme && !savedTheme) {
  const h = new Date().getHours();
  const t = h >= 7 && h < 21 ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
}

if (device !== 'pc') {
  const viewport = document.querySelector('meta[name="viewport"]');
  if (viewport) {
    viewport.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover');
  }
}

registerPWA();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);