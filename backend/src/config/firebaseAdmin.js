import {
  initializeApp,
  getApps,
  getApp,
  applicationDefault,
  cert,
} from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import env from './env.js';

let adminApp = null;
let adminAuth = null;
let adminDb = null;

function resolveCredential() {
  if (env.hasFirebaseServiceAccountEnv) {
    return cert({
      projectId: env.firebaseProjectId,
      clientEmail: env.firebaseClientEmail,
      privateKey: env.firebasePrivateKey,
    });
  }

  if (env.hasServiceAccountFile) {
    return applicationDefault();
  }

  return null;
}

function initFirebaseAdmin() {
  if (!env.firebaseProjectId) {
    console.warn(
      '[Firebase Admin] Missing FIREBASE_PROJECT_ID. Firebase Admin SDK not initialized.'
    );
    return;
  }

  if (getApps().length > 0) {
    adminApp = getApp();
    adminAuth = getAuth(adminApp);
    adminDb = getFirestore(adminApp);
    return;
  }

  const credential = resolveCredential();
  if (!credential) {
    console.error(
      '[Firebase Admin] Missing Firebase Admin credentials. Set FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY (for Vercel) or provide a readable GOOGLE_APPLICATION_CREDENTIALS service account file (for local development).'
    );
    return;
  }

  try {
    adminApp = initializeApp({
      credential,
      projectId: env.firebaseProjectId,
    });

    adminAuth = getAuth(adminApp);
    adminDb = getFirestore(adminApp);
  } catch (error) {
    adminApp = null;
    adminAuth = null;
    adminDb = null;
    console.error(
      `[Firebase Admin] Failed to initialize Firebase Admin SDK: ${error?.message || 'Unknown error'}`
    );
  }
}

initFirebaseAdmin();

export { adminApp, adminAuth, adminDb };
