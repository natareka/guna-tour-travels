# Guna Tour & Travels — Developer Customization & Deployment Guide

This guide explains every file in the project, **where to change credentials/content as a developer**, how to run locally, and how to deploy both the **Django Website + Backend** and the **React Native Mobile App** to production.

---

## 1. Project Architecture

```text
guna_tour_travels/
├── backend/                          # Python + Django + SQLite + HTML/CSS/JS Website
│   ├── .env                          # Environment secrets (Razorpay, Travels Email/Phone, SMTP, SMS)
│   ├── .env.example                  # Template of all environment variables
│   ├── requirements.txt              # Python dependencies
│   ├── db.sqlite3                    # SQLite database (auto-created & seeded)
│   ├── guna_project/
│   │   ├── settings.py               # Django settings, media/static, Razorpay, Email & SMS config
│   │   └── urls.py                   # Root URLs + media/static serving
│   ├── travels/
│   │   ├── models.py                 # Vehicle, BulkOffer, TourPackage, Booking, CustomerReview, NotificationLog
│   │   ├── payment_service.py        # 17 Indian Banks schemas, UPI/Card/COD strict validation & Razorpay HMAC
│   │   ├── notifications.py          # Email (SMTP) + SMS (Fast2SMS / Twilio) alerts to Travels
│   │   ├── serializers.py            # DRF API serializers
│   │   ├── views.py                  # Website view + REST APIs + App APK Download endpoint
│   │   ├── admin.py                  # Django Admin dashboard setup
│   │   ├── tests.py                  # Automated test suite
│   │   └── management/commands/
│   │       └── seed_guna_data.py     # Initial All-India fleet, offers, packages & reviews
│   ├── templates/
│   │   └── index.html                # Main Website HTML
│   └── static/
│       ├── css/styles.css            # Navy Blue, Black & White theme styles
│       ├── js/app.js                 # Live quote, strict payment validation, Razorpay & video upload JS
│       ├── images/                   # hero-banner.jpg, app-mockup.jpg, vehicle-*.jpg
│       └── downloads/                # Place your compiled `guna-travels.apk` here
└── mobile/                           # React Native (Expo) Mobile App
    ├── App.js                        # Full Booking, Razorpay Bank/UPI/Card/COD, Bulk Offers & Video Reviews
    ├── app.json                      # Android package name, splash & permissions
    ├── package.json                  # React Native & Expo dependencies
    └── src/
        ├── config.js                 # API_BASE_URL pointing to Django backend
        ├── theme.js                  # Navy Blue, Black & White color tokens
        └── validation.js             # Mobile strict validation rules
```

---

## 2. Where a Developer Needs to Make Changes

### A. Travels Email & Phone Number (Receives Alerts on Booking Submit & Payment Complete)
Edit `backend/.env`:
```env
TRAVELS_NAME=Guna Tour & Travels
TRAVELS_NOTIFICATION_EMAIL=your_travels_email@gmail.com
TRAVELS_NOTIFICATION_PHONE=+919876543210
```

### B. Live Razorpay Payment Gateway Keys
1. Log in to **Razorpay Dashboard** → `Account & Settings` → `API Keys` → Generate Key ID & Key Secret.
2. Put them in `backend/.env`:
```env
RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxx
```
> When `RAZORPAY_KEY_ID` is blank, the project automatically runs in **Built-in Interactive Razorpay Sandbox Mode** so you can test Bank NetBanking, PhonePe/GPay UPI, Card, and COD end-to-end without crashing.

### C. Live Email Delivery (Gmail SMTP)
1. Enable 2-Step Verification on your Google Account and create an **App Password**.
2. Update `backend/.env`:
```env
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=your_travels_email@gmail.com
EMAIL_HOST_PASSWORD=your_16_char_gmail_app_password
DEFAULT_FROM_EMAIL=Guna Tour & Travels <your_travels_email@gmail.com>
```

### D. Live Indian SMS Delivery (Fast2SMS or Twilio)
- **Option 1 — Fast2SMS (Recommended for India):**
```env
SMS_PROVIDER=fast2sms
FAST2SMS_API_KEY=your_fast2sms_api_key
```
- **Option 2 — Twilio:**
```env
SMS_PROVIDER=twilio
TWILIO_ACCOUNT_SID=ACxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxx
TWILIO_FROM_NUMBER=+1xxxxxxxxxx
```

