import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import { deleteApp } from 'firebase-admin/app';
import { FieldValue } from 'firebase-admin/firestore';
import '../config/env.js';
import { adminApp, adminAuth, adminDb } from '../config/firebaseAdmin.js';

function promptText(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

export function promptHidden(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error('Interactive terminal (TTY) is required for hidden password input.'));
      return;
    }

    process.stdout.write(question);
    const stdin = process.stdin;
    const wasRaw = Boolean(stdin.isRaw);
    let value = '';

    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    function cleanup() {
      stdin.removeListener('data', onData);
      stdin.setRawMode(wasRaw);
      stdin.pause();
    }

    function onData(chunk) {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          cleanup();
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (ch === '\u0003') {
          cleanup();
          process.stdout.write('\n');
          reject(new Error('Input cancelled by user.'));
          return;
        }
        if (ch === '\u007f' || ch === '\b') {
          if (value.length > 0) {
            value = value.slice(0, -1);
          }
          continue;
        }
        value += ch;
      }
    }

    stdin.on('data', onData);
  });
}

export async function seedAdmin(credentialsProvider) {
  if (!adminApp || !adminAuth || !adminDb) {
    throw new Error(
      'Firebase Admin SDK is not initialized. Verify FIREBASE_PROJECT_ID and serviceAccountKey.json.'
    );
  }

  // Prevent creating duplicate Admin accounts before asking for input
  const existingAdmins = await adminDb
    .collection('users')
    .where('role', '==', 'admin')
    .limit(1)
    .get();

  if (!existingAdmins.empty) {
    console.log(
      '[seedAdmin] An Admin account already exists in Firestore. Aborting without changes.'
    );
    return { created: false, reason: 'admin_already_exists' };
  }

  const input = credentialsProvider
    ? await credentialsProvider()
    : await (async () => {
        const displayName = await promptText('Admin full name: ');
        const email = await promptText('Admin email: ');
        const password = await promptHidden('Admin password (min 6 chars, hidden): ');
        const confirmPassword = await promptHidden('Confirm admin password (hidden): ');

        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }

        return { displayName, email, password };
      })();

  const displayName = input.displayName?.trim();
  const email = input.email?.trim();
  const password = input.password;

  if (!displayName || !email || !password) {
    throw new Error('Admin name, email, and password are all required.');
  }

  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  // Prevent silently granting Admin access to an existing Auth account
  let existingAuthUser = null;
  try {
    existingAuthUser = await adminAuth.getUserByEmail(email);
  } catch (err) {
    if (err?.code !== 'auth/user-not-found') {
      throw err;
    }
  }

  if (existingAuthUser) {
    console.log(
      '[seedAdmin] A Firebase Authentication user with this email already exists. Aborting without granting Admin access.'
    );
    return { created: false, reason: 'auth_user_already_exists' };
  }

  const userRecord = await adminAuth.createUser({
    email,
    password,
    displayName,
    emailVerified: false,
    disabled: false,
  });

  try {
    await adminAuth.setCustomUserClaims(userRecord.uid, { role: 'admin' });

    await adminDb.collection('users').doc(userRecord.uid).set({
      uid: userRecord.uid,
      email,
      displayName,
      role: 'admin',
      isActive: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  } catch (postCreateErr) {
    console.error(
      `[seedAdmin] Setup failed after creating Auth user (uid: ${userRecord.uid}). Attempting rollback...`
    );
    try {
      await adminAuth.deleteUser(userRecord.uid);
      console.error(
        `[seedAdmin] Rollback succeeded: deleted partial Auth user (uid: ${userRecord.uid}).`
      );
    } catch (rollbackErr) {
      console.error(
        `[seedAdmin] Rollback failed for Auth user (uid: ${userRecord.uid}): ${rollbackErr.message}. ` +
          'Manual recovery required: delete this user in Firebase Authentication Console or complete their custom claims and users/{uid} document.'
      );
    }
    throw postCreateErr;
  }

  console.log(
    `[seedAdmin] Initial Admin created successfully (uid: ${userRecord.uid}, role: admin).`
  );
  return { created: true, uid: userRecord.uid };
}

const __filename = fileURLToPath(import.meta.url);
const isDirectRun =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  seedAdmin()
    .catch((err) => {
      console.error('[seedAdmin] Failed:', err.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      if (adminApp) {
        await deleteApp(adminApp);
      }
    });
}
