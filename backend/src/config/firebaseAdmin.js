import { initializeApp, getApps, getApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import env from './env.js';

let adminApp = null;
let adminAuth = null;
let adminDb = null;

function initFirebaseAdmin() {
  if (!env.firebaseProjectId) {
    console.warn(
      '[Firebase Admin] Missing FIREBASE_PROJECT_ID. Firebase Admin SDK not initialized.'
    );
    return;
  }

  if (!env.hasServiceAccountFile) {
    console.warn(
      `[Firebase Admin] Service account file not found at ${env.googleApplicationCredentials}. ` +
        'Place serviceAccountKey.json in backend/ to enable Firebase Admin SDK.'
    );
    return;
  }

  adminApp =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          credential: applicationDefault(),
          projectId: env.firebaseProjectId,
        });

  adminAuth = getAuth(adminApp);
  adminDb = getFirestore(adminApp);
}

initFirebaseAdmin();

export { adminApp, adminAuth, adminDb };
