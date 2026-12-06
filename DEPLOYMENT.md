# LUCK BUSINESS SHOP — Production Setup & Deployment Guide

## 1. Environment Variables & Secrets
Copy `.env.example` to `.env` (or configure secrets in your hosting provider / AI Studio Secrets):

- `VITE_FIREBASE_API_KEY` — Firebase Web API key from Firebase Console (`luck-business-shop`)
- `VITE_FIREBASE_AUTH_DOMAIN=luck-business-shop.firebaseapp.com`
- `VITE_FIREBASE_DATABASE_URL=https://luck-business-shop-default-rtdb.firebaseio.com`
- `VITE_FIREBASE_PROJECT_ID=luck-business-shop`
- `VITE_FIREBASE_STORAGE_BUCKET=luck-business-shop.firebasestorage.app`
- `VITE_FIREBASE_MESSAGING_SENDER_ID=54787800493`
- `VITE_FIREBASE_APP_ID=1:54787800493:web:e8d0d69326701270b17524`
- `VITE_ADMIN_UID=oDePkDBIg5SpVeR4NeHixjEQkLP2`
- `ADMIN_SESSION_SECRET` — Strong random 32+ char string for server-side signed tokens

Never store the Admin password or private API tokens in frontend code or GitHub.

## 2. Deploy Firebase Security Rules (RTDB & Storage)
```bash
npm install -g firebase-tools
firebase login
firebase use luck-business-shop
firebase deploy --only database,storage
```

## 3. Deploy Cloud Functions & Hosting
```bash
npm run build
cd functions && npm install && npm run build && cd ..
firebase deploy --only functions,hosting
```

## 4. WhatsApp Business Cloud API (Optional Automated Notifications)
By default, checkout opens `https://wa.me/8801871112798` with a prefilled message so the customer can press **Send** in WhatsApp.
To enable automated server-side WhatsApp notifications, configure Meta WhatsApp Cloud API secrets:
- `WHATSAPP_CLOUD_API_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `ADMIN_WHATSAPP_NUMBER=8801871112798`

## 5. Payment Method Setup
After signing in to `/admin`, open **Payment Settings** to enter your active bKash, Nagad, and Bank account numbers. The app intentionally leaves merchant numbers blank until configured by the store owner.

## 6. Database Backups
Use **Admin Dashboard → Database Backup** to export a full JSON snapshot at any time, and enable automated daily Firebase Realtime Database backups in the Firebase Console (Blaze plan).
