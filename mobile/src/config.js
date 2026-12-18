import Constants from 'expo-constants';
import { Platform } from 'react-native';

// =========================================================================
// DEVELOPER CONFIGURATION: Point this to your Django Backend URL
// - Live Production (Render HTTPS - works anywhere on mobile data/Wi-Fi):
//     https://guna-tour-travels.onrender.com
// - Local Dev Testing (Same Wi-Fi): Set USE_LOCAL_BACKEND = true
// =========================================================================
const PRODUCTION_API_URL = 'https://guna-tour-travels.onrender.com';
const USE_LOCAL_BACKEND = false;

const DJANGO_PORT = '8000';
const LAN_HOST = Constants.expoConfig?.hostUri?.split(':')[0] || '192.168.88.19';

const LOCAL_API_URL =
  Platform.OS === 'web'
    ? `http://127.0.0.1:${DJANGO_PORT}`
    : `http://${LAN_HOST}:${DJANGO_PORT}`;

export const API_BASE_URL = USE_LOCAL_BACKEND ? LOCAL_API_URL : PRODUCTION_API_URL;
