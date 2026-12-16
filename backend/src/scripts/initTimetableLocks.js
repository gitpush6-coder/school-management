import { fileURLToPath } from 'url';
import { deleteApp } from 'firebase-admin/app';
import { FieldValue } from 'firebase-admin/firestore';
import '../config/env.js';
import { adminApp, adminDb } from '../config/firebaseAdmin.js';
import { ALLOWED_WEEKDAYS } from '../services/timetableService.js';

export const TIMETABLE_LOCK_COLLECTION = 'timetableDayLocks';

export async function initTimetableLocks({ db = adminDb } = {}) {
  if (!db) {
    throw new Error('Firebase Admin Firestore is not configured.');
  }

  const created = [];
  const existing = [];

  for (const dayOfWeek of ALLOWED_WEEKDAYS) {
    const ref = db.collection(TIMETABLE_LOCK_COLLECTION).doc(dayOfWeek);
    const snap = await ref.get();
    if (snap.exists) {
      existing.push(dayOfWeek);
      continue;
    }

    await ref.set({
      id: dayOfWeek,
      dayOfWeek,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    created.push(dayOfWeek);
  }

  return { created, existing };
}

async function main() {
  try {
    const result = await initTimetableLocks({ db: adminDb });
    console.log(
      `Timetable lock initialization complete. Created: [${result.created.join(', ')}], Already existed: [${result.existing.join(', ')}]`
    );
  } finally {
    if (adminApp) {
      await deleteApp(adminApp);
    }
  }
}

const isMainModule =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMainModule) {
  main().catch((err) => {
    console.error('Failed to initialize timetable day locks:', err);
    process.exitCode = 1;
  });
}