### E. In-App LLM Trip Itinerary Assistant (Gemini / OpenAI)
Set either a **Google Gemini API Key** or an **OpenAI API Key** in `backend/.env` (and Render Environment Variables):
```env
LLM_PROVIDER=auto
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
# Or use OpenAI:
# OPENAI_API_KEY=sk-...
# OPENAI_MODEL=gpt-4o-mini
```
> When no API key is configured (or if an upstream LLM times out), the assistant automatically falls back to the built-in Smart Fleet Planner grounded in your live DB vehicles and promo codes (`GUNABULK20`, `YATRA18`, etc.).

### F. Fleet, Bulk Offers, Tour Packages & Prices
- **Option 1 (No Code):** Log into `http://127.0.0.1:8000/admin/` and add/edit Vehicles, Bulk Offers, Tour Packages, or Bookings directly.
- **Option 2 (Code):** Edit `backend/travels/management/commands/seed_guna_data.py`.

### F. Website Colours, Logo & Images
- **Colours (Navy Blue, Black & White):** Edit `:root` CSS variables at the top of `backend/static/css/styles.css`.
- **Hero, Fleet & App Mockup Images:** Replace images in `backend/static/images/` (`hero-banner.jpg`, `app-mockup.jpg`, `vehicle-sedan.jpg`, `vehicle-tempo.jpg`, `vehicle-volvo.jpg`) and `mobile/assets/images/`.
- **Mobile App Colours:** Edit `mobile/src/theme.js`.

### G. Indian Banks & Validation Rules
- Add or customize Indian banks in `INDIAN_BANKS` inside `backend/travels/payment_service.py`.

### H. Connect Mobile App to Your Server & Enable APK Download
1. Edit `mobile/src/config.js` and set `API_BASE_URL` to your PC's LAN IP (for local phone testing) or your deployed HTTPS domain (for production).
2. After building your Android `.apk`, place it at `backend/static/downloads/guna-travels.apk` (or set `ANDROID_APK_DOWNLOAD_URL` in `backend/.env`). The **"Download Android App"** button on the website will automatically serve it!

---

## 3. Running Locally (Step-by-Step)

### Step 1: Run Backend + Website
```powershell
cd C:\Users\gurun\.gemini\antigravity\scratch\guna_tour_travels\backend
python manage.py migrate
python manage.py seed_guna_data
python manage.py createsuperuser   # Optional: creates /admin/ login
python manage.py runserver 0.0.0.0:8000
```
Open in browser:
- **Website:** `http://127.0.0.1:8000/`
- **Admin Dashboard:** `http://127.0.0.1:8000/admin/`

### Step 2: Run React Native Mobile App
```powershell
cd C:\Users\gurun\.gemini\antigravity\scratch\guna_tour_travels\mobile
npm install
npx expo start
```
Scan the QR code with the **Expo Go** app on Android/iOS (make sure `mobile/src/config.js` uses your PC's Wi-Fi IP like `http://192.168.1.10:8000`).

---

## 4. Production Deployment (Step-by-Step)

### Part 1: Deploy Django Website & API (Render / Railway / Ubuntu VPS)
1. **Production `.env` settings:**
   ```env
   DJANGO_DEBUG=False
   DJANGO_SECRET_KEY=<generate-a-long-random-50-char-key>
   DJANGO_ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com,your-app.onrender.com
   ```
2. **Collect static files:**
   ```bash
   python manage.py collectstatic --noinput
   python manage.py migrate
   python manage.py seed_guna_data
   ```
3. **Start command (Gunicorn):**
   ```bash
   gunicorn guna_project.wsgi:application --bind 0.0.0.0:8000 --workers 3
   ```
4. **If using Ubuntu VPS + Nginx:**
   - Reverse proxy port `80/443` to `127.0.0.1:8000`.
   - Serve `/static/` from `backend/staticfiles/` and `/media/` from `backend/media/` (increase `client_max_body_size 60M;` in Nginx for customer video uploads!).
   - Install free HTTPS SSL using `sudo certbot --nginx -d yourdomain.com`.

### Part 2: Build Android APK / Play Store AAB for React Native App
1. Update `mobile/src/config.js`:
   ```js
   export const API_BASE_URL = 'https://yourdomain.com';
   ```
2. Install EAS CLI & build APK:
   ```bash
   npm install -g eas-cli
   eas login
   cd mobile
   eas build -p android --profile preview
   ```
3. Download the generated `.apk` from Expo EAS and save it as `backend/static/downloads/guna-travels.apk` (or paste the EAS/Play Store link into `ANDROID_APK_DOWNLOAD_URL` in `.env`).
4. For Google Play Store release, run `eas build -p android --profile production` to generate an `.aab` bundle.
