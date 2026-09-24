import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Peer } from 'peerjs';
import type { DataConnection, MediaConnection } from 'peerjs';
import './App.css';
import { fetchAllNews, saveNewsCache, loadNewsCache, timeAgo, type NewsItem } from './news';
import { enablePushNotifications, showSWNotification } from './pwa';
import { translateText, detectLang, langName } from './translate';
import { TicTacToe } from './MiniGames';
import { Gallery } from './Gallery';
import { detectDevice, type DeviceType } from './device';
import {
  DEFAULT_SETTINGS, type UserSettings,
  hashPin, registerBiometric, verifyBiometric, isBiometricAvailable,
  getAutoTheme,
} from './settings';
import {
  fetchRates, fetchWeather, fetchStocks, askAI, checkAchievements,
  startVoiceInput, type CurrencyRate, type WeatherData, type Stock,
} from './extras';

// ============ CRYPTO ============
const XOR_KEY = 'TCKHUB_V7_SECRET_2026';
const enc = (data: any, method: string) => {
  const t = JSON.stringify(data);
  const salt = method === 'AES-256' ? 'A::' : method === 'ChaCha20' ? 'C::' : 'X::';
  let r = '';
  for (let i = 0; i < t.length; i++) r += String.fromCharCode(t.charCodeAt(i) ^ XOR_KEY.charCodeAt(i % XOR_KEY.length));
  return btoa(encodeURIComponent(salt + r));
};
const dec = (p: string) => {
  try {
    const d = decodeURIComponent(atob(p)).replace(/^(A::|C::|X::)/, '');
    let r = '';
    for (let i = 0; i < d.length; i++) r += String.fromCharCode(d.charCodeAt(i) ^ XOR_KEY.charCodeAt(i % XOR_KEY.length));
    return JSON.parse(r);
  } catch { return null; }
};

// ============ UTILS ============
const uid = () => Math.random().toString(36).substring(2, 10);
const initial = (s: string) => (s || '?').trim().charAt(0).toUpperCase();
const vib = (ms = 20) => { try { navigator.vibrate?.(ms); } catch {} };
const fmtTime = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
const fmtSize = (b: number) => b < 1024 ? b + ' B' : b < 1024 * 1024 ? (b / 1024).toFixed(1) + ' KB' : (b / 1024 / 1024).toFixed(1) + ' MB';
const fmtLastSeen = (t: number) => {
  const d = Date.now() - t;
  if (d < 60000) return 'только что';
  if (d < 3600000) return `${Math.floor(d / 60000)} мин`;
  if (d < 86400000) return `${Math.floor(d / 3600000)} ч`;
  return new Date(t).toLocaleDateString();
};
const fmtListTime = (t: number) => {
  const d = new Date(t); const now = new Date();
  const diff = now.getTime() - t;
  if (diff < 86400000 && d.getDate() === now.getDate()) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (diff < 604800000) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { day: '2-digit', month: '2-digit' });
};
const fmtFullTime = (t: number) => new Date(t).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const getFileIcon = (mime: string, name: string) => {
  if (mime.startsWith('image/')) return '🖼';
  if (mime.startsWith('video/')) return '🎬';
  if (mime.startsWith('audio/')) return '🎵';
  if (mime.includes('pdf') || name.endsWith('.pdf')) return '📕';
  if (name.match(/\.(doc|docx)$/)) return '📘';
  if (name.match(/\.(xls|xlsx)$/)) return '📗';
  if (name.match(/\.(zip|rar|7z)$/)) return '📦';
  return '📄';
};

