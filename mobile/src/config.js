import Constants from 'expo-constants';
import { Platform } from 'react-native';

// =========================================================================
// DEVELOPER CONFIGURATION: Point this to your Django Backend URL
// - Expo Web (same PC):          http://127.0.0.1:8000
// - Physical Phone (Same Wi-Fi): Auto-detects PC Wi-Fi IP from Expo hostUri
// - If port 8000 is busy on 0.0.0.0, change DJANGO_PORT to '8080' and run:
//   ..\venv\Scripts\python.exe manage.py runserver 0.0.0.0:8080
// - Production:                  https://api.gunatravels.in
// =========================================================================
const DJANGO_PORT = '8000';
const LAN_HOST = Constants.expoConfig?.hostUri?.split(':')[0] || '192.168.88.19';

export const API_BASE_URL =
  Platform.OS === 'web'
    ? `http://127.0.0.1:${DJANGO_PORT}`
    : `http://${LAN_HOST}:${DJANGO_PORT}`;