// ============ ICONS ============
const I = {
  Back: () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>,
  Search: ({ size = 18 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><line x1="20" y1="20" x2="16.65" y2="16.65" /></svg>,
  Msg: ({ size = 26 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></svg>,
  Globe: ({ size = 26 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></svg>,
  Settings: ({ size = 26 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>,
  User: ({ size = 26 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>,
  Send: ({ size = 18 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>,
  X: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>,
  Clip: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>,
  Mic: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></svg>,
  Phone: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>,
  PhoneOff: ({ size = 26 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91" /><line x1="23" y1="1" x2="1" y2="23" /></svg>,
  Video: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" ry="2" /></svg>,
  Trash: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>,
  Copy: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>,
  Pin: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="17" x2="12" y2="22" /><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24z" /></svg>,
  Smile: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><line x1="9" y1="9" x2="9.01" y2="9" /><line x1="15" y1="9" x2="15.01" y2="9" /></svg>,
  Bell: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>,
  BellOff: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13.73 21a2 2 0 0 1-3.46 0" /><path d="M18.63 13A17.89 17.89 0 0 1 18 8" /><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14" /><path d="M18 8a6 6 0 0 0-9.33-5" /><line x1="1" y1="1" x2="23" y2="23" /></svg>,
  Shield: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>,
  Check: ({ size = 14 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>,
  CheckDouble: ({ size = 15 }: any) => <svg width={size} height={size - 2} viewBox="0 0 26 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 13 5 17 13 6" /><polyline points="9 13 13 17 21 6" /></svg>,
  Logout: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>,
  Link: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>,
  Plus: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>,
  Refresh: ({ size = 20 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></svg>,
  MoreDots: ({ size = 20 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="2" /><circle cx="12" cy="5" r="2" /><circle cx="12" cy="19" r="2" /></svg>,
  Reply: ({ size = 20 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 17 4 12 9 7" /><path d="M20 18v-2a4 4 0 0 0-4-4H4" /></svg>,
  Edit: ({ size = 20 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>,
  Forward: ({ size = 20 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 17 20 12 15 7" /><path d="M4 18v-2a4 4 0 0 1 4-4h12" /></svg>,
  Archive: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="21 8 21 21 3 21 3 8" /><rect x="1" y="3" width="22" height="5" /><line x1="10" y1="12" x2="14" y2="12" /></svg>,
  Users: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>,
  UserPlus: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" y1="8" x2="19" y2="14" /><line x1="22" y1="11" x2="16" y2="11" /></svg>,
  Chevron: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{opacity:0.35}}><polyline points="9 18 15 12 9 6" /></svg>,
  Megaphone: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" /></svg>,
};

const IExtra = {
  File: ({ size = 20 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><polyline points="13 2 13 9 20 9" /></svg>,
  Music: ({ size = 20 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>,
  Screen: ({ size = 20 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></svg>,
  Timer: ({ size = 20 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>,
  Grid: ({ size = 20 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>,
  Gamepad: ({ size = 20 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="6" y1="12" x2="10" y2="12" /><line x1="8" y1="10" x2="8" y2="14" /><line x1="15" y1="13" x2="15.01" y2="13" /><line x1="18" y1="11" x2="18.01" y2="11" /><rect x="2" y="6" width="20" height="12" rx="2" /></svg>,
  Translate: ({ size = 14 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 8l6 6" /><path d="M4 14h6v6" /><path d="M2 5h12" /><path d="M7 2h1" /><path d="M22 22l-5-10-5 10" /><path d="M14 18h6" /></svg>,
  Wallpaper: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>,
  Chart: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>,
  Trophy: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>,
  Bookmark: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>,
  Bot: ({ size = 22 }: any) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="8" width="16" height="12" rx="2"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/><path d="M9 17h6"/><line x1="12" y1="8" x2="12" y2="5"/><circle cx="12" cy="4" r="1.5"/></svg>,
};

// ============ TYPES ============
interface Reaction { emoji: string; by: string; }
interface ReplyTo { id: string; senderName: string; text: string; type: string; }
interface PollOption { id: string; text: string; votes: string[]; }
interface Poll { id: string; question: string; options: PollOption[]; }
interface Msg {
  id: string; sender: 'me' | 'friend' | 'system';
  senderName: string; type: 'text' | 'image' | 'audio' | 'file' | 'music' | 'game' | 'ai' | 'poll' | 'dice';
  content: string; timestamp: number;
  delivered?: boolean; read?: boolean; readAt?: number;
  reactions?: Reaction[]; duration?: number;
  fileName?: string; fileSize?: number; fileMime?: string;
  musicTitle?: string; musicArtist?: string; musicUrl?: string;
  expiresAt?: number; gameData?: { board: string[]; next: string };
  edited?: boolean; editedAt?: number;
  replyTo?: ReplyTo; forwarded?: boolean; forwardedFrom?: string;
  translated?: string; translatedLang?: string;
  poll?: Poll; diceValue?: number;
}
interface Chat {
  id: string; name: string; isGroup: boolean; isChannel: boolean;
  peers: string[]; roles: Record<string, 'admin' | 'member'>;
  messages: Msg[]; unreadCount: number;
  pinnedMsgIds?: string[];
  starred?: boolean; muted?: boolean; archived?: boolean;
  disappearAfter?: number; wallpaper?: string;
  isAi?: boolean; isNotes?: boolean;
}
interface Contact { peerId: string; displayName: string; lastSeen: number; online?: boolean; avatar?: string; }
interface Reminder { id: string; text: string; time: number; }

type Theme = 'dark' | 'light';
type Tab = 'chats' | 'contacts' | 'news' | 'dashboard' | 'achievements' | 'tools' | 'settings' | 'profile';
type CallState = 'idle' | 'calling' | 'receiving' | 'active';
type GroupCallState = 'idle' | 'active';

const QUICK_REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '🔥'];
const EMOJI_LIST = ['😀','😃','😄','😁','😆','😅','😂','🤣','🥰','😍','😘','😎','🤔','🤨','😐','😴','🥳','😭','😡','🤯','👍','👎','👏','🙏','💪','🤝','❤️','🧡','💛','💚','💙','💜','🖤','🔥','✨','⭐','🌟','💯','🎉','🎊','🎁','🍕','🍔','☕','🎮','⚽','🏀','🎵','🎬'];
const ACCENT_COLORS = ['#007aff','#34c759','#ff9500','#ff3b30','#af52de','#ff2d55','#5856d6','#5ac8fa','#ffcc00','#00c7be'];
const NEWS_CATEGORIES = ['Все', 'Україна', 'Технології', 'Світ', 'Бізнес'];
const NEWS_PER_PAGE = 15;
const DISAPPEAR_OPTIONS = [0, 30, 300, 3600, 86400];
const FOLDERS = ['Все', 'Личные', 'Группы', 'Каналы', '⭐'];
const TRANSLATE_LANGS = ['ru', 'uk', 'en', 'pl', 'de', 'fr', 'es'];
const CITIES = ['Київ', 'Львів', 'Одеса', 'Харків', 'Дніпро', 'Варшава', 'Лондон', 'Нью-Йорк', 'Берлін', 'Париж'];
const FONTS: { id: UserSettings['fontFamily']; name: string; css: string }[] = [
  { id: 'sf', name: 'SF Pro (Apple)', css: '-apple-system, "SF Pro Text", system-ui, sans-serif' },
  { id: 'inter', name: 'Inter', css: '"Inter", system-ui, sans-serif' },
  { id: 'roboto', name: 'Roboto', css: '"Roboto", system-ui, sans-serif' },
  { id: 'serif', name: 'Serif', css: 'Georgia, "Times New Roman", serif' },
  { id: 'mono', name: 'Monospace', css: '"SF Mono", Monaco, "Menlo", monospace' },
];

// ============ APP ============
export default function App() {
  const [device, setDevice] = useState<DeviceType>('pc');
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [locked, setLocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinMode, setPinMode] = useState<'setup' | 'confirm' | 'enter'>('setup');
  const [pinFirst, setPinFirst] = useState('');
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  const [authed, setAuthed] = useState(false);
  const [myId, setMyId] = useState('');
  const [myName, setMyName] = useState('');
  const [myAvatar, setMyAvatar] = useState<string>('');
  const [contacts, setContacts] = useState<Record<string, Contact>>({});
  const [chats, setChats] = useState<Record<string, Chat>>({});
  const [activeChat, setActiveChat] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('chats');
  const [searchQ, setSearchQ] = useState('');
  const [chatSearch, setChatSearch] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [input, setInput] = useState('');
  const [msgMenu, setMsgMenu] = useState<Msg | null>(null);
  const [photoView, setPhotoView] = useState<string | null>(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [folder, setFolder] = useState('Все');

  // ПАКЕТ A
  const [replyingTo, setReplyingTo] = useState<Msg | null>(null);
  const [editingMsg, setEditingMsg] = useState<Msg | null>(null);
  const [forwardingMsg, setForwardingMsg] = useState<Msg | null>(null);
  const [deleteMenu, setDeleteMenu] = useState<{ type: 'chat' | 'msg'; id: string } | null>(null);

  // ПАКЕТ B
  const [readInfo, setReadInfo] = useState<string | null>(null);

  // ПАКЕТ C
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [targetLang, setTargetLang] = useState('ru');
  const [showLangPicker, setShowLangPicker] = useState(false);

  // ОБОИ
  const [showWallpaperPicker, setShowWallpaperPicker] = useState(false);
  const wallpaperInput = useRef<HTMLInputElement>(null);

  // МЕДИА
  const [showMediaTabs, setShowMediaTabs] = useState(false);
  const [mediaTab, setMediaTab] = useState<'photos' | 'videos' | 'files' | 'links'>('photos');

  // МАССОВАЯ
  const [showMassSend, setShowMassSend] = useState(false);
  const [massSelected, setMassSelected] = useState<Set<string>>(new Set());
  const [massText, setMassText] = useState('');

  // ОТЛОЖЕННАЯ
  const [showSchedule, setShowSchedule] = useState(false);
  const [scheduleTime, setScheduleTime] = useState('18:00');

  // НАПОМИНАНИЯ
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [activeReminder, setActiveReminder] = useState<Reminder | null>(null);

  // ОПРОСЫ
  const [showPollCreator, setShowPollCreator] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);

  // ГОЛОС
  const [voiceListening, setVoiceListening] = useState(false);
  const voiceRec = useRef<any>(null);

  // AI
  const [aiThinking, setAiThinking] = useState(false);

  // ШРИФТ
  const [fontFamily, setFontFamily] = useState<UserSettings['fontFamily']>('sf');
  const [fontSize, setFontSize] = useState(100);
  const [autoTheme, setAutoTheme] = useState(false);
  const [autoLockMin, setAutoLockMin] = useState(5);

  // DASHBOARD
  const [rates, setRates] = useState<CurrencyRate[]>([]);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [dashLoading, setDashLoading] = useState(false);
  const [selectedCity, setSelectedCity] = useState('Київ');
  const [showCityPicker, setShowCityPicker] = useState(false);

  // СТАТИСТИКА
  const [myStats, setMyStats] = useState({ totalMsgs: 0, totalChats: 0, streak: 0, hasCalls: false, hasGroupCall: false });

  // ТЕМА
  const [theme, setTheme] = useState<Theme>('light');
  const [accent, setAccent] = useState('#007aff');
  const [encMethod, setEncMethod] = useState<'AES-256' | 'ChaCha20' | 'XOR'>('XOR');
  const [allowCalls, setAllowCalls] = useState(true);
  const [notifOn, setNotifOn] = useState(false);

  // НОВОСТИ
  const [news, setNews] = useState<NewsItem[]>([]);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsLoadingMore, setNewsLoadingMore] = useState(false);
  const [newsProgress, setNewsProgress] = useState({ loaded: 0, total: 0 });
  const [activeNews, setActiveNews] = useState<string | null>(null);
  const [newsCategory, setNewsCategory] = useState('Все');
  const [newsSearch, setNewsSearch] = useState('');
  const [newsPage, setNewsPage] = useState(1);
  const [newsRefreshing, setNewsRefreshing] = useState(false);
  const [lastNewsUpdate, setLastNewsUpdate] = useState(0);
  const newsScrollRef = useRef<HTMLDivElement>(null);
  const newsLoadingRef = useRef(false);

  // МОДАЛКИ
  const [showNewChat, setShowNewChat] = useState(false);
  const [newChatType, setNewChatType] = useState<'group' | 'channel'>('group');
  const [newChatName, setNewChatName] = useState('');
  const [addContactId, setAddContactId] = useState('');
  const [showAddMember, setShowAddMember] = useState(false);
  const [viewProfile, setViewProfile] = useState<string | null>(null);
  const [chatMenuOpen, setChatMenuOpen] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [showGame, setShowGame] = useState(false);
  const [showFileMenu, setShowFileMenu] = useState(false);
  const [showMusicModal, setShowMusicModal] = useState(false);
  const [musicTitle, setMusicTitle] = useState('');
  const [musicArtist, setMusicArtist] = useState('');
  const [musicUrl, setMusicUrl] = useState('');
  const [showDisappearMenu, setShowDisappearMenu] = useState(false);
  const [pwaPrompt, setPwaPrompt] = useState<any>(null);
  const [showPwaBanner, setShowPwaBanner] = useState(false);

  // ЗВОНКИ
  const [callState, setCallState] = useState<CallState>('idle');
  const [callType, setCallType] = useState<'audio' | 'video'>('audio');
  const [incoming, setIncoming] = useState<{ call: MediaConnection; name: string } | null>(null);
  const [callName, setCallName] = useState('');
  const [callTime, setCallTime] = useState(0);
  const [micOff, setMicOff] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);

  const [groupCall, setGroupCall] = useState<GroupCallState>('idle');
  const [groupParticipants, setGroupParticipants] = useState<{ id: string; name: string; stream?: MediaStream }[]>([]);
  const groupRefs = useRef<Map<string, MediaConnection>>(new Map());

  const [gameState, setGameState] = useState<{ board: string[]; next: string } | null>(null);
  const [typing, setTyping] = useState<Record<string, string>>({});
  const [recording, setRecording] = useState(false);
  const [recTime, setRecTime] = useState(0);
  const [toast, setToast] = useState('');

  // REFS
  const peerRef = useRef<Peer | null>(null);
  const conns = useRef<Map<string, DataConnection>>(new Map());
  const chatScroll = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const avatarInput = useRef<HTMLInputElement>(null);
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const currentCall = useRef<MediaConnection | null>(null);
  const localStream = useRef<MediaStream | null>(null);
  const screenStream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const audioChunks = useRef<Blob[]>([]);
  const typingTimer = useRef<any>(null);
  const callTimer = useRef<any>(null);
  const recTimer = useRef<any>(null);
  const disappearTimer = useRef<any>(null);
  const longPressTimer = useRef<any>(null);
  const reminderTimer = useRef<any>(null);
  const autoLockTimer = useRef<any>(null);

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2500); };

  // ============ INIT ============
  useEffect(() => {
    setDevice(detectDevice());
    const t = (localStorage.getItem('theme') as Theme) || 'light';
    setTheme(t);
    document.documentElement.setAttribute('data-theme', t);
    const a = localStorage.getItem('accent') || '#007aff';
    setAccent(a);
    document.documentElement.style.setProperty('--blue', a);
    const e = localStorage.getItem('enc') as any;
    if (e) setEncMethod(e);
    const n = localStorage.getItem('notif') === '1';
    setNotifOn(n);
    setMyAvatar(localStorage.getItem('myAvatar') || '');
    setTargetLang(localStorage.getItem('targetLang') || 'ru');
    setSelectedCity(localStorage.getItem('weatherCity') || 'Київ');

    try {
      const s = JSON.parse(localStorage.getItem('settings') || '{}');
      setSettings({ ...DEFAULT_SETTINGS, ...s });
      setFontFamily(s.fontFamily || 'sf');
      setFontSize(s.fontSize || 100);
      setAutoTheme(s.autoTheme || false);
      setAutoLockMin(s.autoLockMinutes || 5);
    } catch {}

    try {
      const r = JSON.parse(localStorage.getItem('reminders') || '[]');
      setReminders(r);
    } catch {}

    isBiometricAvailable().then(setBiometricAvailable);

    let saved: any[] = [];
    try { saved = JSON.parse(localStorage.getItem('accounts') || '[]'); } catch {}
    if (saved.length) {
      setMyId(saved[0].id);
      setMyName(saved[0].name);
      setAuthed(true);
      loadChats(saved[0].id);
      initPeer(saved[0].id);
      try { setContacts(JSON.parse(localStorage.getItem(`contacts_${saved[0].id}`) || '{}')); } catch {}
    }

    window.addEventListener('beforeinstallprompt', (e: any) => {
      e.preventDefault();
      setPwaPrompt(e);
      if (!localStorage.getItem('pwa_dismissed')) {
        setTimeout(() => setShowPwaBanner(true), 5000);
      }
    });

    const params = new URLSearchParams(window.location.search);
    const addId = params.get('add');
    if (addId && addId !== saved[0]?.id) {
      setTimeout(() => {
        setTab('contacts');
        setAddContactId(addId);
        showToast(`Приглашение: подключиться к ${addId}?`);
      }, 1000);
    }
  }, []);

  useEffect(() => {
    if (!autoTheme) return;
    const apply = () => {
      const t = getAutoTheme();
      setTheme(t);
      document.documentElement.setAttribute('data-theme', t);
    };
    apply();
    const i = setInterval(apply, 60000);
    return () => clearInterval(i);
  }, [autoTheme]);

  useEffect(() => {
    const f = FONTS.find(x => x.id === fontFamily);
    if (f) {
      document.documentElement.style.setProperty('--app-font', f.css);
      document.body.style.fontFamily = f.css;
    }
    document.documentElement.style.setProperty('--font-scale', String(fontSize / 100));
  }, [fontFamily, fontSize]);

  useEffect(() => {
    const s: UserSettings = { ...settings, fontFamily, fontSize, autoTheme, autoLockMinutes: autoLockMin };
    localStorage.setItem('settings', JSON.stringify(s));
  }, [fontFamily, fontSize, autoTheme, autoLockMin, settings]);

  useEffect(() => {
    if (!settings.pinEnabled) return;
    const resetTimer = () => {
      clearTimeout(autoLockTimer.current);
      autoLockTimer.current = setTimeout(() => {
        if (authed && settings.pinEnabled) {
          setLocked(true);
          setPinInput('');
          setPinMode('enter');
        }
      }, autoLockMin * 60000);
    };
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach(e => document.addEventListener(e, resetTimer));
    resetTimer();
    return () => {
      events.forEach(e => document.removeEventListener(e, resetTimer));
      clearTimeout(autoLockTimer.current);
    };
  }, [settings.pinEnabled, autoLockMin, authed]);

  useEffect(() => {
    clearInterval(reminderTimer.current);
    if (!settings.remindersEnabled) return;
    reminderTimer.current = setInterval(() => {
      const now = Date.now();
      const due = reminders.filter(r => r.time <= now && r.time > now - 60000);
      if (due.length > 0) {
        setActiveReminder(due[0]);
        setReminders(prev => prev.filter(r => r.id !== due[0].id));
        if (notifOn) { try { showSWNotification('⏰ Напоминание', due[0].text); } catch {} }
        setTimeout(() => setActiveReminder(null), 8000);
      }
    }, 10000);
    return () => clearInterval(reminderTimer.current);
  }, [reminders, notifOn, settings.remindersEnabled]);

  useEffect(() => {
    let total = 0;
    const days = new Set<string>();
    Object.values(chats).forEach(c => {
      total += c.messages.length;
      c.messages.forEach(m => days.add(new Date(m.timestamp).toDateString()));
    });
    setMyStats(prev => ({
      ...prev, totalMsgs: total, totalChats: Object.keys(chats).length,
      streak: days.size, hasCalls: prev.hasCalls || callState !== 'idle',
    }));
  }, [chats, callState]);

  useEffect(() => {
    disappearTimer.current = setInterval(() => {
      setChats(p => {
        let changed = false;
        const u = { ...p };
        Object.keys(u).forEach(cid => {
          const c = u[cid];
          const filtered = c.messages.filter(m => !m.expiresAt || m.expiresAt > Date.now());
          if (filtered.length !== c.messages.length) {
            u[cid] = { ...c, messages: filtered };
            changed = true;
          }
        });
        return changed ? u : p;
      });
    }, 5000);
    return () => clearInterval(disappearTimer.current);
  }, []);

  useEffect(() => {
    const cleanup = () => {
      conns.current.forEach(c => { try { c.close(); } catch {} });
      groupRefs.current.forEach(c => { try { c.close(); } catch {} });
      try { peerRef.current?.destroy(); } catch {}
      try { localStream.current?.getTracks().forEach(t => t.stop()); } catch {}
      try { screenStream.current?.getTracks().forEach(t => t.stop()); } catch {}
    };
    window.addEventListener('beforeunload', cleanup);
    return () => window.removeEventListener('beforeunload', cleanup);
  }, []);

  // ============ HELPERS ============
  const setThemeF = (t: Theme) => { setTheme(t); localStorage.setItem('theme', t); document.documentElement.setAttribute('data-theme', t); };
  const setAccentF = (c: string) => { setAccent(c); localStorage.setItem('accent', c); document.documentElement.style.setProperty('--blue', c); };
  const setEncF = (m: typeof encMethod) => { setEncMethod(m); localStorage.setItem('enc', m); };
  const setCityF = (c: string) => { setSelectedCity(c); localStorage.setItem('weatherCity', c); setShowCityPicker(false); };

  const loadChats = (id: string) => {
    try { const c = localStorage.getItem(`chats_${id}`); if (c) setChats(JSON.parse(c)); } catch {}
  };

  useEffect(() => {
    if (!myId) return;
    try { localStorage.setItem(`chats_${myId}`, JSON.stringify(chats)); }
    catch { showToast('Память заполнена'); }
  }, [chats, myId]);

  useEffect(() => {
    if (myId && Object.keys(contacts).length)
      localStorage.setItem(`contacts_${myId}`, JSON.stringify(contacts));
  }, [contacts, myId]);

  useEffect(() => {
    if (chatScroll.current) chatScroll.current.scrollTop = chatScroll.current.scrollHeight;
  }, [chats, activeChat]);

  // ============ PIN ============
  const setupPin = async (pin: string) => {
    if (pinMode === 'setup') { setPinFirst(pin); setPinInput(''); setPinMode('confirm'); return; }
    if (pinMode === 'confirm') {
      if (pin === pinFirst) {
        const hash = await hashPin(pin);
        setSettings(prev => ({ ...prev, pinEnabled: true, pinHash: hash }));
        setPinInput(''); setPinMode('setup'); setPinFirst('');
        showToast('PIN установлен ✓');
      } else {
        setPinInput(''); setPinFirst(''); setPinMode('setup');
        showToast('PIN не совпадает');
      }
    }
  };

  const checkPin = async (pin: string) => {
    const hash = await hashPin(pin);
    if (hash === settings.pinHash) { setLocked(false); setPinInput(''); }
    else { setPinInput(''); vib(200); showToast('Неверный PIN'); }
  };

  const handlePinKey = async (key: string) => {
    if (key === 'del') { setPinInput(p => p.slice(0, -1)); return; }
    if (key === 'bio') {
      const ok = await verifyBiometric();
      if (ok) { setLocked(false); setPinInput(''); } else showToast('Не удалось');
      return;
    }
    if (pinInput.length >= 4) return;
    const next = pinInput + key;
    setPinInput(next);
    if (next.length === 4) setTimeout(() => { if (locked) checkPin(next); else setupPin(next); }, 200);
  };

  const disablePin = () => {
    if (!confirm('Отключить PIN?')) return;
    setSettings(prev => ({ ...prev, pinEnabled: false, pinHash: '' }));
    showToast('PIN отключён');
  };

  const enableBiometric = async () => {
    if (!biometricAvailable) { showToast('Биометрия недоступна'); return; }
    const ok = await registerBiometric(myId);
    if (ok) { setSettings(prev => ({ ...prev, biometricEnabled: true })); showToast('Face ID включён'); }
    else showToast('Не удалось');
  };

  const panicWipe = () => {
    if (!confirm('⚠️ СТЕРЕТЬ ВСЁ?')) return;
    if (!confirm('Точно? Отменить нельзя!')) return;
    localStorage.clear(); sessionStorage.clear();
    try { peerRef.current?.destroy(); } catch {}
    window.location.reload();
  };

  // ============ AI ============
  const openAiChat = () => {
    const id = 'ai_assistant';
    if (!chats[id]) {
      setChats(p => ({ ...p, [id]: { id, name: '🤖 AI Ассистент', isGroup: false, isChannel: false, isAi: true, peers: [], roles: {}, messages: [{ id: uid(), sender: 'friend', senderName: '🤖 AI', type: 'ai', content: 'Привет! Я AI-ассистент. Спроси что угодно — переведу, объясню, помогу с кодом, посчитаю.', timestamp: Date.now() }], unreadCount: 0 } }));
    }
    setActiveChat(id); setTab('chats');
  };

  const sendAiMessage = async (text: string) => {
    if (!text.trim() || !activeChat) return;
    const chat = chats[activeChat];
    const userMsgId = uid();
    setChats(p => ({ ...p, [activeChat]: { ...p[activeChat], messages: [...p[activeChat].messages, { id: userMsgId, sender: 'me', senderName: myName, type: 'text', content: text, timestamp: Date.now(), delivered: true }] } }));
    setInput(''); setAiThinking(true);
    const history = chat.messages.filter(m => m.type === 'text' || m.type === 'ai').slice(-6).map(m => ({ role: m.sender === 'me' ? 'user' : 'assistant', content: m.content }));
    try {
      const reply = await askAI(text, history);
      const aiMsgId = uid();
      setChats(p => ({ ...p, [activeChat]: { ...p[activeChat], messages: [...p[activeChat].messages, { id: aiMsgId, sender: 'friend', senderName: '🤖 AI', type: 'ai', content: reply, timestamp: Date.now(), delivered: true }] } }));
    } catch { showToast('AI не ответил'); }
    finally { setAiThinking(false); }
  };

  // ============ NOTES / SAVED ============
  const openNotes = () => {
    const id = 'my_notes';
    if (!chats[id]) setChats(p => ({ ...p, [id]: { id, name: '📝 Мои заметки', isGroup: false, isChannel: false, isNotes: true, peers: [], roles: {}, messages: [], unreadCount: 0 } }));
    setActiveChat(id); setTab('chats');
  };

  const openSaved = () => {
    const id = 'saved_messages';
    if (!chats[id]) setChats(p => ({ ...p, [id]: { id, name: '💾 Сохранённые', isGroup: false, isChannel: false, isNotes: true, peers: [], roles: {}, messages: [], unreadCount: 0 } }));
    setActiveChat(id); setTab('chats');
  };

  const saveMessage = (msg: Msg) => {
    const id = 'saved_messages';
    const copyId = uid();
    setChats(p => {
      const target = p[id] || { id, name: '💾 Сохранённые', isGroup: false, isChannel: false, isNotes: true, peers: [], roles: {}, messages: [], unreadCount: 0 };
      return { ...p, [id]: { ...target, messages: [...target.messages, { id: copyId, sender: 'me', senderName: 'Вы', type: msg.type, content: msg.content, timestamp: Date.now(), delivered: true, forwarded: true, forwardedFrom: msg.senderName, fileName: msg.fileName, fileSize: msg.fileSize, fileMime: msg.fileMime, musicTitle: msg.musicTitle, musicArtist: msg.musicArtist, musicUrl: msg.musicUrl }] } };
    });
    showToast('💾 Сохранено'); setMsgMenu(null);
  };

  // ============ МАССОВАЯ ============
  const toggleMassSelect = (id: string) => {
    setMassSelected(prev => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  const doMassSend = () => {
    if (!massText.trim() || massSelected.size === 0) return;
    let count = 0;
    massSelected.forEach(chatId => {
      const chat = chats[chatId];
      if (!chat) return;
      const msgId = uid();
      const packet = { chatId: chat.id, isGroup: chat.isGroup, isChannel: chat.isChannel, groupName: chat.name, groupPeers: chat.peers, roles: chat.roles, name: myName, type: 'text', content: massText, msgId, timestamp: Date.now() };
      const encrypted = enc(packet, encMethod);
      const targets = chat.isGroup ? chat.peers : [chat.id];
      targets.forEach(p => { if (p !== myId) try { conns.current.get(p)?.send(encrypted); } catch {} });
      setChats(p => { const u = { ...p }; u[chatId] = { ...u[chatId], messages: [...u[chatId].messages, { id: msgId, sender: 'me', senderName: myName, type: 'text', content: massText, timestamp: Date.now(), delivered: true }] }; return u; });
      count++;
    });
    showToast(`Отправлено в ${count} чатов`);
    setMassText(''); setMassSelected(new Set()); setShowMassSend(false);
  };

  // ============ ОТЛОЖЕННАЯ ============
  const scheduleMessage = (when: string) => {
    if (!input.trim() || !activeChat) return;
    const [h, m] = when.split(':').map(Number);
    const now = new Date();
    const target = new Date();
    target.setHours(h, m, 0, 0);
    if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
    const delay = target.getTime() - now.getTime();
    const chatId = activeChat;
    const text = input.trim();
    setTimeout(() => {
      const chat = chats[chatId];
      if (!chat) return;
      const msgId = uid();
      const packet = { chatId: chat.id, isGroup: chat.isGroup, isChannel: chat.isChannel, groupName: chat.name, groupPeers: chat.peers, roles: chat.roles, name: myName, type: 'text', content: text, msgId, timestamp: Date.now() };
      const encrypted = enc(packet, encMethod);
      const targets = chat.isGroup ? chat.peers : [chat.id];
      targets.forEach(p => { if (p !== myId) try { conns.current.get(p)?.send(encrypted); } catch {} });
      setChats(p => { const u = { ...p }; u[chatId] = { ...u[chatId], messages: [...u[chatId].messages, { id: msgId, sender: 'me', senderName: myName, type: 'text', content: text, timestamp: Date.now(), delivered: true }] }; return u; });
    }, delay);
    setInput(''); setShowSchedule(false);
    showToast(`⏰ Отправится в ${when}`);
  };

  // ============ BLOCK ============
  const blockUser = (id: string) => {
    setSettings(prev => ({ ...prev, blockedUsers: [...prev.blockedUsers, id] }));
    try { conns.current.get(id)?.close(); } catch {}
    conns.current.delete(id);
    showToast('Заблокирован');
  };
  const unblockUser = (id: string) => {
    setSettings(prev => ({ ...prev, blockedUsers: prev.blockedUsers.filter(x => x !== id) }));
    showToast('Разблокирован');
  };

  // ============ ГОЛОС ============
  const toggleVoiceInput = () => {
    if (voiceListening) { try { voiceRec.current?.stop(); } catch {} setVoiceListening(false); return; }
    const rec = startVoiceInput(
      (text) => { setInput(prev => prev + (prev ? ' ' : '') + text); showToast('🎤 Распознано'); },
      () => setVoiceListening(false)
    );
    if (!rec) { showToast('Голосовой ввод не поддерживается'); return; }
    voiceRec.current = rec;
    setVoiceListening(true);
  };

  // ============ ОПРОСЫ ============
  const sendPoll = () => {
    if (!pollQuestion.trim() || pollOptions.filter(o => o.trim()).length < 2) {
      showToast('Нужен вопрос и 2+ варианта');
      return;
    }
    const poll: Poll = {
      id: uid(),
      question: pollQuestion.trim(),
      options: pollOptions.filter(o => o.trim()).map(o => ({ id: uid(), text: o.trim(), votes: [] })),
    };
    if (!activeChat) return;
    const msgId = uid();
    const chat = chats[activeChat];
    const packet = { chatId: chat.id, isGroup: chat.isGroup, isChannel: chat.isChannel, groupName: chat.name, groupPeers: chat.peers, roles: chat.roles, name: myName, type: 'poll', content: poll.question, poll, msgId, timestamp: Date.now() };
    const encrypted = enc(packet, encMethod);
    const targets = chat.isGroup ? chat.peers : [chat.id];
    targets.forEach(p => { if (p !== myId) try { conns.current.get(p)?.send(encrypted); } catch {} });
    setChats(p => ({ ...p, [activeChat]: { ...p[activeChat], messages: [...p[activeChat].messages, { id: msgId, sender: 'me', senderName: myName, type: 'poll', content: poll.question, poll, timestamp: Date.now(), delivered: true }] } }));
    setPollQuestion(''); setPollOptions(['', '']); setShowPollCreator(false);
    showToast('Опрос создан');
  };

  const votePoll = (msgId: string, optionId: string) => {
    if (!activeChat) return;
    const chat = chats[activeChat];
    const msg = chat.messages.find(m => m.id === msgId);
    if (!msg?.poll) return;
    const updatedPoll: Poll = {
      ...msg.poll,
      options: msg.poll.options.map(o => ({
        ...o,
        votes: o.id === optionId
          ? (o.votes.includes(myName) ? o.votes.filter(v => v !== myName) : [...o.votes.filter(v => v !== myName), myName])
          : o.votes.filter(v => v !== myName),
      })),
    };
    const packet = enc({ type: 'poll-update', msgId, poll: updatedPoll, chatId: chat.id, isGroup: chat.isGroup, isChannel: chat.isChannel }, encMethod);
    const targets = chat.isGroup ? chat.peers : [chat.id];
    targets.forEach(p => { if (p !== myId) try { conns.current.get(p)?.send(packet); } catch {} });
    setChats(p => ({ ...p, [activeChat]: { ...p[activeChat], messages: p[activeChat].messages.map(m => m.id === msgId ? { ...m, poll: updatedPoll } : m) } }));
  };

  const rollDice = () => {
    const value = Math.floor(Math.random() * 6) + 1;
    sendMsg({ type: 'dice', content: `🎲 ${value}`, diceValue: value });
  };

  const rollRandom = () => {
    const value = Math.floor(Math.random() * 100) + 1;
    sendMsg({ type: 'dice', content: `🎲 ${value}`, diceValue: value });
  };

  // ============ SEND ============
  const sendMsg = (data: any) => {
    if (!activeChat || !chats[activeChat]) return;
    const chat = chats[activeChat];
    const msgId = uid();
    const disappearAfter = chat.disappearAfter || 0;

    if (chat.isAi && data.type === 'text') { sendAiMessage(data.content); return; }

    const packet = {
      chatId: chat.id, isGroup: chat.isGroup, isChannel: chat.isChannel,
      groupName: chat.name, groupPeers: chat.peers, roles: chat.roles,
      name: myName, type: data.type, content: data.content,
      msgId, timestamp: Date.now(), duration: data.duration,
      fileName: data.fileName, fileSize: data.fileSize, fileMime: data.fileMime,
      musicTitle: data.musicTitle, musicArtist: data.musicArtist, musicUrl: data.musicUrl,
      disappearAfter, replyTo: data.replyTo,
      forwarded: data.forwarded, forwardedFrom: data.forwardedFrom,
      poll: data.poll, diceValue: data.diceValue,
    };

    const encrypted = enc(packet, encMethod);
    const targets = chat.isGroup ? chat.peers : [chat.id];
    targets.forEach(p => { if (p !== myId) try { conns.current.get(p)?.send(encrypted); } catch {} });

    setChats(p => {
      const u = { ...p };
      u[activeChat] = {
        ...u[activeChat],
        messages: [...u[activeChat].messages, {
          id: msgId, sender: 'me', senderName: myName,
          type: data.type, content: data.content, timestamp: Date.now(),
          delivered: true, duration: data.duration,
          fileName: data.fileName, fileSize: data.fileSize, fileMime: data.fileMime,
          musicTitle: data.musicTitle, musicArtist: data.musicArtist, musicUrl: data.musicUrl,
          gameData: data.gameData,
          expiresAt: disappearAfter ? Date.now() + disappearAfter * 1000 : undefined,
          replyTo: data.replyTo, forwarded: data.forwarded, forwardedFrom: data.forwardedFrom,
          poll: data.poll, diceValue: data.diceValue,
        }]
      };
      return u;
    });
  };
    const sendText = () => {
    if (editingMsg) { saveEdit(); return; }
    if (!input.trim()) return;
    let replyTo: ReplyTo | undefined;
    if (replyingTo) {
      replyTo = { id: replyingTo.id, senderName: replyingTo.senderName, text: replyingTo.type === 'text' ? replyingTo.content.substring(0, 80) : `[${replyingTo.type}]`, type: replyingTo.type };
    }
    sendMsg({ type: 'text', content: input.trim(), replyTo });
    setInput(''); setShowEmoji(false); setReplyingTo(null);
  };

  const onType = (v: string) => {
    setInput(v);
    if (!activeChat) return;
    const chat = chats[activeChat];
    if (!chat || chat.isAi || chat.isNotes) return;
    clearTimeout(typingTimer.current);
    const targets = chat.isGroup ? chat.peers : [chat.id];
    targets.forEach(p => { if (p !== myId) try { conns.current.get(p)?.send(enc({ type: 'typing', name: myName, chatId: chat.id, isGroup: chat.isGroup, isChannel: chat.isChannel }, encMethod)); } catch {} });
    typingTimer.current = setTimeout(() => {}, 2000);
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach(f => {
      if (f.size > 5 * 1024 * 1024) { showToast(`${f.name} — макс 5 МБ`); return; }
      const r = new FileReader();
      r.onload = (ev) => {
        if (f.type.startsWith('image/')) {
          const img = new Image();
          img.onload = () => {
            const c = document.createElement('canvas');
            const MAX = 1200;
            let w = img.width, h = img.height;
            if (w > h) { if (w > MAX) { h *= MAX / w; w = MAX; } } else { if (h > MAX) { w *= MAX / h; h = MAX; } }
            c.width = w; c.height = h;
            c.getContext('2d')?.drawImage(img, 0, 0, w, h);
            sendMsg({ type: 'image', content: c.toDataURL('image/jpeg', 0.7) });
          };
          img.src = ev.target?.result as string;
        } else {
          sendMsg({ type: 'file', content: ev.target?.result as string, fileName: f.name, fileSize: f.size, fileMime: f.type || 'application/octet-stream' });
        }
      };
      r.readAsDataURL(f);
    });
    if (fileInput.current) fileInput.current.value = '';
    setShowFileMenu(false);
  };

  const startRec = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(s);
      audioChunks.current = [];
      r.ondataavailable = (e) => audioChunks.current.push(e.data);
      r.onstop = () => {
        const blob = new Blob(audioChunks.current, { type: 'audio/webm' });
        const fr = new FileReader();
        fr.onload = () => sendMsg({ type: 'audio', content: fr.result as string, duration: recTime });
        fr.readAsDataURL(blob);
        s.getTracks().forEach(t => t.stop());
      };
      recorder.current = r;
      r.start();
      setRecording(true); setRecTime(0);
      recTimer.current = setInterval(() => setRecTime(p => { if (p >= 60) { stopRec(); return p; } return p + 1; }), 1000);
    } catch { showToast('Нет доступа к микрофону'); }
  };

  const stopRec = () => {
    if (recorder.current && recording) {
      clearInterval(recTimer.current);
      try { recorder.current.stop(); } catch {}
      setRecording(false);
    }
  };

  const cancelRec = () => {
    if (recorder.current && recording) {
      clearInterval(recTimer.current);
      recorder.current.onstop = null;
      try { recorder.current.stop(); } catch {}
      audioChunks.current = [];
      setRecording(false); setRecTime(0);
    }
  };

  const sendMusic = () => {
    if (!musicUrl.trim()) { showToast('Введите ссылку'); return; }
    sendMsg({ type: 'music', content: musicTitle || 'Трек', musicTitle: musicTitle || 'Без названия', musicArtist: musicArtist || 'Неизвестный', musicUrl: musicUrl.trim() });
    setMusicTitle(''); setMusicArtist(''); setMusicUrl(''); setShowMusicModal(false);
  };

  const startGame = () => {
    const board = Array(9).fill('');
    setGameState({ board, next: 'X' });
    setShowGame(true);
    sendMsg({ type: 'game', content: 'Крестики-нолики', gameData: { board, next: 'X' } });
  };

  const sendGameMove = (board: string[], next: string) => {
    if (!activeChat) return;
    const chat = chats[activeChat];
    const packet = enc({ type: 'game-move', board, next, chatId: chat.id }, encMethod);
    const targets = chat.isGroup ? chat.peers : [chat.id];
    targets.forEach(p => { if (p !== myId) try { conns.current.get(p)?.send(packet); } catch {} });
    setGameState({ board, next });
  };

  const onAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        const SIZE = 200;
        c.width = SIZE; c.height = SIZE;
        const ctx = c.getContext('2d')!;
        const min = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - min) / 2, (img.height - min) / 2, min, min, 0, 0, SIZE, SIZE);
        const b64 = c.toDataURL('image/jpeg', 0.8);
        setMyAvatar(b64);
        localStorage.setItem('myAvatar', b64);
        const packet = enc({ type: 'avatar-update', avatar: b64, name: myName }, encMethod);
        conns.current.forEach(cc => { try { cc.send(packet); } catch {} });
        showToast('Аватар обновлён!');
      };
      img.src = ev.target?.result as string;
    };
    r.readAsDataURL(f);
    if (avatarInput.current) avatarInput.current.value = '';
  };

  const setWallpaper = (chatId: string, wallpaper: string) => {
    setChats(p => ({ ...p, [chatId]: { ...p[chatId], wallpaper } }));
    setShowWallpaperPicker(false); showToast('Обои установлены');
  };

  const removeWallpaper = (chatId: string) => {
    setChats(p => ({ ...p, [chatId]: { ...p[chatId], wallpaper: undefined } }));
    setShowWallpaperPicker(false); showToast('Обои убраны');
  };

  const onWallpaperFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !activeChat) return;
    if (f.size > 3 * 1024 * 1024) { showToast('Максимум 3 МБ'); return; }
    const r = new FileReader();
    r.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        const MAX = 1080;
        let w = img.width, h = img.height;
        if (w > h) { if (w > MAX) { h *= MAX / w; w = MAX; } } else { if (h > MAX) { w *= MAX / h; h = MAX; } }
        c.width = w; c.height = h;
        c.getContext('2d')?.drawImage(img, 0, 0, w, h);
        setWallpaper(activeChat, `url(${c.toDataURL('image/jpeg', 0.7)})`);
      };
      img.src = ev.target?.result as string;
    };
    r.readAsDataURL(f);
    if (wallpaperInput.current) wallpaperInput.current.value = '';
  };

  const setDisappear = (seconds: number) => {
    if (!activeChat) return;
    setChats(p => ({ ...p, [activeChat]: { ...p[activeChat], disappearAfter: seconds } }));
    setShowDisappearMenu(false);
    const labels: any = { 0: 'Выключено', 30: '30 секунд', 300: '5 минут', 3600: '1 час', 86400: '24 часа' };
    showToast(`⏱ ${labels[seconds]}`);
  };

  const toggleStar = (chatId: string) => setChats(p => ({ ...p, [chatId]: { ...p[chatId], starred: !p[chatId].starred } }));
  const toggleMute = (chatId: string) => setChats(p => ({ ...p, [chatId]: { ...p[chatId], muted: !p[chatId].muted } }));
  const toggleArchive = (chatId: string) => setChats(p => ({ ...p, [chatId]: { ...p[chatId], archived: !p[chatId].archived } }));

  const addReaction = (msg: Msg, emoji: string) => {
    if (!activeChat || !chats[activeChat]) return;
    const chat = chats[activeChat];
    const targets = chat.isGroup ? chat.peers : [chat.id];
    targets.forEach(p => { if (p !== myId) try { conns.current.get(p)?.send(enc({ type: 'reaction', msgId: msg.id, emoji, by: myName, chatId: chat.id, isGroup: chat.isGroup, isChannel: chat.isChannel }, encMethod)); } catch {} });
    setChats(p => { const u = { ...p }; u[activeChat] = { ...u[activeChat], messages: u[activeChat].messages.map(m => m.id !== msg.id ? m : { ...m, reactions: [...(m.reactions || []).filter(r => r.by !== myName), { emoji, by: myName }] }) }; return u; });
    setMsgMenu(null);
  };

  const deleteMsgForMe = (msg: Msg) => {
    if (!activeChat) return;
    setChats(p => ({ ...p, [activeChat]: { ...p[activeChat], messages: p[activeChat].messages.filter(m => m.id !== msg.id) } }));
    setMsgMenu(null); showToast('Удалено у вас');
  };

  const deleteMsgForAll = (msg: Msg) => {
    if (!activeChat) return;
    const chat = chats[activeChat];
    const targets = chat.isGroup ? chat.peers : [chat.id];
    targets.forEach(p => { if (p !== myId) try { conns.current.get(p)?.send(enc({ type: 'del', msgId: msg.id, chatId: chat.id, isGroup: chat.isGroup, isChannel: chat.isChannel }, encMethod)); } catch {} });
    setChats(p => ({ ...p, [activeChat]: { ...p[activeChat], messages: p[activeChat].messages.filter(m => m.id !== msg.id) } }));
    setMsgMenu(null); showToast('Удалено у всех');
  };

  const startEdit = (msg: Msg) => { setEditingMsg(msg); setInput(msg.content); setMsgMenu(null); };
  const saveEdit = () => {
    if (!editingMsg || !activeChat) return;
    const newText = input.trim();
    if (!newText) return;
    const chat = chats[activeChat];
    const targets = chat.isGroup ? chat.peers : [chat.id];
    targets.forEach(p => { if (p !== myId) try { conns.current.get(p)?.send(enc({ type: 'edit', msgId: editingMsg.id, content: newText, chatId: chat.id, isGroup: chat.isGroup, isChannel: chat.isChannel }, encMethod)); } catch {} });
    setChats(p => ({ ...p, [activeChat]: { ...p[activeChat], messages: p[activeChat].messages.map(m => m.id === editingMsg.id ? { ...m, content: newText, edited: true, editedAt: Date.now() } : m) } }));
    setEditingMsg(null); setInput(''); showToast('Изменено');
  };
  const cancelEdit = () => { setEditingMsg(null); setInput(''); };
  const startReply = (msg: Msg) => { setReplyingTo(msg); setMsgMenu(null); };
  const cancelReply = () => setReplyingTo(null);
  const startForward = (msg: Msg) => { setForwardingMsg(msg); setMsgMenu(null); };

  const doForward = (toChatId: string) => {
    if (!forwardingMsg) return;
    const targetChat = chats[toChatId];
    if (!targetChat) return;
    const msgId = uid();
    const packet = { chatId: toChatId, isGroup: targetChat.isGroup, isChannel: targetChat.isChannel, groupName: targetChat.name, groupPeers: targetChat.peers, roles: targetChat.roles, name: myName, type: forwardingMsg.type, content: forwardingMsg.content, msgId, timestamp: Date.now(), duration: forwardingMsg.duration, fileName: forwardingMsg.fileName, fileSize: forwardingMsg.fileSize, fileMime: forwardingMsg.fileMime, musicTitle: forwardingMsg.musicTitle, musicArtist: forwardingMsg.musicArtist, musicUrl: forwardingMsg.musicUrl, forwarded: true, forwardedFrom: forwardingMsg.senderName };
    const encrypted = enc(packet, encMethod);
    const targets = targetChat.isGroup ? targetChat.peers : [toChatId];
    targets.forEach(p => { if (p !== myId) try { conns.current.get(p)?.send(encrypted); } catch {} });
    setChats(p => { const u = { ...p }; u[toChatId] = { ...u[toChatId], messages: [...u[toChatId].messages, { id: msgId, sender: 'me', senderName: myName, type: forwardingMsg.type, content: forwardingMsg.content, timestamp: Date.now(), delivered: true, duration: forwardingMsg.duration, fileName: forwardingMsg.fileName, fileSize: forwardingMsg.fileSize, fileMime: forwardingMsg.fileMime, musicTitle: forwardingMsg.musicTitle, musicArtist: forwardingMsg.musicArtist, musicUrl: forwardingMsg.musicUrl, forwarded: true, forwardedFrom: forwardingMsg.senderName }] }; return u; });
    setForwardingMsg(null); showToast(`Переслано в ${targetChat.name}`);
  };

  const pinMsg = (msg: Msg) => {
    if (!activeChat) return;
    const chat = chats[activeChat];
    const currentPins = chat.pinnedMsgIds || [];
    const isPinned = currentPins.includes(msg.id);
    const newPins = isPinned ? currentPins.filter(x => x !== msg.id) : [msg.id, ...currentPins].slice(0, 5);
    const targets = chat.isGroup ? chat.peers : [chat.id];
    targets.forEach(p => { if (p !== myId) try { conns.current.get(p)?.send(enc({ type: 'pin', msgId: isPinned ? undefined : msg.id, unpinId: isPinned ? msg.id : undefined, chatId: chat.id, isGroup: chat.isGroup, isChannel: chat.isChannel }, encMethod)); } catch {} });
    setChats(p => ({ ...p, [activeChat]: { ...p[activeChat], pinnedMsgIds: newPins } }));
    setMsgMenu(null); showToast(isPinned ? 'Откреплено' : 'Закреплено');
  };

  const copyMsg = (msg: Msg) => {
    const text = msg.type === 'text' ? msg.content : msg.type === 'music' ? msg.musicUrl || '' : '';
    if (!text) return;
    try { navigator.clipboard.writeText(text); showToast('Скопировано'); } catch {}
    setMsgMenu(null);
  };

  const downloadFile = (msg: Msg) => {
    if (!msg.content || !msg.fileName) return;
    try { const a = document.createElement('a'); a.href = msg.content; a.download = msg.fileName; a.click(); showToast('Скачано'); } catch { showToast('Ошибка'); }
    setMsgMenu(null);
  };

  const showReadInfo = (msg: Msg) => {
    if (msg.sender !== 'me') return;
    if (!msg.read) setReadInfo('Ещё не прочитано');
    else if (msg.readAt) setReadInfo(`📖 Прочитано ${fmtFullTime(msg.readAt)}`);
    else setReadInfo('📖 Прочитано');
    setTimeout(() => setReadInfo(null), 3000);
  };

  const translateMsg = async (msg: Msg) => {
    if (msg.type !== 'text') { showToast('Только текст'); return; }
    if (msg.translated) { setChats(p => ({ ...p, [activeChat!]: { ...p[activeChat!], messages: p[activeChat!].messages.map(m => m.id === msg.id ? { ...m, translated: undefined } : m) } })); return; }
    setTranslatingId(msg.id);
    try {
      const from = detectLang(msg.content);
      const translated = await translateText(msg.content, from, targetLang);
      if (translated && translated !== msg.content) {
        setChats(p => ({ ...p, [activeChat!]: { ...p[activeChat!], messages: p[activeChat!].messages.map(m => m.id === msg.id ? { ...m, translated } : m) } }));
      } else showToast('Не удалось');
    } catch { showToast('Ошибка'); }
    finally { setTranslatingId(null); }
  };

  const deleteChatForMe = (chatId: string) => {
    setChats(p => { const u = { ...p }; delete u[chatId]; return u; });
    if (activeChat === chatId) setActiveChat(null);
    setChatMenuOpen(false); setDeleteMenu(null); showToast('Удалён у вас');
  };

  const deleteChatForAll = (chatId: string) => {
    const chat = chats[chatId];
    if (chat) {
      const targets = chat.isGroup ? chat.peers : [chat.id];
      targets.forEach(p => { if (p !== myId) try { conns.current.get(p)?.send(enc({ type: 'del-chat', chatId }, encMethod)); } catch {} });
    }
    setChats(p => { const u = { ...p }; delete u[chatId]; return u; });
    if (activeChat === chatId) setActiveChat(null);
    setChatMenuOpen(false); setDeleteMenu(null); showToast('Удалён у всех');
  };

  const createChat = () => {
    if (!newChatName.trim()) { showToast('Введите название'); return; }
    const id = `grp_${uid()}`;
    setChats(p => ({ ...p, [id]: { id, name: newChatName.trim(), isGroup: true, isChannel: newChatType === 'channel', peers: [myId], roles: { [myId]: 'admin' }, messages: [], unreadCount: 0 } }));
    setNewChatName(''); setShowNewChat(false); setActiveChat(id); setTab('chats');
  };

  const inviteTo = (pid: string) => {
    if (!activeChat || !chats[activeChat]) return;
    const c = chats[activeChat];
    const peers = [...new Set([...c.peers, pid])];
    const roles = { ...c.roles, [pid]: 'member' as const };
    setChats(p => ({ ...p, [activeChat]: { ...c, peers, roles } }));
    const packet = { type: 'invite', chatId: c.id, chatName: c.name, isChannel: c.isChannel, peers, roles, history: c.messages.slice(-50) };
    if (!conns.current.has(pid)) {
      try {
        const conn = peerRef.current!.connect(pid, { reliable: true });
        conn.on('open', () => { conns.current.set(pid, conn); wireConn(conn, pid); conn.send(enc(packet, encMethod)); });
      } catch {}
    } else {
      try { conns.current.get(pid)?.send(enc(packet, encMethod)); } catch {}
    }
    setShowAddMember(false); showToast('Приглашён');
  };

  const login = () => {
    const name = myName.trim();
    if (!name) { showToast('Введите ник'); return; }
    const id = name.toLowerCase().replace(/[^a-z0-9_]/g, '_') || uid();
    setMyId(id); setAuthed(true);
    localStorage.setItem('accounts', JSON.stringify([{ id, name }]));
    initPeer(id);
  };

  const logout = () => {
    if (!confirm('Выйти?')) return;
    localStorage.removeItem('accounts');
    try { peerRef.current?.destroy(); } catch {}
    window.location.reload();
  };

  const inviteLink = () => {
    const url = `${window.location.origin}${window.location.pathname}?add=${myId}`;
    try { navigator.clipboard.writeText(`Привет! Добавь меня в TCK HUB: ${url}`); showToast('Скопировано!'); } catch { showToast(url); }
  };

  const clearChats = () => {
    if (!confirm('Удалить всю историю?')) return;
    setChats({}); localStorage.removeItem(`chats_${myId}`); setActiveChat(null); showToast('Удалено');
  };

  const exportChat = () => {
    if (!activeChat) return;
    const chat = chats[activeChat];
    if (!chat) return;
    const text = chat.messages.map(m => `[${new Date(m.timestamp).toLocaleString()}] ${m.senderName}: ${m.type === 'text' ? m.content : '[' + m.type + ']'}`).join('\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `chat_${chat.name}_${Date.now()}.txt`;
    a.click(); showToast('Экспортировано');
  };

  const enableNotif = async () => {
    const ok = await enablePushNotifications();
    if (ok) { setNotifOn(true); localStorage.setItem('notif', '1'); showToast('Включено'); }
    else showToast('Разрешение не выдано');
  };

  const installPWA = async () => {
    if (!pwaPrompt) return;
    pwaPrompt.prompt();
    const { outcome } = await pwaPrompt.userChoice;
    if (outcome === 'accepted') showToast('Установлено!');
    setShowPwaBanner(false); setPwaPrompt(null);
  };

  // ============ CALLS ============
  const startCall = async (type: 'audio' | 'video') => {
    if (!activeChat || !peerRef.current) return;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: type === 'video', audio: true });
      localStream.current = s;
      const call = peerRef.current.call(activeChat, s, { metadata: { type } });
      currentCall.current = call;
      setCallType(type); setCallName(chats[activeChat].name); setCallState('calling');
      setMicOff(false); setCamOff(false);
      setTimeout(() => { if (localVideo.current) localVideo.current.srcObject = s; }, 100);
      call.on('stream', (rs) => { if (remoteVideo.current) remoteVideo.current.srcObject = rs; setCallState('active'); startCallTimer(); });
      call.on('close', () => endCall());
    } catch { showToast('Нет доступа к камере'); }
  };

  const answer = async () => {
    if (!incoming) return;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: callType === 'video', audio: true });
      localStream.current = s;
      incoming.call.answer(s);
      currentCall.current = incoming.call;
      setCallName(incoming.name); setCallState('active'); setIncoming(null);
      setMicOff(false); setCamOff(false); startCallTimer();
      setTimeout(() => { if (localVideo.current) localVideo.current.srcObject = s; }, 100);
    } catch { decline(); }
  };

  const decline = () => {
    if (incoming) {
      try { conns.current.get(incoming.call.peer)?.send(enc({ type: 'call-end' }, encMethod)); } catch {}
      try { incoming.call.close(); } catch {}
    }
    endCall();
  };

  const endCall = () => {
    try { localStream.current?.getTracks().forEach(t => t.stop()); } catch {}
    localStream.current = null;
    try { screenStream.current?.getTracks().forEach(t => t.stop()); } catch {}
    screenStream.current = null; setScreenSharing(false);
    try { currentCall.current?.close(); } catch {}
    currentCall.current = null;
    clearInterval(callTimer.current);
    setCallState('idle'); setIncoming(null); setCallTime(0);
  };

  const hangup = () => {
    if (currentCall.current) {
      try { conns.current.get(currentCall.current.peer)?.send(enc({ type: 'call-end' }, encMethod)); } catch {}
    }
    endCall();
  };

  const startCallTimer = () => {
    clearInterval(callTimer.current); setCallTime(0);
    callTimer.current = setInterval(() => setCallTime(t => t + 1), 1000);
  };

  const toggleMic = () => {
    const a = localStream.current?.getAudioTracks()[0];
    if (a) { a.enabled = !a.enabled; setMicOff(!a.enabled); }
  };
  const toggleCam = () => {
    const v = localStream.current?.getVideoTracks()[0];
    if (v) { v.enabled = !v.enabled; setCamOff(!v.enabled); }
  };

  const shareScreen = async () => {
    if (!currentCall.current) { showToast('Сначала звонок'); return; }
    try {
      const s = await (navigator.mediaDevices as any).getDisplayMedia({ video: true, audio: false });
      screenStream.current = s; setScreenSharing(true);
      const videoTrack = s.getVideoTracks()[0];
      const sender = (currentCall.current as any).peerConnection?.getSenders?.().find((sn: any) => sn.track?.kind === 'video');
      if (sender) await sender.replaceTrack(videoTrack);
      videoTrack.onended = () => stopScreenShare();
      showToast('📺 Демонстрация');
    } catch { showToast('Отменено'); }
  };

  const stopScreenShare = async () => {
    if (screenStream.current) { screenStream.current.getTracks().forEach(t => t.stop()); screenStream.current = null; }
    setScreenSharing(false);
    if (localStream.current && currentCall.current) {
      const camTrack = localStream.current.getVideoTracks()[0];
      if (camTrack) {
        const sender = (currentCall.current as any).peerConnection?.getSenders?.().find((sn: any) => sn.track?.kind === 'video');
        if (sender) await sender.replaceTrack(camTrack);
      }
    }
  };

  const startGroupCall = async (type: 'audio' | 'video') => {
    if (!activeChat || !peerRef.current) return;
    const chat = chats[activeChat];
    if (!chat?.isGroup) return;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: type === 'video', audio: true });
      localStream.current = s;
      setCallType(type); setGroupCall('active'); setMicOff(false); setCamOff(false);
      startCallTimer();
      setGroupParticipants([{ id: myId, name: myName + ' (Вы)', stream: s }]);
      chat.peers.forEach(p => { if (p !== myId) connectGroupPeer(p, s, type); });
      setMyStats(prev => ({ ...prev, hasGroupCall: true }));
    } catch { showToast('Нет доступа'); }
  };

  const connectGroupPeer = (pid: string, stream: MediaStream, type: 'audio' | 'video') => {
    if (!peerRef.current) return;
    const call = peerRef.current.call(pid, stream, { metadata: { type, group: true, chatId: activeChat } });
    groupRefs.current.set(pid, call);
    call.on('stream', (rs) => {
      setGroupParticipants(p => {
        const e = p.find(x => x.id === pid);
        if (e) return p.map(x => x.id === pid ? { ...x, stream: rs } : x);
        return [...p, { id: pid, name: contacts[pid]?.displayName || pid, stream: rs }];
      });
    });
    call.on('close', () => { groupRefs.current.delete(pid); setGroupParticipants(p => p.filter(x => x.id !== pid)); });
    call.on('error', () => {});
  };

  const handleIncomingGroupCall = async (call: MediaConnection) => {
    try {
      if (!localStream.current) {
        const s = await navigator.mediaDevices.getUserMedia({ video: call.metadata?.type === 'video', audio: true });
        localStream.current = s;
        setCallType(call.metadata?.type || 'audio'); setGroupCall('active');
        startCallTimer();
        setGroupParticipants([{ id: myId, name: myName + ' (Вы)', stream: s }]);
      }
      call.answer(localStream.current!);
      groupRefs.current.set(call.peer, call);
      call.on('stream', (rs) => {
        setGroupParticipants(p => {
          const e = p.find(x => x.id === call.peer);
          if (e) return p.map(x => x.id === call.peer ? { ...x, stream: rs } : x);
          return [...p, { id: call.peer, name: contacts[call.peer]?.displayName || call.peer, stream: rs }];
        });
      });
      call.on('close', () => { groupRefs.current.delete(call.peer); setGroupParticipants(p => p.filter(x => x.id !== call.peer)); });
    } catch { try { call.close(); } catch {} }
  };

  const endGroupCall = () => {
    groupRefs.current.forEach((call, pid) => {
      try {
        conns.current.get(pid)?.send(enc({ type: 'group-call-end', peerId: myId }, encMethod));
        call.close();
      } catch {}
    });
    groupRefs.current.clear();
    try { localStream.current?.getTracks().forEach(t => t.stop()); } catch {}
    localStream.current = null;
    clearInterval(callTimer.current);
    setGroupCall('idle'); setGroupParticipants([]); setCallTime(0);
  };

  // ============ DASHBOARD ============
  const loadDashboard = async () => {
    setDashLoading(true);
    try {
      const [r, w, s] = await Promise.all([fetchRates(), fetchWeather(selectedCity), fetchStocks()]);
      setRates(r); setWeather(w); setStocks(s);
    } catch {}
    finally { setDashLoading(false); }
  };

  useEffect(() => {
    if (tab === 'dashboard' && rates.length === 0) loadDashboard();
    if (tab !== 'dashboard') return;
    const i = setInterval(loadDashboard, 300000);
    return () => clearInterval(i);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, selectedCity]);

  // ============ NEWS ============
  const loadNews = useCallback(async (isRefresh = false) => {
    if (newsLoadingRef.current) return;
    newsLoadingRef.current = true;
    if (!isRefresh && news.length === 0) {
      const cached = loadNewsCache();
      if (cached && cached.length > 0) {
        setNews(cached); setLastNewsUpdate(Date.now());
        setTimeout(() => { newsLoadingRef.current = false; loadNews(true); }, 100);
        return;
      }
    }
    setNewsLoading(true); setNewsProgress({ loaded: 0, total: 0 });
    try {
      const items = await fetchAllNews((loaded, total) => setNewsProgress({ loaded, total }));
      if (items.length > 0) { setNews(items); setLastNewsUpdate(Date.now()); saveNewsCache(items); setNewsPage(1); }
    } catch (e) { console.warn('News error:', e); }
    finally { setNewsLoading(false); setNewsRefreshing(false); newsLoadingRef.current = false; }
  }, [news.length]);

  useEffect(() => { if (tab === 'news' && news.length === 0) loadNews(); }, [tab, news.length, loadNews]);
  useEffect(() => { if (tab !== 'news') return; const i = setInterval(() => loadNews(true), 120000); return () => clearInterval(i); }, [tab, loadNews]);

  const handleNewsScroll = useCallback(() => {
    const el = newsScrollRef.current;
    if (!el || newsLoadingMore || newsLoading) return;
    const filtered = news.filter(n => { const catMatch = newsCategory === 'Все' || n.category === newsCategory; const searchMatch = !newsSearch || n.title.toLowerCase().includes(newsSearch.toLowerCase()); return catMatch && searchMatch; });
    const totalPages = Math.ceil(filtered.length / NEWS_PER_PAGE);
    if (newsPage >= totalPages) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 300) {
      setNewsLoadingMore(true);
      setTimeout(() => { setNewsPage(p => Math.min(p + 1, totalPages)); setNewsLoadingMore(false); }, 400);
    }
  }, [news, newsCategory, newsSearch, newsPage, newsLoading, newsLoadingMore]);

  const refreshNews = () => { setNewsRefreshing(true); setNewsPage(1); loadNews(true); };

  // ============ PEER ============
  const initPeer = (id: string) => {
    try { peerRef.current?.destroy(); } catch {}
    const peer = new Peer(id, { debug: 0 });
    peer.on('open', (pid) => { setMyId(pid); });
    peer.on('error', (err: any) => {
      if (err.type === 'unavailable-id') {
        const newId = `${id}_${Math.floor(Math.random() * 1000)}`;
        showToast(`ID занят. Новый: ${newId}`);
        setMyId(newId);
        localStorage.setItem('accounts', JSON.stringify([{ id: newId, name: myName }]));
        initPeer(newId);
      } else if (err.type === 'network' || err.type === 'server-error') {
        showToast('Нет связи');
      }
    });
    peer.on('connection', (conn) => {
      conn.on('open', () => {
        conns.current.set(conn.peer, conn);
        wireConn(conn, conn.peer);
        conn.send(enc({ type: 'hello', name: myName, avatar: myAvatar }, encMethod));
      });
    });
    peer.on('call', (call) => {
      const meta = call.metadata || {};
      if (meta.group) { handleIncomingGroupCall(call); return; }
      if (!allowCalls) { call.close(); return; }
      setCallType(meta.type || 'audio');
      setIncoming({ call, name: contacts[call.peer]?.displayName || call.peer });
      setCallState('receiving');
      call.on('stream', (s) => { if (remoteVideo.current) remoteVideo.current.srcObject = s; });
      call.on('close', () => endCall());
    });
    peerRef.current = peer;
  };

  const wireConn = (conn: DataConnection, peerId: string) => {
    conn.on('data', (raw: any) => {
      const d = typeof raw === 'string' ? dec(raw) : raw;
      if (!d) return;
      const targetChat = d.isGroup || d.isChannel ? d.chatId : peerId;

      if (d.name) setContacts(p => ({ ...p, [peerId]: { peerId, displayName: d.name, lastSeen: Date.now(), online: true, avatar: d.avatar } }));
      if (settings.blockedUsers.includes(peerId)) return;

      if (d.type === 'hello') { conn.send(enc({ type: 'hello', name: myName, avatar: myAvatar }, encMethod)); return; }
      if (d.type === 'call-end') { endCall(); return; }
      if (d.type === 'group-call-end') { const pid = d.peerId; try { groupRefs.current.get(pid)?.close(); } catch {} groupRefs.current.delete(pid); setGroupParticipants(p => p.filter(x => x.id !== pid)); return; }
      if (d.type === 'typing') { setTyping(p => ({ ...p, [targetChat]: d.name || '...' })); setTimeout(() => setTyping(p => { const n = { ...p }; delete n[targetChat]; return n; }), 2500); return; }
      if (d.type === 'reaction') { setChats(p => { const c = p[targetChat]; if (!c) return p; return { ...p, [targetChat]: { ...c, messages: c.messages.map(m => m.id !== d.msgId ? m : { ...m, reactions: [...(m.reactions || []).filter(r => r.by !== d.by), { emoji: d.emoji, by: d.by }] }) } }; }); return; }
      if (d.type === 'read') { setChats(p => { const c = p[targetChat]; if (!c) return p; return { ...p, [targetChat]: { ...c, messages: c.messages.map(m => m.sender === 'me' ? { ...m, delivered: true, read: true, readAt: Date.now() } : m) } }; }); return; }
      if (d.type === 'pin') { setChats(p => { const c = p[targetChat]; if (!c) return p; return { ...p, [targetChat]: { ...c, pinnedMsgIds: d.msgId ? [d.msgId, ...(c.pinnedMsgIds || []).filter(x => x !== d.msgId)] : (c.pinnedMsgIds || []).filter(x => x !== d.unpinId) } }; }); return; }
      if (d.type === 'del') { setChats(p => { const c = p[targetChat]; if (!c) return p; return { ...p, [targetChat]: { ...c, messages: c.messages.filter(m => m.id !== d.msgId) } }; }); return; }
      if (d.type === 'del-chat') { setChats(p => { const u = { ...p }; delete u[d.chatId]; return u; }); if (activeChat === d.chatId) setActiveChat(null); return; }
      if (d.type === 'edit') { setChats(p => { const c = p[targetChat]; if (!c) return p; return { ...p, [targetChat]: { ...c, messages: c.messages.map(m => m.id === d.msgId ? { ...m, content: d.content, edited: true, editedAt: Date.now() } : m) } }; }); return; }
      if (d.type === 'invite') { setChats(p => ({ ...p, [d.chatId]: { id: d.chatId, name: d.chatName, isGroup: true, isChannel: d.isChannel, peers: d.peers, roles: d.roles, messages: d.history || [], unreadCount: 1 } })); return; }
      if (d.type === 'game-move') { setGameState({ board: d.board, next: d.next }); setChats(p => { const c = p[targetChat]; if (!c) return p; return { ...p, [targetChat]: { ...c, messages: c.messages.map(m => m.type === 'game' ? { ...m, gameData: { board: d.board, next: d.next } } : m) } }; }); return; }
      if (d.type === 'poll-update') { setChats(p => { const c = p[targetChat]; if (!c) return p; return { ...p, [targetChat]: { ...c, messages: c.messages.map(m => m.id === d.msgId && m.poll ? { ...m, poll: d.poll } : m) } }; }); return; }
      if (d.type === 'avatar-update') { setContacts(p => ({ ...p, [peerId]: { ...(p[peerId] || { peerId, displayName: d.name, lastSeen: Date.now() }), avatar: d.avatar } })); return; }

      setChats(p => {
        const exists = !!p[targetChat];
        if (exists && p[targetChat].messages.some(m => m.id === d.msgId)) return p;
        const chat: Chat = exists ? { ...p[targetChat] } : { id: targetChat, name: d.groupName || d.name || peerId, isGroup: d.isGroup, isChannel: d.isChannel, peers: d.groupPeers || [peerId], roles: d.roles || {}, messages: [], unreadCount: 0 };
        const newMsg: Msg = { id: d.msgId || uid(), sender: 'friend', senderName: d.name || peerId, type: d.type || 'text', content: d.content, timestamp: d.timestamp || Date.now(), delivered: true, duration: d.duration, fileName: d.fileName, fileSize: d.fileSize, fileMime: d.fileMime, musicTitle: d.musicTitle, musicArtist: d.musicArtist, musicUrl: d.musicUrl, expiresAt: d.disappearAfter ? Date.now() + d.disappearAfter * 1000 : undefined, replyTo: d.replyTo, forwarded: d.forwarded, forwardedFrom: d.forwardedFrom, poll: d.poll, diceValue: d.diceValue };
        chat.messages = [...chat.messages, newMsg];
        if (activeChat !== targetChat) {
          chat.unreadCount += 1;
          if (!chat.muted) {
            if (settings.vibrationEnabled) vib();
            if (notifOn) { try { showSWNotification(chat.name, d.type === 'text' ? d.content : `📎 ${d.type}`); } catch {} }
          }
        }
        return { ...p, [targetChat]: chat };
      });
    });
    conn.on('close', () => conns.current.delete(peerId));
    conn.on('error', () => {});
  };

  const connectTo = (id: string) => {
    if (!id || id === myId) { showToast('Неверный ID'); return; }
    if (chats[id]) { setActiveChat(id); setTab('chats'); return; }
    if (!peerRef.current) return;
    try {
      const conn = peerRef.current.connect(id, { reliable: true });
      const timeout = setTimeout(() => { showToast('Не удалось'); try { conn.close(); } catch {} }, 8000);
      conn.on('open', () => {
        clearTimeout(timeout);
        conns.current.set(id, conn);
        wireConn(conn, id);
        conn.send(enc({ type: 'hello', name: myName, avatar: myAvatar }, encMethod));
        setChats(p => ({ ...p, [id]: { id, name: contacts[id]?.displayName || id, isGroup: false, isChannel: false, peers: [id], roles: {}, messages: [], unreadCount: 0 } }));
        setActiveChat(id); setTab('chats'); setAddContactId(''); setShowNewChat(false); showToast('Подключено!');
      });
      conn.on('error', () => { clearTimeout(timeout); showToast('Ошибка'); });
    } catch { showToast('Ошибка'); }
  };

  // ============ RENDER HELPERS ============
  const chat = activeChat ? chats[activeChat] : null;
  const contactsList = Object.values(contacts).filter(c => !settings.blockedUsers.includes(c.peerId));
  const blockedList = Object.values(contacts).filter(c => settings.blockedUsers.includes(c.peerId));
  const filteredChats = Object.values(chats).filter(c => {
    if (!c.name.toLowerCase().includes(searchQ.toLowerCase())) return false;
    if (folder === 'Все') return !c.archived;
    if (folder === 'Личные') return !c.isGroup && !c.archived;
    if (folder === 'Группы') return c.isGroup && !c.isChannel && !c.archived;
    if (folder === 'Каналы') return c.isChannel && !c.archived;
    if (folder === '⭐') return c.starred;
    return true;
  });
  const activeNewsItem = activeNews ? news.find(n => n.id === activeNews) : null;
  const totalUnread = Object.values(chats).reduce((s, c) => s + (c.muted ? 0 : c.unreadCount), 0);
  const pinnedMessages = chat && chat.pinnedMsgIds ? chat.pinnedMsgIds.map(id => chat.messages.find(m => m.id === id)).filter(Boolean) as Msg[] : [];
  const visibleMessages = chat ? (chatSearch ? chat.messages.filter(m => m.type === 'text' && m.content.toLowerCase().includes(chatSearch.toLowerCase())) : chat.messages) : [];

  const globalSearchResults = globalSearch.trim().length >= 2 ? (() => {
    const q = globalSearch.toLowerCase();
    const res: { chatId: string; chatName: string; msg: Msg }[] = [];
    Object.values(chats).forEach(c => { c.messages.forEach(m => { if (m.type === 'text' && m.content.toLowerCase().includes(q)) res.push({ chatId: c.id, chatName: c.name, msg: m }); }); });
    return res.sort((a, b) => b.msg.timestamp - a.msg.timestamp).slice(0, 50);
  })() : [];

  const highlightMatch = (text: string, query: string) => {
    if (!query) return text;
    const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
    return parts.map((p, i) => p.toLowerCase() === query.toLowerCase() ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>);
  };

  const chatAchievements = checkAchievements(Object.values(chats), myStats);
    // ============ PIN-ЭКРАН ============
  if (settings.pinEnabled && (locked || !authed)) {
    return (
      <div className="pin-screen">
        <div style={{ fontSize: 32, marginBottom: 8 }}>🔐</div>
        <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 4 }}>TCK HUB</div>
        <div style={{ fontSize: 14, color: 'var(--text-tertiary)' }}>{locked ? 'Введите PIN' : 'Установите PIN'}</div>
        <div className="pin-dots">
          {[0, 1, 2, 3].map(i => <div key={i} className={`pin-dot ${pinInput.length > i ? 'filled' : ''}`} />)}
        </div>
        <div className="pin-keypad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(k => <button key={k} className="pin-key" onClick={() => handlePinKey(k)}>{k}</button>)}
          <button className="pin-key empty" />
          <button className="pin-key" onClick={() => handlePinKey('0')}>0</button>
          <button className="pin-key" onClick={() => handlePinKey('del')}>⌫</button>
        </div>
        {locked && biometricAvailable && settings.biometricEnabled && (
          <button className="pin-biometric" onClick={() => handlePinKey('bio')}>👆</button>
        )}
        <button className="pill-btn" style={{ marginTop: 24 }} onClick={() => { if (!locked && !authed) setSettings(prev => ({ ...prev, pinEnabled: false })); }}>
          {locked ? 'Забыли PIN?' : 'Пропустить'}
        </button>
      </div>
    );
  }

  // ============ ЛОГИН ============
  if (!authed) {
    return (
      <div className="overlay" style={{ alignItems: 'center' }}>
        <div className="sheet anim-scale" style={{ borderRadius: 20, textAlign: 'center', padding: '40px 24px', maxWidth: 380 }}>
          <div style={{ width: 72, height: 72, background: 'var(--gradient-blue)', borderRadius: 18, margin: '0 auto 20px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', boxShadow: 'var(--shadow-glow-blue)' }}>
            <I.Msg size={36} />
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 6 }}>TCK HUB</h1>
          <p style={{ color: 'var(--text-tertiary)', marginBottom: 12, fontSize: 15 }}>P2P мессенджер</p>
          <p style={{ color: 'var(--blue)', marginBottom: 28, fontSize: 13, fontWeight: 600 }}>
            {device === 'pc' ? '🖥 ПК' : device === 'android' ? '📱 Android' : '🍎 iOS'}
          </p>
          <input type="text" className="ios-search" placeholder="Ваш никнейм" value={myName} onChange={e => setMyName(e.target.value)} onKeyDown={e => e.key === 'Enter' && login()} style={{ paddingLeft: 16, textAlign: 'center', marginBottom: 16, fontSize: 17 }} />
          <button className="btn" onClick={login}>Войти</button>
          <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 14 }}>Ник станет вашим ID</p>
        </div>
      </div>
    );
  }

  // ============ ОСНОВНОЙ РЕНДЕР ============
  return (
    <div className="app-wrapper" onClick={() => { if (msgMenu) setMsgMenu(null); }}>

      {/* PC: левая навигация — РАСШИРЕННАЯ */}
      {device === 'pc' && (
        <div className="pc-nav">
          <div className="pc-nav-logo" title="TCK HUB">🚀</div>
          <div className="pc-nav-divider" />
          <div className={`pc-nav-item ${tab === 'chats' ? 'active' : ''}`} onClick={() => setTab('chats')} title="Чаты">
            <I.Msg size={24} />
            <span className="pc-nav-label">Чаты</span>
            {totalUnread > 0 && <div className="badge">{totalUnread > 9 ? '9+' : totalUnread}</div>}
          </div>
          <div className={`pc-nav-item ${tab === 'contacts' ? 'active' : ''}`} onClick={() => setTab('contacts')} title="Поиск">
            <I.Search size={22} />
            <span className="pc-nav-label">Поиск</span>
          </div>
          <div className={`pc-nav-item ${tab === 'tools' ? 'active' : ''}`} onClick={() => setTab('tools')} title="Инструменты">
            <IExtra.Bot size={22} />
            <span className="pc-nav-label">Tools</span>
          </div>
          <div className={`pc-nav-item ${tab === 'news' ? 'active' : ''}`} onClick={() => setTab('news')} title="Новости">
            <I.Globe size={22} />
            <span className="pc-nav-label">Новости</span>
          </div>
          <div className={`pc-nav-item ${tab === 'dashboard' ? 'active' : ''}`} onClick={() => setTab('dashboard')} title="Инфо">
            <IExtra.Chart size={22} />
            <span className="pc-nav-label">Инфо</span>
          </div>
          <div className={`pc-nav-item ${tab === 'achievements' ? 'active' : ''}`} onClick={() => setTab('achievements')} title="Достижения">
            <IExtra.Trophy size={22} />
            <span className="pc-nav-label">Награды</span>
          </div>
          <div className="pc-nav-divider" />
          <div className={`pc-nav-item ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')} title="Настройки">
            <I.Settings size={22} />
            <span className="pc-nav-label">Ещё</span>
          </div>
          <div className={`pc-nav-item ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')} title="Профиль">
            {myAvatar ? (
              <div style={{ width: 32, height: 32, borderRadius: '50%', backgroundImage: `url(${myAvatar})`, backgroundSize: 'cover' }} />
            ) : (
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--gradient-blue)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 600 }}>{initial(myName)}</div>
            )}
            <span className="pc-nav-label">Профиль</span>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
      {readInfo && <div className="read-info">{readInfo}</div>}

      {activeReminder && (
        <div className="reminder-badge">
          <div className="reminder-title">⏰ Напоминание</div>
          <div className="reminder-text">{activeReminder.text}</div>
        </div>
      )}

      {photoView && <div className="photo-viewer" onClick={() => setPhotoView(null)}><img src={photoView} alt="" onClick={e => e.stopPropagation()} /></div>}

      {showPwaBanner && pwaPrompt && (
        <div className="pwa-banner">
          <div style={{ width: 44, height: 44, borderRadius: 10, background: 'var(--gradient-blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}><I.Msg size={24} /></div>
          <div className="pwa-banner-text"><div className="pwa-banner-title">Установить TCK HUB?</div><div className="pwa-banner-desc">Работает как приложение</div></div>
          <button className="pill-btn filled" onClick={installPWA}>Установить</button>
          <button className="circle-btn gray" onClick={() => { setShowPwaBanner(false); localStorage.setItem('pwa_dismissed', '1'); }}><I.X size={18} /></button>
        </div>
      )}

      {showGallery && chat && <Gallery messages={chat.messages as any} onClose={() => setShowGallery(false)} onOpen={(url) => setPhotoView(url)} />}

      {showGame && chat && gameState && (
        <div className="overlay" onClick={() => setShowGame(false)}>
          <div className="sheet anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="sheet-handle" />
            <TicTacToe sendMove={sendGameMove} incomingBoard={gameState.board} incomingNext={gameState.next} opponentName={chat.name} onClose={() => setShowGame(false)} />
          </div>
        </div>
      )}

      {showMusicModal && (
        <div className="overlay" onClick={() => setShowMusicModal(false)}>
          <div className="sheet anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-title">🎵 Поделиться треком</div>
            <input type="text" className="ios-search" placeholder="Название" value={musicTitle} onChange={e => setMusicTitle(e.target.value)} style={{ paddingLeft: 16, marginBottom: 12 }} />
            <input type="text" className="ios-search" placeholder="Исполнитель" value={musicArtist} onChange={e => setMusicArtist(e.target.value)} style={{ paddingLeft: 16, marginBottom: 12 }} />
            <input type="text" className="ios-search" placeholder="Ссылка" value={musicUrl} onChange={e => setMusicUrl(e.target.value)} style={{ paddingLeft: 16, marginBottom: 20 }} />
            <button className="btn" onClick={sendMusic}>Отправить</button>
          </div>
        </div>
      )}

      {showPollCreator && (
        <div className="overlay" onClick={() => setShowPollCreator(false)}>
          <div className="sheet anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-title">🎯 Создать опрос</div>
            <input type="text" className="ios-search" placeholder="Вопрос" value={pollQuestion} onChange={e => setPollQuestion(e.target.value)} style={{ paddingLeft: 16, marginBottom: 16 }} />
            {pollOptions.map((opt, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <input type="text" className="ios-search" placeholder={`Вариант ${i + 1}`} value={opt} onChange={e => { const n = [...pollOptions]; n[i] = e.target.value; setPollOptions(n); }} style={{ paddingLeft: 16, flex: 1 }} />
                {pollOptions.length > 2 && <button className="circle-btn gray" onClick={() => setPollOptions(pollOptions.filter((_, j) => j !== i))}><I.X size={18} /></button>}
              </div>
            ))}
            <button className="pill-btn" onClick={() => setPollOptions([...pollOptions, ''])} style={{ marginBottom: 16 }}>+ Ещё вариант</button>
            <button className="btn" onClick={sendPoll}>Создать опрос</button>
          </div>
        </div>
      )}

      {showSchedule && (
        <div className="overlay" onClick={() => setShowSchedule(false)}>
          <div className="sheet anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-title">⏰ Отправить в</div>
            <input type="time" className="ios-search" value={scheduleTime} onChange={e => setScheduleTime(e.target.value)} style={{ paddingLeft: 16, marginBottom: 16, fontSize: 18 }} />
            <button className="btn" onClick={() => scheduleMessage(scheduleTime)}>Запланировать</button>
          </div>
        </div>
      )}

      {showMassSend && (
        <div className="overlay" onClick={() => setShowMassSend(false)}>
          <div className="sheet anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-title">📤 Массовая отправка</div>
            <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 12 }}>Выбрано: {massSelected.size} чатов</div>
            <div className="mass-send-list">
              {Object.values(chats).filter(c => !c.isAi && !c.isNotes).map(c => (
                <div key={c.id} className={`mass-send-item ${massSelected.has(c.id) ? 'selected' : ''}`} onClick={() => toggleMassSelect(c.id)}>
                  <div className="mass-send-checkbox">{massSelected.has(c.id) && '✓'}</div>
                  <div style={{ flex: 1 }}><div style={{ fontWeight: 500 }}>{c.name}</div></div>
                </div>
              ))}
            </div>
            <textarea className="ios-search" placeholder="Текст..." value={massText} onChange={e => setMassText(e.target.value)} rows={3} style={{ paddingLeft: 16, marginTop: 12, marginBottom: 16, width: '100%', resize: 'none', fontFamily: 'inherit' }} />
            <button className="btn" onClick={doMassSend}>Отправить в {massSelected.size} чатов</button>
          </div>
        </div>
      )}

      {showMediaTabs && chat && (
        <div className="overlay" onClick={() => setShowMediaTabs(false)}>
          <div className="sheet anim-slide-up" onClick={e => e.stopPropagation()} style={{ maxHeight: '85vh' }}>
            <div className="sheet-handle" />
            <div className="sheet-title">🗂 Медиа</div>
            <div className="media-tabs">
              {(['photos', 'videos', 'files', 'links'] as const).map(t => (
                <button key={t} className={`media-tab ${mediaTab === t ? 'active' : ''}`} onClick={() => setMediaTab(t)}>
                  {t === 'photos' ? '📷 Фото' : t === 'videos' ? '🎬 Видео' : t === 'files' ? '📎 Файлы' : '🔗 Ссылки'}
                </button>
              ))}
            </div>
            <div className="media-grid">
              {chat.messages.filter(m => {
                if (mediaTab === 'photos') return m.type === 'image';
                if (mediaTab === 'videos') return m.type === 'audio';
                if (mediaTab === 'files') return m.type === 'file';
                if (mediaTab === 'links') return m.type === 'text' && /https?:\/\//.test(m.content);
                return false;
              }).map(m => (
                <div key={m.id} className="media-cell" onClick={() => { if (m.type === 'image') { setPhotoView(m.content); setShowMediaTabs(false); } }}>
                  {m.type === 'image' ? <img src={m.content} alt="" /> : getFileIcon(m.fileMime || '', m.fileName || '')}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showWallpaperPicker && chat && (
        <div className="overlay" onClick={() => setShowWallpaperPicker(false)}>
          <div className="sheet anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-title">🖼 Обои чата</div>
            <div className="wallpaper-preview">
              {Array.from({ length: 9 }, (_, i) => `wallpaper-gradient-${i + 1}`).map(wp => (
                <div key={wp} className={`wallpaper-item ${wp} ${chat.wallpaper === wp ? 'active' : ''}`} onClick={() => setWallpaper(activeChat!, wp)}>
                  {chat.wallpaper === wp && <div className="check">✓</div>}
                </div>
              ))}
            </div>
            <input type="file" ref={wallpaperInput} accept="image/*" style={{ display: 'none' }} onChange={onWallpaperFile} />
            <button className="btn secondary" style={{ marginTop: 16 }} onClick={() => wallpaperInput.current?.click()}>📷 Загрузить фото</button>
            {chat.wallpaper && <button className="btn gray" style={{ marginTop: 8 }} onClick={() => removeWallpaper(activeChat!)}>🚫 Убрать</button>}
          </div>
        </div>
      )}

      {/* ВЫБОР ГОРОДА */}
      {showCityPicker && (
        <>
          <div className="msg-menu-backdrop" onClick={() => setShowCityPicker(false)} />
          <div className="msg-menu anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="msg-menu-title">🌍 Выберите город</div>
            {CITIES.map(c => (
              <button key={c} className="msg-menu-item" onClick={() => setCityF(c)} style={selectedCity === c ? { background: 'var(--fill-tertiary)' } : {}}>
                <span className="icon">{selectedCity === c ? '✅' : '📍'}</span> {c}
              </button>
            ))}
          </div>
        </>
      )}

      {showFileMenu && (
        <>
          <div className="msg-menu-backdrop" onClick={() => setShowFileMenu(false)} />
          <div className="msg-menu anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="msg-menu-title">Отправить</div>
            <button className="msg-menu-item" onClick={() => { fileInput.current?.click(); setShowFileMenu(false); }}><span className="icon"><IExtra.File size={20} /></span> Файл</button>
            <button className="msg-menu-item" onClick={() => { startGame(); setShowFileMenu(false); }}><span className="icon"><IExtra.Gamepad size={20} /></span> Крестики-нолики</button>
            <button className="msg-menu-item" onClick={() => { setShowMusicModal(true); setShowFileMenu(false); }}><span className="icon"><IExtra.Music size={20} /></span> Музыка</button>
            <button className="msg-menu-item" onClick={() => { setShowGallery(true); setShowFileMenu(false); }}><span className="icon"><IExtra.Grid size={20} /></span> Галерея</button>
            <button className="msg-menu-item" onClick={() => { setShowPollCreator(true); setShowFileMenu(false); }}><span className="icon">🎯</span> Опрос</button>
            <button className="msg-menu-item" onClick={() => { rollDice(); setShowFileMenu(false); }}><span className="icon">🎲</span> Кубик</button>
            <button className="msg-menu-item" onClick={() => { rollRandom(); setShowFileMenu(false); }}><span className="icon">🎯</span> Случайное число</button>
          </div>
        </>
      )}

      {showDisappearMenu && chat && (
        <>
          <div className="msg-menu-backdrop" onClick={() => setShowDisappearMenu(false)} />
          <div className="msg-menu anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="msg-menu-title">⏱ Самоуничтожение</div>
            {DISAPPEAR_OPTIONS.map(sec => {
              const label: any = { 0: '🚫 Выключено', 30: '⏱ 30 секунд', 300: '⏱ 5 минут', 3600: '⏱ 1 час', 86400: '⏱ 24 часа' };
              const isActive = (chat.disappearAfter || 0) === sec;
              return (
                <button key={sec} className="msg-menu-item" onClick={() => setDisappear(sec)} style={isActive ? { background: 'var(--fill-tertiary)' } : {}}>
                  <span className="icon">{isActive ? '✅' : ''}</span> {label[sec]}
                </button>
              );
            })}
          </div>
        </>
      )}

      {showLangPicker && (
        <>
          <div className="msg-menu-backdrop" onClick={() => setShowLangPicker(false)} />
          <div className="msg-menu anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="msg-menu-title">🌐 Переводить на</div>
            {TRANSLATE_LANGS.map(l => (
              <button key={l} className="msg-menu-item" onClick={() => { setTargetLang(l); localStorage.setItem('targetLang', l); setShowLangPicker(false); }} style={targetLang === l ? { background: 'var(--fill-tertiary)' } : {}}>
                <span className="icon">{targetLang === l ? '✅' : ''}</span> {langName(l)}
              </button>
            ))}
          </div>
        </>
      )}

      {forwardingMsg && (
        <>
          <div className="msg-menu-backdrop" onClick={() => setForwardingMsg(null)} />
          <div className="msg-menu anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="msg-menu-title">📤 Переслать в...</div>
            {Object.values(chats).filter(c => c.id !== activeChat).map(c => (
              <button key={c.id} className="msg-menu-item" onClick={() => doForward(c.id)}>
                <span className="icon">{c.isChannel ? '📢' : c.isGroup ? '👥' : '👤'}</span> {c.name}
              </button>
            ))}
          </div>
        </>
      )}

      {deleteMenu && (
        <>
          <div className="msg-menu-backdrop" onClick={() => setDeleteMenu(null)} />
          <div className="msg-menu anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="msg-menu-title">{deleteMenu.type === 'chat' ? 'Удалить чат?' : 'Удалить сообщение?'}</div>
            <button className="msg-menu-item" onClick={() => {
              if (deleteMenu.type === 'chat') deleteChatForMe(deleteMenu.id);
              else { const m = chats[activeChat!]?.messages.find(x => x.id === deleteMenu.id); if (m) deleteMsgForMe(m); }
            }}><span className="icon">👤</span> Только у себя</button>
            <button className="msg-menu-item danger" onClick={() => {
              if (deleteMenu.type === 'chat') deleteChatForAll(deleteMenu.id);
              else { const m = chats[activeChat!]?.messages.find(x => x.id === deleteMenu.id); if (m) deleteMsgForAll(m); }
            }}><span className="icon">👥</span> У всех</button>
            <button className="msg-menu-item" onClick={() => setDeleteMenu(null)} style={{ justifyContent: 'center', color: 'var(--text-tertiary)' }}>Отмена</button>
          </div>
        </>
      )}

      {groupCall === 'active' && (
        <div className="call-screen">
          <div className="call-info"><div className="call-name">Групповой звонок</div><div className="call-status">{groupParticipants.length} · {fmtTime(callTime)}</div></div>
          <div className={`group-grid g${Math.min(groupParticipants.length, 6)}`}>
            {groupParticipants.map(p => (
              <div key={p.id} className="tile">
                {p.stream && callType === 'video' ? <video autoPlay playsInline muted={p.id === myId} ref={el => { if (el && p.stream && el.srcObject !== p.stream) el.srcObject = p.stream; }} style={p.id === myId ? { transform: 'scaleX(-1)' } : {}} /> : <div style={{ width: 70, height: 70, borderRadius: '50%', background: 'var(--gradient-blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 28 }}>{initial(p.name)}</div>}
                <div className="tile-name">{p.name}</div>
              </div>
            ))}
          </div>
          <div className="call-controls">
            <button className={`call-btn toggle ${micOff ? 'active' : ''}`} onClick={toggleMic}><I.Mic /></button>
            {callType === 'video' && <button className={`call-btn toggle ${camOff ? 'active' : ''}`} onClick={toggleCam}><I.Video /></button>}
            <button className="call-btn decline" onClick={endGroupCall}><I.PhoneOff /></button>
          </div>
        </div>
      )}

      {callState !== 'idle' && (
        <div className="call-screen">
          {screenSharing && <div className="screen-share-indicator"><span className="rec-dot" /> Демонстрация</div>}
          <div className="call-info">
            <div className="call-name">{callState === 'receiving' ? incoming?.name : callName}</div>
            <div className="call-status">
              {callState === 'calling' && 'Вызов...'}
              {callState === 'receiving' && `Входящий ${callType === 'video' ? 'видео' : 'аудио'}звонок`}
              {callState === 'active' && fmtTime(callTime)}
            </div>
          </div>
          <div className="call-videos">
            {callType === 'video' && <video ref={remoteVideo} className="remote" autoPlay playsInline />}
            {callType === 'video' && (callState === 'active' || callState === 'calling') && !screenSharing && <video ref={localVideo} className="local" autoPlay muted playsInline style={{ opacity: camOff ? 0.2 : 1 }} />}
          </div>
          <div className="call-controls">
            {callState === 'receiving' ? (
              <>
                <button className="call-btn decline" onClick={decline}><I.PhoneOff /></button>
                <button className="call-btn accept" onClick={answer}>{callType === 'video' ? <I.Video /> : <I.Phone />}</button>
              </>
            ) : (
              <>
                <button className={`call-btn toggle ${micOff ? 'active' : ''}`} onClick={toggleMic}><I.Mic /></button>
                {callState === 'active' && callType === 'video' && <button className={`call-btn toggle ${screenSharing ? 'active' : ''}`} onClick={screenSharing ? stopScreenShare : shareScreen}><IExtra.Screen size={24} /></button>}
                <button className="call-btn decline" onClick={hangup}><I.PhoneOff /></button>
              </>
            )}
          </div>
        </div>
      )}

      {msgMenu && (
        <>
          <div className="msg-menu-backdrop" onClick={() => setMsgMenu(null)} />
          <div className="msg-menu anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="msg-menu-title">
              {msgMenu.type === 'text' ? msgMenu.content.slice(0, 60) :
                msgMenu.type === 'image' ? '📷 Фото' :
                msgMenu.type === 'audio' ? '🎤 Голосовое' :
                msgMenu.type === 'file' ? `📎 ${msgMenu.fileName}` :
                msgMenu.type === 'music' ? `🎵 ${msgMenu.musicTitle}` :
                msgMenu.type === 'game' ? '🎮 Игра' :
                msgMenu.type === 'poll' ? '🎯 Опрос' :
                msgMenu.type === 'dice' ? '🎲 Кубик' :
                msgMenu.type === 'ai' ? '🤖 AI' : ''}
            </div>
            {msgMenu.type !== 'game' && msgMenu.type !== 'poll' && msgMenu.type !== 'ai' && (
              <div className="msg-menu-reactions">{QUICK_REACTIONS.map(e => <button key={e} onClick={() => addReaction(msgMenu, e)}>{e}</button>)}</div>
            )}
            {msgMenu.type === 'text' && <button className="msg-menu-item" onClick={() => startReply(msgMenu)}><span className="icon"><I.Reply size={20} /></span> Ответить</button>}
            {msgMenu.sender === 'me' && msgMenu.type === 'text' && <button className="msg-menu-item" onClick={() => startEdit(msgMenu)}><span className="icon"><I.Edit size={20} /></span> Редактировать</button>}
            <button className="msg-menu-item" onClick={() => startForward(msgMenu)}><span className="icon"><I.Forward size={20} /></span> Переслать</button>
            <button className="msg-menu-item" onClick={() => saveMessage(msgMenu)}><span className="icon"><IExtra.Bookmark size={20} /></span> Сохранить</button>
            {msgMenu.type === 'text' && <button className="msg-menu-item" onClick={() => copyMsg(msgMenu)}><span className="icon"><I.Copy size={20} /></span> Копировать</button>}
            {msgMenu.type === 'text' && <button className="msg-menu-item" onClick={() => translateMsg(msgMenu)}><span className="icon"><IExtra.Translate size={20} /></span> {msgMenu.translated ? 'Убрать перевод' : 'Перевести'}</button>}
            {msgMenu.type === 'image' && <button className="msg-menu-item" onClick={() => { setPhotoView(msgMenu.content); setMsgMenu(null); }}><span className="icon"><IExtra.Grid size={20} /></span> Открыть фото</button>}
            {msgMenu.type === 'file' && <button className="msg-menu-item" onClick={() => downloadFile(msgMenu)}><span className="icon"><IExtra.File size={20} /></span> Скачать</button>}
            {msgMenu.type === 'music' && msgMenu.musicUrl && <button className="msg-menu-item" onClick={() => window.open(msgMenu.musicUrl, '_blank')}><span className="icon"><IExtra.Music size={20} /></span> Открыть трек</button>}
            <button className="msg-menu-item" onClick={() => pinMsg(msgMenu)}><span className="icon"><I.Pin size={20} /></span> {chat?.pinnedMsgIds?.includes(msgMenu.id) ? 'Открепить' : 'Закрепить'}</button>
            <button className="msg-menu-item danger" onClick={() => { setDeleteMenu({ type: 'msg', id: msgMenu.id }); setMsgMenu(null); }}><span className="icon"><I.Trash size={20} /></span> Удалить</button>
          </div>
        </>
      )}

      {chatMenuOpen && chat && (
        <>
          <div className="msg-menu-backdrop" onClick={() => setChatMenuOpen(false)} />
          <div className="msg-menu anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="msg-menu-title">{chat.name}</div>
            {!chat.isGroup && !chat.isChannel && !chat.isAi && !chat.isNotes && <button className="msg-menu-item" onClick={() => { setViewProfile(activeChat); setChatMenuOpen(false); }}><span className="icon"><I.User size={20} /></span> Профиль</button>}
            <button className="msg-menu-item" onClick={() => { setShowWallpaperPicker(true); setChatMenuOpen(false); }}><span className="icon"><IExtra.Wallpaper size={20} /></span> Обои</button>
            <button className="msg-menu-item" onClick={() => { setShowMediaTabs(true); setChatMenuOpen(false); }}><span className="icon"><IExtra.Grid size={20} /></span> Медиа</button>
            <button className="msg-menu-item" onClick={() => { setShowGallery(true); setChatMenuOpen(false); }}><span className="icon"><IExtra.Grid size={20} /></span> Галерея</button>
            <button className="msg-menu-item" onClick={() => { setShowChatSearch(true); setChatMenuOpen(false); }}><span className="icon"><I.Search size={20} /></span> Поиск</button>
            <button className="msg-menu-item" onClick={() => { setShowDisappearMenu(true); setChatMenuOpen(false); }}><span className="icon"><IExtra.Timer size={20} /></span> Самоуничтожение</button>
            <button className="msg-menu-item" onClick={() => { toggleMute(activeChat!); setChatMenuOpen(false); }}><span className="icon">{chat.muted ? <I.Bell size={20} /> : <I.BellOff size={20} />}</span> {chat.muted ? 'Включить звук' : 'Без звука'}</button>
            <button className="msg-menu-item" onClick={() => { toggleArchive(activeChat!); setChatMenuOpen(false); }}><span className="icon"><I.Archive size={20} /></span> {chat.archived ? 'Разархивировать' : 'В архив'}</button>
            <button className="msg-menu-item" onClick={() => { toggleStar(activeChat!); setChatMenuOpen(false); }}><span className="icon">⭐</span> {chat.starred ? 'Убрать из избранного' : 'В избранное'}</button>
            <button className="msg-menu-item" onClick={() => { exportChat(); setChatMenuOpen(false); }}><span className="icon"><I.Copy size={20} /></span> Экспорт</button>
            {chat.isGroup && <button className="msg-menu-item" onClick={() => { setShowAddMember(true); setChatMenuOpen(false); }}><span className="icon"><I.UserPlus size={20} /></span> Добавить участника</button>}
            {!chat.isGroup && !chat.isChannel && !chat.isAi && !chat.isNotes && <button className="msg-menu-item danger" onClick={() => { blockUser(activeChat!); setChatMenuOpen(false); setActiveChat(null); }}><span className="icon">🚫</span> Заблокировать</button>}
            <button className="msg-menu-item danger" onClick={() => { setDeleteMenu({ type: 'chat', id: activeChat! }); setChatMenuOpen(false); }}><span className="icon"><I.Trash size={20} /></span> Удалить</button>
          </div>
        </>
      )}

      {viewProfile && (
        <>
          <div className="msg-menu-backdrop" onClick={() => setViewProfile(null)} />
          <div className="msg-menu anim-slide-up" onClick={e => e.stopPropagation()}>
            {(() => {
              const contact = contacts[viewProfile];
              const userChat = chats[viewProfile];
              const displayName = contact?.displayName || userChat?.name || viewProfile;
              const online = contact?.online;
              const msgCount = userChat?.messages.length || 0;
              const avatar = contact?.avatar;
              const isBlocked = settings.blockedUsers.includes(viewProfile);
              return (
                <div className="user-profile">
                  <div className={`user-profile-avatar ${online ? 'online' : ''}`} style={avatar ? { backgroundImage: `url(${avatar})`, backgroundSize: 'cover', color: 'transparent' } : {}}>{!avatar && initial(displayName)}</div>
                  <div className="user-profile-name">{displayName}</div>
                  <div className="user-profile-id">@{viewProfile}</div>
                  <div className="user-profile-status">
                    {online ? <><span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--green)', display: 'inline-block' }} /> В сети</> : <><span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--text-tertiary)', display: 'inline-block' }} /> {contact ? fmtLastSeen(contact.lastSeen) : 'не в сети'}</>}
                  </div>
                  <div className="user-profile-stats">
                    <div className="user-profile-stat"><div className="num">{msgCount}</div><div className="label">Сообщений</div></div>
                    <div className="user-profile-stat"><div className="num">{contact ? Math.floor((Date.now() - contact.lastSeen) / 3600000) + 'ч' : '—'}</div><div className="label">Был(а)</div></div>
                  </div>
                  <button className="pill-btn filled" style={{ padding: '14px', fontSize: 16, width: '100%' }} onClick={() => { setViewProfile(null); setActiveChat(viewProfile); setTab('chats'); }}>Написать</button>
                  <div className="danger-zone">
                    <div className="settings-group">
                      <div className="settings-item" onClick={() => { try { navigator.clipboard.writeText(viewProfile); showToast('Скопировано'); } catch {} }}>
                        <div className="icon-box" style={{ background: 'var(--blue)' }}><I.Copy size={18} /></div>
                        <span className="label">Скопировать ID</span>
                        <I.Chevron />
                      </div>
                      {isBlocked ? (
                        <div className="settings-item" onClick={() => { unblockUser(viewProfile); setViewProfile(null); }}>
                          <div className="icon-box" style={{ background: 'var(--green)' }}>✓</div>
                          <span className="label">Разблокировать</span>
                        </div>
                      ) : (
                        <div className="settings-item" onClick={() => { blockUser(viewProfile); setViewProfile(null); }}>
                          <div className="icon-box" style={{ background: 'var(--red)' }}>🚫</div>
                          <span className="label" style={{ color: 'var(--red)' }}>Заблокировать</span>
                        </div>
                      )}
                      <div className="settings-item" onClick={() => { setDeleteMenu({ type: 'chat', id: viewProfile }); setViewProfile(null); }}>
                        <div className="icon-box" style={{ background: 'var(--red)' }}><I.Trash size={18} /></div>
                        <span className="label" style={{ color: 'var(--red)' }}>Удалить чат</span>
                      </div>
                    </div>
                  </div>
                  <button className="btn gray" style={{ marginTop: 20, width: '100%' }} onClick={() => setViewProfile(null)}>Закрыть</button>
                </div>
              );
            })()}
          </div>
        </>
      )}

      {/* SIDEBAR */}
      <div className={`panel sidebar ${(activeChat && tab === 'chats') || (activeNews && tab === 'news') || (activeChat && tab === 'tools') ? 'hidden' : ''}`}>

        {tab === 'chats' && (
          <>
            <div className="large-header">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 8 }}>
                <h1>Чаты</h1>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="circle-btn" onClick={() => setShowMassSend(true)} title="Массовая отправка"><I.Users size={20} /></button>
                  <button className="circle-btn" onClick={() => setShowNewChat(true)}><I.Plus /></button>
                </div>
              </div>
              <div className="search-wrapper">
                <div className="search-icon"><I.Search size={16} /></div>
                <input type="text" className="ios-search" placeholder="Поиск сообщений..." value={globalSearch || searchQ} onChange={e => { setGlobalSearch(e.target.value); setSearchQ(e.target.value); }} />
              </div>
            </div>

            {globalSearch.trim().length >= 2 ? (
              <div className="list-scroll hide-scrollbar">
                <div className="global-search-section">
                  <div className="global-search-title">🔍 Найдено ({globalSearchResults.length})</div>
                  {globalSearchResults.map(({ chatId, chatName, msg }) => (
                    <div key={msg.id} className="search-result-item" onClick={() => { setActiveChat(chatId); setGlobalSearch(''); setSearchQ(''); setChatSearch(globalSearch); }}>
                      <div className="search-result-chat">💬 {chatName} <span style={{ fontWeight: 400, opacity: 0.6, marginLeft: 'auto', fontSize: 11 }}>{fmtFullTime(msg.timestamp)}</span></div>
                      <div className="search-result-text">{highlightMatch(msg.content, globalSearch)}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="folder-tabs hide-scrollbar">
                  {FOLDERS.map(f => <button key={f} className={`folder-tab ${folder === f ? 'active' : ''}`} onClick={() => setFolder(f)}>{f}</button>)}
                </div>
                <div className="list-scroll hide-scrollbar ios-list">
                  {filteredChats.length === 0 && (
                    <div className="empty-state">
                      <div className="circle"><I.Msg size={32} /></div>
                      <div className="title">Нет чатов</div>
                      <div className="desc">Нажми + чтобы начать</div>
                    </div>
                  )}
                  {filteredChats.sort((a, b) => {
                    if (a.starred && !b.starred) return -1;
                    if (!a.starred && b.starred) return 1;
                    return (b.messages[b.messages.length - 1]?.timestamp || 0) - (a.messages[a.messages.length - 1]?.timestamp || 0);
                  }).map(c => {
                    const last = c.messages[c.messages.length - 1];
                    const online = contacts[c.id]?.online;
                    const avatar = contacts[c.id]?.avatar;
                    return (
                      <div key={c.id} className="ios-list-item" onClick={() => { setActiveChat(c.id); setChats(p => ({ ...p, [c.id]: { ...p[c.id], unreadCount: 0 } })); }} onContextMenu={(e) => { e.preventDefault(); toggleStar(c.id); }}>
                        <div className={`avatar ${online ? 'online' : ''}`} style={{ ...(c.isChannel ? { background: 'linear-gradient(180deg, #ff9500, #ff3b30)' } : {}), ...(c.isAi ? { background: 'var(--gradient-blue)' } : {}), ...(c.isNotes ? { background: 'var(--gradient-orange)' } : {}), ...(avatar ? { backgroundImage: `url(${avatar})`, backgroundSize: 'cover', color: 'transparent' } : {}) }}>
                          {c.isAi ? '🤖' : c.isNotes ? '📝' : (!avatar && (c.isChannel ? <I.Megaphone size={24} /> : initial(c.name)))}
                        </div>
                        <div className="list-content">
                          <div className="list-name">
                            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              {c.starred && '⭐'}{c.name}
                              {c.muted && <span style={{ fontSize: 12, opacity: 0.6 }}>🔕</span>}
                            </span>
                            {last && <span className="time">{fmtListTime(last.timestamp)}</span>}
                          </div>
                          <div className="list-preview">
                            <span className="text">
                              {typing[c.id] ? <span style={{ color: 'var(--blue)' }}>печатает...</span> :
                                !last ? 'Нет сообщений' :
                                last.type === 'image' ? '📷 Фото' :
                                last.type === 'audio' ? '🎤 Голосовое' :
                                last.type === 'file' ? `📎 ${last.fileName || 'Файл'}` :
                                last.type === 'music' ? `🎵 ${last.musicTitle}` :
                                last.type === 'game' ? '🎮 Игра' :
                                last.type === 'poll' ? '🎯 Опрос' :
                                last.type === 'dice' ? '🎲' :
                                last.type === 'ai' ? '🤖 ' + last.content.slice(0, 30) :
                                (last.sender === 'me' ? 'Вы: ' : '') + last.content}
                            </span>
                            {c.unreadCount > 0 && <span className="unread-badge" style={c.muted ? { background: 'var(--text-tertiary)' } : {}}>{c.unreadCount > 99 ? '99+' : c.unreadCount}</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {tab === 'contacts' && (
          <>
            <div className="large-header">
              <h1 style={{ marginBottom: 8 }}>Поиск</h1>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="search-wrapper" style={{ flex: 1 }}>
                  <div className="search-icon"><I.Search size={16} /></div>
                  <input type="text" className="ios-search" placeholder="ID пользователя" value={addContactId} onChange={e => setAddContactId(e.target.value)} onKeyDown={e => e.key === 'Enter' && connectTo(addContactId)} />
                </div>
                <button className="circle-btn filled" onClick={() => connectTo(addContactId)}><I.UserPlus size={20} /></button>
              </div>
            </div>
            <div className="list-scroll hide-scrollbar">
              <div className="settings-section-title" style={{ paddingTop: 16 }}>Контакты ({contactsList.length})</div>
              <div className="ios-list">
                {contactsList.length === 0 && (
                  <div className="empty-state" style={{ padding: 40 }}><div className="desc">Пока нет контактов</div></div>
                )}
                {contactsList.map(c => (
                  <div key={c.peerId} className="ios-list-item" onClick={() => connectTo(c.peerId)}>
                    <div className={`avatar ${c.online ? 'online' : ''}`} style={{ background: c.avatar ? `url(${c.avatar}) center/cover` : 'var(--fill-primary)', color: c.avatar ? 'transparent' : 'var(--text-secondary)' }}>{!c.avatar && initial(c.displayName)}</div>
                    <div className="list-content">
                      <div className="list-name"><span>{c.displayName}</span></div>
                      <div className="list-preview"><span className="text">@{c.peerId} · {fmtLastSeen(c.lastSeen)}</span></div>
                    </div>
                  </div>
                ))}
              </div>
              {blockedList.length > 0 && (
                <>
                  <div className="settings-section-title" style={{ paddingTop: 16 }}>Заблокированные ({blockedList.length})</div>
                  <div className="ios-list">
                    {blockedList.map(c => (
                      <div key={c.peerId} className="ios-list-item" onClick={() => unblockUser(c.peerId)}>
                        <div className="avatar" style={{ background: 'var(--fill-primary)', color: 'var(--text-secondary)' }}>{initial(c.displayName)}</div>
                        <div className="list-content"><div className="list-name"><span>{c.displayName} 🚫</span></div><div className="list-preview"><span className="text">Нажми чтобы разблокировать</span></div></div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {/* НОВАЯ ВКЛАДКА ИНСТРУМЕНТЫ */}
        {tab === 'tools' && (
          <>
            <div className="large-header"><h1 style={{ marginBottom: 0 }}>Инструменты</h1></div>
            <div className="list-scroll hide-scrollbar" style={{ padding: 16 }}>
              <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600 }}>🤖 Помощники</div>
              <div className="tools-grid" style={{ padding: 0 }}>
                <button className="tool-card ai" onClick={openAiChat}>
                  <span className="tool-card-icon">🤖</span>
                  <span className="tool-card-label">AI Ассистент</span>
                </button>
                <button className="tool-card notes" onClick={openNotes}>
                  <span className="tool-card-icon">📝</span>
                  <span className="tool-card-label">Заметки</span>
                </button>
                <button className="tool-card saved" onClick={openSaved}>
                  <span className="tool-card-icon">💾</span>
                  <span className="tool-card-label">Сохранённые</span>
                </button>
              </div>

              <div style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: '24px 0 12px', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600 }}>⚡ Быстрые действия</div>
              <div className="settings-group" style={{ margin: 0 }}>
                <div className="settings-item" onClick={() => setShowPollCreator(true)}>
                  <div className="icon-box" style={{ background: 'var(--gradient-purple)' }}>🎯</div>
                  <span className="label">Создать опрос</span>
                  <I.Chevron />
                </div>
                <div className="settings-item" onClick={() => { const v = Math.floor(Math.random() * 6) + 1; showToast(`🎲 Выпало: ${v}`); }}>
                  <div className="icon-box" style={{ background: 'var(--gradient-pink)' }}>🎲</div>
                  <span className="label">Кубик</span>
                  <I.Chevron />
                </div>
                <div className="settings-item" onClick={() => { const v = Math.floor(Math.random() * 100) + 1; showToast(`🎯 Число: ${v}`); }}>
                  <div className="icon-box" style={{ background: 'var(--gradient-orange)' }}>🎯</div>
                  <span className="label">Случайное число</span>
                  <I.Chevron />
                </div>
                <div className="settings-item" onClick={() => setShowMassSend(true)}>
                  <div className="icon-box" style={{ background: 'var(--gradient-blue)' }}><I.Users size={18} /></div>
                  <span className="label">Массовая отправка</span>
                  <I.Chevron />
                </div>
              </div>

              <div style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: '24px 0 12px', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600 }}>📊 Информация</div>
              <div className="settings-group" style={{ margin: 0 }}>
                <div className="settings-item" onClick={() => setTab('dashboard')}>
                  <div className="icon-box" style={{ background: 'var(--gradient-cyan)' }}><IExtra.Chart size={18} /></div>
                  <span className="label">Дашборд</span>
                  <span className="value">{rates.length > 0 ? '✓' : 'Открыть'} <I.Chevron /></span>
                </div>
                <div className="settings-item" onClick={() => setTab('achievements')}>
                  <div className="icon-box" style={{ background: 'var(--gradient-orange)' }}><IExtra.Trophy size={18} /></div>
                  <span className="label">Достижения</span>
                  <span className="value">{chatAchievements.filter(a => a.unlocked).length}/{chatAchievements.length} <I.Chevron /></span>
                </div>
                <div className="settings-item" onClick={() => setTab('news')}>
                  <div className="icon-box" style={{ background: 'var(--gradient-green)' }}><I.Globe size={18} /></div>
                  <span className="label">Новости</span>
                  <I.Chevron />
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'news' && (
          <>
            <div className="large-header">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <h1 style={{ marginBottom: 0 }}>Новости</h1>
                <button className="circle-btn" onClick={refreshNews} disabled={newsLoading} style={{ transition: 'transform 0.8s', transform: newsRefreshing ? 'rotate(360deg)' : 'none' }}><I.Refresh size={20} /></button>
              </div>
              <div className="search-wrapper">
                <div className="search-icon"><I.Search size={16} /></div>
                <input type="text" className="ios-search" placeholder="Поиск" value={newsSearch} onChange={e => { setNewsSearch(e.target.value); setNewsPage(1); }} />
              </div>
            </div>
            <div className="news-categories hide-scrollbar">
              {NEWS_CATEGORIES.map(cat => <button key={cat} className={`cat-pill ${newsCategory === cat ? 'active' : ''}`} onClick={() => { setNewsCategory(cat); setNewsPage(1); }}>{cat}</button>)}
            </div>
            <div className="list-scroll hide-scrollbar" ref={newsScrollRef} onScroll={handleNewsScroll}>
              {newsLoading && news.length === 0 && <>{[1,2,3,4,5].map(i => <div key={i} className="news-skeleton"><div className="skeleton-thumb" /><div className="skeleton-lines"><div className="skeleton-line w60" /><div className="skeleton-line w90" /><div className="skeleton-line w80" /></div></div>)}</>}
              {!newsLoading && lastNewsUpdate > 0 && <div className="refresh-pill" onClick={refreshNews}><span className="refresh-icon"><I.Refresh size={12} /></span>Обновлено {timeAgo(lastNewsUpdate)} назад</div>}
              {(() => {
                const filtered = news.filter(n => { const catMatch = newsCategory === 'Все' || n.category === newsCategory; const searchMatch = !newsSearch || n.title.toLowerCase().includes(newsSearch.toLowerCase()); return catMatch && searchMatch; });
                const visible = filtered.slice(0, newsPage * NEWS_PER_PAGE);
                if (filtered.length === 0 && !newsLoading) return <div className="empty-state"><div className="circle"><I.Globe size={32} /></div><div className="title">Нет новостей</div><div className="desc">Потяни обновить</div></div>;
                return visible.map(item => (
                  <div key={item.id} className="news-item" onClick={() => setActiveNews(item.id)}>
                    {item.imageUrl && <img src={item.imageUrl} alt="" className="news-thumb" onError={(e) => (e.currentTarget.style.display = 'none')} />}
                    <div className="news-content">
                      <div>
                        <div className="news-meta"><span className="src">{item.source}</span> · <span>{timeAgo(item.pubDate)}</span></div>
                        <div className="news-headline">{item.title}</div>
                      </div>
                    </div>
                  </div>
                ));
              })()}
              {newsLoadingMore && <div className="news-progress"><div className="spinner-small" />Загрузка...</div>}
            </div>
          </>
        )}

        {/* DASHBOARD С ВЫБОРОМ ГОРОДА */}
        {tab === 'dashboard' && (
          <>
            <div className="large-header">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <h1 style={{ marginBottom: 0 }}>Дашборд</h1>
                <button className="circle-btn" onClick={loadDashboard} disabled={dashLoading}><I.Refresh size={20} /></button>
              </div>
            </div>
            <div className="list-scroll hide-scrollbar">
              <div className="dashboard-grid">
                {/* ВАЛЮТЫ */}
                <div className="dashboard-card">
                  <div className="dashboard-card-title">💰 Курсы валют</div>
                  {rates.map(r => (
                    <div key={r.code} className="rate-row">
                      <span><span className="rate-symbol">{r.code}</span> {r.symbol}</span>
                      <span className="rate-value">{r.rate.toFixed(2)}</span>
                      <span className={`rate-change ${r.change >= 0 ? 'up' : 'down'}`}>{r.change >= 0 ? '+' : ''}{r.change.toFixed(2)}%</span>
                    </div>
                  ))}
                  {rates.length === 0 && <div style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>Загрузка...</div>}
                </div>

                {/* ПОГОДА — С ВЫБОРОМ ГОРОДА */}
                {weather && (
                  <div className="dashboard-card">
                    <div className="dashboard-card-title" style={{ cursor: 'pointer' }} onClick={() => setShowCityPicker(true)}>
                      🌤 Погода · {weather.city} <span style={{ fontSize: 10, opacity: 0.6, marginLeft: 4 }}>▼</span>
                    </div>
                    <div className="weather-hero">
                      <div className="weather-icon">{weather.icon}</div>
                      <div>
                        <div className="weather-temp">{weather.temp}°</div>
                        <div className="weather-city">ощущ. {weather.feels}°</div>
                      </div>
                    </div>
                    <div style={{ fontSize: 14 }}>{weather.desc}</div>
                    <div className="weather-meta"><span>💧 {weather.humidity}%</span><span>💨 {weather.wind} км/ч</span></div>
                    <button className="pill-btn" style={{ marginTop: 8, fontSize: 12 }} onClick={() => setShowCityPicker(true)}>📍 Сменить город</button>
                  </div>
                )}

                {/* АКЦИИ */}
                <div className="dashboard-card" style={{ gridColumn: 'span 2' }}>
                  <div className="dashboard-card-title">📈 Акции</div>
                  {stocks.map(s => (
                    <div key={s.symbol} className="rate-row">
                      <span><span className="rate-symbol">{s.symbol}</span> {s.name}</span>
                      <span className="rate-value">${s.price.toFixed(2)}</span>
                      <span className={`rate-change ${s.change >= 0 ? 'up' : 'down'}`}>{s.change >= 0 ? '+' : ''}{s.change.toFixed(2)}%</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Статистика */}
              <div className="settings-section-title" style={{ paddingTop: 16 }}>📊 Статистика</div>
              <div className="stats-grid">
                <div className="stat-card"><div className="num">{myStats.totalMsgs}</div><div className="label">Сообщений</div></div>
                <div className="stat-card"><div className="num">{myStats.totalChats}</div><div className="label">Чатов</div></div>
                <div className="stat-card"><div className="num">{myStats.streak}</div><div className="label">Активных дней</div></div>
                <div className="stat-card"><div className="num">{myStats.hasCalls ? '✓' : '—'}</div><div className="label">Звонки</div></div>
              </div>
            </div>
          </>
        )}

        {tab === 'achievements' && (
          <>
            <div className="large-header"><h1 style={{ marginBottom: 0 }}>🏆 Достижения</h1></div>
            <div className="list-scroll hide-scrollbar" style={{ padding: '12px 16px' }}>
              <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 12 }}>
                Открыто {chatAchievements.filter(a => a.unlocked).length} из {chatAchievements.length}
              </div>
              {chatAchievements.map(a => (
                <div key={a.id} className={`achievement ${a.unlocked ? 'unlocked' : 'locked'}`}>
                  <div className="achievement-icon">{a.icon}</div>
                  <div className="achievement-info">
                    <div className="achievement-title">{a.title}</div>
                    <div className="achievement-desc">{a.desc}</div>
                    {!a.unlocked && a.progress !== undefined && a.target && (
                      <div className="achievement-progress"><div className="achievement-progress-bar" style={{ width: `${(a.progress / a.target) * 100}%` }} /></div>
                    )}
                  </div>
                  {a.unlocked && <div style={{ fontSize: 24 }}>✓</div>}
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'settings' && (
          <>
            <div className="large-header"><h1 style={{ marginBottom: 0 }}>Настройки</h1></div>
            <div className="list-scroll hide-scrollbar" style={{ paddingBottom: 20 }}>
              <div className="settings-section">
                <div className="settings-section-title">Внешний вид</div>
                <div className="settings-group">
                  <div className="settings-item" onClick={() => setThemeF(theme === 'light' ? 'dark' : 'light')}>
                    <span className="label">Тема</span>
                    <span className="value">{theme === 'light' ? 'Светлая' : 'Тёмная'} <I.Chevron /></span>
                  </div>
                  <div className="settings-item">
                    <span className="label">Авто-тема</span>
                    <div className={`switch ${autoTheme ? 'on' : ''}`} onClick={() => setAutoTheme(!autoTheme)} />
                  </div>
                  <div className="settings-item">
                    <span className="label">Акцент</span>
                    <div className="color-row">
                      {ACCENT_COLORS.map(c => <div key={c} className={`color-dot ${accent === c ? 'active' : ''}`} style={{ background: c }} onClick={() => setAccentF(c)} />)}
                    </div>
                  </div>
                  <div className="settings-item"><span className="label">Размер шрифта: {fontSize}%</span></div>
                  <div style={{ padding: '0 16px 12px' }}>
                    <input type="range" min={80} max={120} value={fontSize} onChange={e => setFontSize(Number(e.target.value))} style={{ width: '100%' }} />
                  </div>
                </div>
              </div>
              <div className="settings-section">
                <div className="settings-section-title">Шрифт</div>
                {FONTS.map(f => (
                  <div key={f.id} className={`font-preview ${f.id} ${fontFamily === f.id ? 'active' : ''}`} onClick={() => setFontFamily(f.id)} style={{ fontFamily: f.css }}>
                    <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>{f.name} {fontFamily === f.id && '✓'}</div>
                    <div style={{ fontSize: 13, opacity: 0.7 }}>Пример: Привет! Hello! 123</div>
                  </div>
                ))}
              </div>
              <div className="settings-section">
                <div className="settings-section-title">🔐 Безопасность</div>
                <div className="settings-group">
                  <div className="settings-item" onClick={() => { if (settings.pinEnabled) disablePin(); else { setPinMode('setup'); setPinInput(''); setLocked(false); setAuthed(false); showToast('Установите PIN'); } }}>
                    <div className="icon-box" style={{ background: 'var(--gradient-pink)' }}><I.Shield size={18} /></div>
                    <span className="label">PIN-код</span>
                    <div className={`switch ${settings.pinEnabled ? 'on' : ''}`} />
                  </div>
                  <div className="settings-item" onClick={enableBiometric}>
                    <div className="icon-box" style={{ background: 'var(--gradient-green)' }}>👆</div>
                    <span className="label">Face ID / Touch ID</span>
                    <span className="value">{settings.biometricEnabled ? '✓' : biometricAvailable ? 'Выкл' : 'Н/Д'}</span>
                  </div>
                  <div className="settings-item">
                    <div className="icon-box" style={{ background: 'var(--gradient-orange)' }}>⏱</div>
                    <span className="label">Автоблокировка</span>
                    <span className="value">{autoLockMin} мин</span>
                  </div>
                  <div style={{ padding: '0 16px 12px' }}>
                    <input type="range" min={1} max={30} value={autoLockMin} onChange={e => setAutoLockMin(Number(e.target.value))} style={{ width: '100%' }} />
                  </div>
                  <div className="settings-item" onClick={() => setEncF(encMethod === 'AES-256' ? 'ChaCha20' : encMethod === 'ChaCha20' ? 'XOR' : 'AES-256')}>
                    <div className="icon-box" style={{ background: 'var(--gradient-green)' }}><I.Shield size={18} /></div>
                    <span className="label">Шифрование</span>
                    <span className="value">{encMethod} <I.Chevron /></span>
                  </div>
                  <div className="settings-item" onClick={panicWipe}>
                    <div className="icon-box" style={{ background: 'var(--gradient-pink)' }}>🚨</div>
                    <span className="label" style={{ color: 'var(--red)' }}>Паника: стереть всё</span>
                  </div>
                </div>
              </div>
              <div className="settings-section">
                <div className="settings-section-title">Уведомления</div>
                <div className="settings-group">
                  <div className="settings-item" onClick={enableNotif}>
                    <div className="icon-box" style={{ background: 'var(--gradient-pink)' }}><I.Bell size={18} /></div>
                    <span className="label">Push-уведомления</span>
                    <div className={`switch ${notifOn ? 'on' : ''}`} />
                  </div>
                  <div className="settings-item">
                    <div className="icon-box" style={{ background: 'var(--gradient-purple)' }}>📳</div>
                    <span className="label">Вибрация</span>
                    <div className={`switch ${settings.vibrationEnabled ? 'on' : ''}`} onClick={() => setSettings(s => ({ ...s, vibrationEnabled: !s.vibrationEnabled }))} />
                  </div>
                  <div className="settings-item">
                    <div className="icon-box" style={{ background: 'var(--gradient-purple)' }}>⏰</div>
                    <span className="label">Напоминания</span>
                    <div className={`switch ${settings.remindersEnabled ? 'on' : ''}`} onClick={() => setSettings(s => ({ ...s, remindersEnabled: !s.remindersEnabled }))} />
                  </div>
                </div>
              </div>
              <div className="settings-section">
                <div className="settings-section-title">Перевод</div>
                <div className="settings-group">
                  <div className="settings-item" onClick={() => setShowLangPicker(true)}>
                    <div className="icon-box" style={{ background: 'var(--gradient-blue)' }}><IExtra.Translate size={18} /></div>
                    <span className="label">Переводить на</span>
                    <span className="value">{langName(targetLang)} <I.Chevron /></span>
                  </div>
                </div>
              </div>
              <div className="settings-section">
                <div className="settings-section-title">🌍 Погода</div>
                <div className="settings-group">
                  <div className="settings-item" onClick={() => setShowCityPicker(true)}>
                    <div className="icon-box" style={{ background: 'var(--gradient-cyan)' }}>📍</div>
                    <span className="label">Город для погоды</span>
                    <span className="value">{selectedCity} <I.Chevron /></span>
                  </div>
                </div>
              </div>
              <div className="settings-section">
                <div className="settings-section-title">Данные</div>
                <div className="settings-group">
                  <div className="settings-item" onClick={inviteLink}>
                    <div className="icon-box" style={{ background: 'var(--gradient-blue)' }}><I.Link size={18} /></div>
                    <span className="label">Пригласить друга</span>
                    <I.Chevron />
                  </div>
                  <div className="settings-item" onClick={exportChat}>
                    <div className="icon-box" style={{ background: 'var(--fill-primary)' }}><I.Copy size={18} /></div>
                    <span className="label">Экспорт чата</span>
                    <I.Chevron />
                  </div>
                  <div className="settings-item" onClick={clearChats}>
                    <div className="icon-box" style={{ background: 'var(--gradient-pink)' }}><I.Trash size={18} /></div>
                    <span className="label" style={{ color: 'var(--red)' }}>Удалить все чаты</span>
                  </div>
                </div>
              </div>
              {pwaPrompt && (
                <div className="settings-section">
                  <div className="settings-section-title">Приложение</div>
                  <div className="settings-group">
                    <div className="settings-item" onClick={installPWA}>
                      <div className="icon-box" style={{ background: 'var(--gradient-blue)' }}><I.Msg size={18} /></div>
                      <span className="label">Установить на устройство</span>
                      <I.Chevron />
                    </div>
                  </div>
                </div>
              )}
              <div style={{ padding: '12px 16px', color: 'var(--text-tertiary)', fontSize: 13, textAlign: 'center' }}>
                TCK HUB · v8.0 · {device.toUpperCase()}
              </div>
            </div>
          </>
        )}

        {tab === 'profile' && (
          <>
            <div className="large-header"><h1 style={{ marginBottom: 0 }}>Профиль</h1></div>
            <div className="list-scroll hide-scrollbar">
              <div className="profile-header">
                <div className="profile-avatar" style={myAvatar ? { backgroundImage: `url(${myAvatar})`, backgroundSize: 'cover', color: 'transparent' } : {}}>{!myAvatar && initial(myName)}</div>
                <input type="file" ref={avatarInput} accept="image/*" style={{ display: 'none' }} onChange={onAvatar} />
                <button className="pill-btn" style={{ marginTop: 10 }} onClick={() => avatarInput.current?.click()}>{myAvatar ? 'Изменить аватар' : 'Загрузить аватар'}</button>
                <div className="profile-name" style={{ marginTop: 12 }}>{myName}</div>
                <div className="profile-id">@{myId}</div>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 8 }}>{device === 'pc' ? '🖥 ПК' : device === 'android' ? '📱 Android' : '🍎 iOS'}</div>
              </div>
              <div className="settings-section" style={{ marginTop: 20 }}>
                <div className="settings-group">
                  <div className="settings-item" onClick={inviteLink}>
                    <div className="icon-box" style={{ background: 'var(--gradient-blue)' }}><I.Link size={18} /></div>
                    <span className="label">Ссылка-приглашение</span>
                    <I.Chevron />
                  </div>
                  <div className="settings-item" onClick={() => { try { navigator.clipboard.writeText(myId); showToast('Скопировано'); } catch {} }}>
                    <div className="icon-box" style={{ background: 'var(--gradient-purple)' }}><I.Copy size={18} /></div>
                    <span className="label">Скопировать ID</span>
                    <I.Chevron />
                  </div>
                </div>
              </div>
              <div className="settings-section">
                <div className="settings-group">
                  <div className="settings-item" onClick={logout}>
                    <div className="icon-box" style={{ background: 'var(--gradient-pink)' }}><I.Logout size={18} /></div>
                    <span className="label" style={{ color: 'var(--red)' }}>Выйти</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {(device === 'android' || device === 'ios') && (
          <div className="tab-bar">
            <div className={`tab-item ${tab === 'chats' ? 'active' : ''}`} onClick={() => setTab('chats')}><I.Msg size={26} /><span>Чаты</span>{totalUnread > 0 && <span className="badge">{totalUnread > 9 ? '9+' : totalUnread}</span>}</div>
            <div className={`tab-item ${tab === 'contacts' ? 'active' : ''}`} onClick={() => setTab('contacts')}><I.Search size={24} /><span>Поиск</span></div>
            <div className={`tab-item ${tab === 'tools' ? 'active' : ''}`} onClick={() => setTab('tools')}><IExtra.Bot size={24} /><span>Tools</span></div>
            <div className={`tab-item ${tab === 'dashboard' ? 'active' : ''}`} onClick={() => setTab('dashboard')}><IExtra.Chart size={24} /><span>Инфо</span></div>
            <div className={`tab-item ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}><I.Settings size={24} /><span>Ещё</span></div>
          </div>
        )}
      </div>

      {/* MAIN CHAT */}
      <div className={`panel main-chat ${(activeChat && tab === 'chats') || (activeNews && tab === 'news') || (activeChat && tab === 'tools') ? 'active' : ''}`}>
        {tab === 'news' ? (
          activeNewsItem ? (
            <>
              <div className="compact-header">
                <button className="circle-btn mobile-only" onClick={() => setActiveNews(null)}><I.Back /></button>
                <div className="title" style={{ flex: 1 }}>Статья</div>
                <button className="circle-btn gray" onClick={() => { navigator.clipboard.writeText(activeNewsItem.link); showToast('Ссылка'); }}><I.Copy size={20} /></button>
              </div>
              <div className="news-reader hide-scrollbar">
                {activeNewsItem.imageUrl && <img src={activeNewsItem.imageUrl} alt="" className="news-reader-cover" />}
                <h1 className="news-reader-title">{activeNewsItem.title}</h1>
                <div className="news-reader-info"><span className="src">{activeNewsItem.source}</span>·<span>{activeNewsItem.category}</span>·<span>{timeAgo(activeNewsItem.pubDate)}</span></div>
                <div className="news-reader-content">{activeNewsItem.content}</div>
                <a href={activeNewsItem.link} target="_blank" rel="noopener noreferrer" className="news-reader-link">Читать полностью</a>
              </div>
            </>
          ) : (
            <div className="empty-state desktop-only">
              <div className="circle"><I.Globe size={32} /></div>
              <div className="title">Новости</div>
              <div className="desc">Выберите статью</div>
            </div>
          )
        ) : activeChat && chat ? (
          <>
            <div className="compact-header">
              <button className="circle-btn mobile-only" onClick={() => setActiveChat(null)}><I.Back /></button>
              <div className={`avatar ${contacts[activeChat]?.online ? 'online' : ''}`} style={{ width: 40, height: 40, fontSize: 16, cursor: 'pointer', ...(chat.isAi ? { background: 'var(--gradient-blue)' } : {}), ...(chat.isNotes ? { background: 'var(--gradient-orange)' } : {}), ...(contacts[activeChat]?.avatar ? { backgroundImage: `url(${contacts[activeChat]?.avatar})`, backgroundSize: 'cover', color: 'transparent' } : {}) }} onClick={() => !chat.isGroup && !chat.isAi && !chat.isNotes && setViewProfile(activeChat)}>
                {chat.isAi ? '🤖' : chat.isNotes ? '📝' : (!contacts[activeChat]?.avatar && initial(chat.name))}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="title">{chat.name}</div>
                <div className="subtitle">
                  {typing[activeChat] ? <span style={{ color: 'var(--blue)' }}>печатает...</span> :
                    chat.isAi ? <span style={{ color: 'var(--blue)' }}>AI-ассистент</span> :
                    chat.isNotes ? 'Личные заметки' :
                    chat.isGroup ? (chat.isChannel ? `${chat.peers.length} подписчиков` : `${chat.peers.length} участников`) :
                    contacts[activeChat]?.online ? <><span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', display: 'inline-block' }} /> онлайн</> : 'P2P'}
                </div>
              </div>
              {!chat.isAi && !chat.isNotes && (
                <>
                  <button className="circle-btn gray" onClick={() => setShowChatSearch(!showChatSearch)}><I.Search size={20} /></button>
                  <button className="circle-btn gray" onClick={() => setChatMenuOpen(true)}><I.MoreDots size={20} /></button>
                  {chat.isGroup ? (
                    <>
                      <button className="circle-btn gray" onClick={() => setShowAddMember(true)}><I.UserPlus size={20} /></button>
                      <button className="circle-btn gray" onClick={() => startGroupCall('video')}><I.Video size={20} /></button>
                    </>
                  ) : !chat.isChannel ? (
                    <>
                      <button className="circle-btn gray" onClick={() => startCall('audio')}><I.Phone size={20} /></button>
                      <button className="circle-btn gray" onClick={() => startCall('video')}><I.Video size={20} /></button>
                    </>
                  ) : null}
                </>
              )}
              {(chat.isAi || chat.isNotes) && <button className="circle-btn gray" onClick={() => setChatMenuOpen(true)}><I.MoreDots size={20} /></button>}
            </div>

            {showChatSearch && (
              <div style={{ padding: '8px 16px', borderBottom: '0.5px solid var(--separator)', background: 'var(--bg-secondary)' }}>
                <div className="search-wrapper">
                  <div className="search-icon"><I.Search size={16} /></div>
                  <input type="text" className="ios-search" placeholder="Поиск в чате..." value={chatSearch} onChange={e => setChatSearch(e.target.value)} autoFocus />
                </div>
              </div>
            )}

            {pinnedMessages.length > 0 && !chatSearch && (
              <div className="pinned-carousel">
                {pinnedMessages.map((p, i) => (
                  <div key={p.id} className="pinned-item" onClick={() => document.getElementById(`m-${p.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>
                    <div className="pinned-item-name">📌 {p.senderName}</div>
                    <div className="pinned-item-text">{p.type === 'text' ? p.content : `📎 ${p.type}`}</div>
                    {i === 0 && <div className="pinned-counter">{pinnedMessages.length}</div>}
                  </div>
                ))}
              </div>
            )}

            <div
              className={`messages-scroll hide-scrollbar ${chat.wallpaper && !chat.wallpaper.startsWith('url(') ? 'has-bg ' + chat.wallpaper : ''}`}
              ref={chatScroll}
              style={chat.wallpaper?.startsWith('url(') ? { backgroundImage: chat.wallpaper, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
            >
              {visibleMessages.map((m, i) => {
                const prev = visibleMessages[i - 1];
                const grouped = prev && prev.sender === m.sender && (m.timestamp - prev.timestamp < 60000);
                const showSender = chat.isGroup && m.sender !== 'me' && !chat.isChannel && !grouped;
                const hasExpires = m.expiresAt && m.expiresAt > Date.now();
                const timeLeft = hasExpires ? Math.max(0, Math.floor((m.expiresAt! - Date.now()) / 1000)) : 0;

                if (m.type === 'ai') {
                  return (
                    <div key={m.id} id={`m-${m.id}`} className="msg-row them">
                      <div className="ai-message">
                        <div className="ai-header">🤖 AI Ассистент</div>
                        {m.content}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={m.id}
                    id={`m-${m.id}`}
                    className={`msg-row ${m.sender === 'me' ? 'me' : 'them'} ${grouped ? 'grouped' : ''}`}
                    onMouseDown={() => { longPressTimer.current = setTimeout(() => setMsgMenu(m), 500); }}
                    onMouseUp={() => clearTimeout(longPressTimer.current)}
                    onMouseLeave={() => clearTimeout(longPressTimer.current)}
                    onTouchStart={() => { longPressTimer.current = setTimeout(() => setMsgMenu(m), 500); }}
                    onTouchEnd={() => clearTimeout(longPressTimer.current)}
                  >
                    {showSender && <div className="msg-sender">{m.senderName}</div>}
                    {m.forwarded && <div style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '0 0 2px 14px', display: 'flex', alignItems: 'center', gap: 4 }}><I.Forward size={12} /> Переслано от {m.forwardedFrom}</div>}
                    <div className="msg-bubble" onClick={(e) => { e.stopPropagation(); setMsgMenu(m); }}>
                      {m.replyTo && (
                        <div className="reply-quote" onClick={(e) => { e.stopPropagation(); document.getElementById(`m-${m.replyTo!.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>
                          <div className="reply-quote-name">{m.replyTo.senderName}</div>
                          <div className="reply-quote-text">{m.replyTo.text}</div>
                        </div>
                      )}
                      {m.type === 'text' && m.content}
                      {m.type === 'image' && <img src={m.content} alt="" style={{ maxWidth: '100%', maxHeight: 320, borderRadius: 12, display: 'block' }} onClick={(e) => { e.stopPropagation(); setPhotoView(m.content); }} />}
                      {m.type === 'audio' && <audio src={m.content} controls style={{ maxWidth: 220, height: 36 }} />}
                      {m.type === 'file' && (
                        <div className="file-msg">
                          <div className="file-icon">{getFileIcon(m.fileMime || '', m.fileName || '')}</div>
                          <div className="file-info"><div className="file-name">{m.fileName}</div><div className="file-size">{fmtSize(m.fileSize || 0)}</div></div>
                        </div>
                      )}
                      {m.type === 'music' && (
                        <div className="music-msg" onClick={(e) => { e.stopPropagation(); if (m.musicUrl) window.open(m.musicUrl, '_blank'); }}>
                          <div className="music-icon">🎵</div>
                          <div className="music-info"><div className="music-title">{m.musicTitle}</div><div className="music-artist">{m.musicArtist}</div></div>
                        </div>
                      )}
                      {m.type === 'game' && <div style={{ padding: 12, minWidth: 220 }} onClick={(e) => { e.stopPropagation(); setGameState(m.gameData || { board: Array(9).fill(''), next: 'X' }); setShowGame(true); }}>🎮 <b>Крестики-нолики</b> · нажми</div>}
                      {m.type === 'poll' && m.poll && (
                        <div className="poll-card" onClick={e => e.stopPropagation()}>
                          <div className="poll-question">🎯 {m.poll.question}</div>
                          {m.poll.options.map(opt => {
                            const totalVotes = m.poll!.options.reduce((s, o) => s + o.votes.length, 0);
                            const pct = totalVotes > 0 ? (opt.votes.length / totalVotes) * 100 : 0;
                            const myVote = opt.votes.includes(myName);
                            return (
                              <div key={opt.id} className={`poll-option ${myVote ? 'my-vote' : ''}`} onClick={() => votePoll(m.id, opt.id)}>
                                <div className="poll-option-bar" style={{ width: `${pct}%` }} />
                                <div className="poll-option-text">{opt.text}</div>
                                <div className="poll-option-count">{opt.votes.length} ({pct.toFixed(0)}%)</div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {m.type === 'dice' && <div style={{ fontSize: 32, padding: '8px 12px', textAlign: 'center' }}>{m.content}</div>}
                      {m.translated && <div className="translated-text">🌐 {m.translated}</div>}
                      {hasExpires && <div className="disappear-badge">⏱ {timeLeft}с</div>}
                      {m.type === 'text' && !m.translated && (
                        <button className="translate-btn" onClick={(e) => { e.stopPropagation(); translateMsg(m); }} disabled={translatingId === m.id}>
                          <IExtra.Translate size={12} />{translatingId === m.id ? 'Перевод...' : 'Перевести'}
                        </button>
                      )}
                    </div>
                    {m.reactions && m.reactions.length > 0 && (
                      <div className="reactions-row">
                        {Object.entries(m.reactions.reduce((a, r) => { a[r.emoji] = (a[r.emoji] || 0) + 1; return a; }, {} as Record<string, number>)).map(([e, c]) => (
                          <div key={e} className="reaction-pill" onClick={() => addReaction(m, e)}>{e}{c > 1 && <span style={{ color: 'var(--text-tertiary)', marginLeft: 2 }}>{c}</span>}</div>
                        ))}
                      </div>
                    )}
                    <div className="msg-meta">
                      <span>{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {m.edited && <span className="edited-badge">изм.</span>}
                      {m.sender === 'me' && <span className={`tick ${m.read ? 'read' : ''}`} onClick={(e) => { e.stopPropagation(); showReadInfo(m); }} style={{ cursor: 'pointer' }}>{m.read ? <I.CheckDouble /> : m.delivered ? <I.CheckDouble /> : <I.Check />}</span>}
                    </div>
                  </div>
                );
              })}
              {typing[activeChat] && (
                <div className="msg-row them"><div className="typing-bubble"><div className="typing-dot" /><div className="typing-dot" /><div className="typing-dot" /></div></div>
              )}
              {aiThinking && chat.isAi && (
                <div className="msg-row them">
                  <div className="ai-message">
                    <div className="ai-header">🤖 AI думает...</div>
                    <div className="ai-typing"><span /><span /><span /></div>
                  </div>
                </div>
              )}
            </div>

            {replyingTo && (
              <div className="reply-bar">
                <I.Reply size={20} style={{ color: 'var(--blue)' }} />
                <div className="reply-bar-content"><div className="reply-bar-name">{replyingTo.senderName}</div><div className="reply-bar-text">{replyingTo.type === 'text' ? replyingTo.content : `[${replyingTo.type}]`}</div></div>
                <button className="circle-btn gray" onClick={cancelReply}><I.X size={18} /></button>
              </div>
            )}

            {editingMsg && (
              <div className="edit-bar">
                <I.Edit size={20} style={{ color: 'var(--orange)' }} />
                <div className="edit-bar-content"><div className="edit-bar-label">Редактирование</div><div className="reply-bar-text">{editingMsg.content}</div></div>
                <button className="circle-btn gray" onClick={cancelEdit}><I.X size={18} /></button>
              </div>
            )}

            <input type="file" ref={fileInput} accept="*/*" multiple style={{ display: 'none' }} onChange={onFile} />

            {(!chat.isChannel || chat.roles[myId] === 'admin') ? (
              <>
                <div className="input-bar">
                  {recording ? (
                    <>
                      <button className="circle-btn gray" onClick={cancelRec}><I.X size={20} /></button>
                      <div className="recording-bar"><div className="recording-dot" /><span style={{ flex: 1, fontSize: 15 }}>{fmtTime(recTime)}</span></div>
                      <button className="circle-btn filled" onClick={stopRec}><I.Send /></button>
                    </>
                  ) : (
                    <>
                      <button className="circle-btn gray" onClick={() => setShowFileMenu(true)}><I.Clip /></button>
                      <div className="input-pill">
                        <input
                          type="text"
                          placeholder={editingMsg ? 'Редактировать...' : chat.isAi ? 'Спроси AI...' : 'Сообщение'}
                          value={input}
                          onChange={e => onType(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendText(); } }}
                        />
                        <button className={`circle-btn ${voiceListening ? 'filled' : 'gray'}`} onClick={toggleVoiceInput} style={{ width: 28, height: 28 }} title="Голосовой ввод"><I.Mic size={16} /></button>
                        <button className="circle-btn gray" onClick={(e) => { e.stopPropagation(); setShowEmoji(!showEmoji); }} style={{ width: 28, height: 28 }}><I.Smile size={20} /></button>
                      </div>
                      {input.trim() ? (
                        <>
                          <button className="circle-btn gray" onClick={() => setShowSchedule(true)} title="Отложить"><IExtra.Timer size={20} /></button>
                          <button className="circle-btn filled" onClick={sendText}><I.Send /></button>
                        </>
                      ) : (
                        <button className="circle-btn filled" onClick={startRec}><I.Mic /></button>
                      )}
                    </>
                  )}
                </div>
                {showEmoji && (
                  <div className="emoji-grid hide-scrollbar" onClick={e => e.stopPropagation()}>
                    {EMOJI_LIST.map(e => <button key={e} onClick={() => setInput(t => t + e)}>{e}</button>)}
                  </div>
                )}
              </>
            ) : (
              <div style={{ padding: 16, textAlign: 'center', color: 'var(--text-tertiary)', background: 'var(--header-bg)', borderTop: '0.5px solid var(--separator)' }}>Только админы</div>
            )}
          </>
        ) : (
          <div className="empty-state desktop-only">
            <div style={{ width: 100, height: 100, borderRadius: 30, background: 'var(--gradient-blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', boxShadow: 'var(--shadow-glow-blue)', marginBottom: 8 }}>
              <I.Msg size={48} />
            </div>
            <div className="title" style={{ fontSize: 24 }}>TCK HUB v8.0</div>
            <div className="desc">{device === 'pc' ? 'Выберите чат слева' : 'P2P мессенджер'}</div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 20 }}>
              🤖 AI · 🔐 PIN · 📊 Дашборд · 🌍 Города · 🎯 Опросы · 🎲 Игры · 📰 Новости
            </div>
          </div>
        )}
      </div>

      {/* МОДАЛКИ */}
      {showNewChat && (
        <div className="overlay" onClick={() => setShowNewChat(false)}>
          <div className="sheet anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-title">Новый чат</div>
            <div className="segmented" style={{ marginBottom: 20 }}>
              <button className={newChatType === 'group' ? 'active' : ''} onClick={() => setNewChatType('group')}>Группа</button>
              <button className={newChatType === 'channel' ? 'active' : ''} onClick={() => setNewChatType('channel')}>Канал</button>
            </div>
            <input type="text" className="ios-search" placeholder={newChatType === 'channel' ? 'Название канала' : 'Название группы'} value={newChatName} onChange={e => setNewChatName(e.target.value)} onKeyDown={e => e.key === 'Enter' && createChat()} style={{ paddingLeft: 16, marginBottom: 20 }} />
            <div className="divider" style={{ margin: '0 0 20px' }} />
            <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 8, fontWeight: 500 }}>Или чат с пользователем:</div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
              <input type="text" className="ios-search" placeholder="ID" value={addContactId} onChange={e => setAddContactId(e.target.value)} onKeyDown={e => e.key === 'Enter' && connectTo(addContactId)} style={{ paddingLeft: 16, flex: 1 }} />
              <button className="pill-btn filled" onClick={() => connectTo(addContactId)}>Начать</button>
            </div>
            <button className="btn" onClick={createChat}>Создать</button>
          </div>
        </div>
      )}

      {showAddMember && chat && (
        <div className="overlay" onClick={() => setShowAddMember(false)}>
          <div className="sheet anim-slide-up" onClick={e => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-title">Добавить в «{chat.name}»</div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <input type="text" className="ios-search" placeholder="ID" value={addContactId} onChange={e => setAddContactId(e.target.value)} style={{ paddingLeft: 16, flex: 1 }} />
              <button className="pill-btn filled" onClick={() => { inviteTo(addContactId); setAddContactId(''); }}>Добавить</button>
            </div>
            <div style={{ maxHeight: 300, overflowY: 'auto' }}>
              {contactsList.filter(c => !chat.peers.includes(c.peerId)).map(c => (
                <div key={c.peerId} className="ios-list-item" onClick={() => { inviteTo(c.peerId); setAddContactId(''); }}>
                  <div className="avatar" style={{ width: 40, height: 40, fontSize: 16, background: c.avatar ? `url(${c.avatar}) center/cover` : 'var(--gradient-blue)', color: c.avatar ? 'transparent' : '#fff' }}>{!c.avatar && initial(c.displayName)}</div>
                  <div className="list-content"><div className="list-name"><span>{c.displayName}</span></div><div className="list-preview"><span className="text">@{c.peerId}</span></div></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}