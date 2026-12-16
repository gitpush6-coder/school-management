
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.resolve(backendRoot, '.env') });

function resolveCredentialPath(credPath) {
  if (!credPath) return '';
  return path.isAbsolute(credPath)
    ? credPath
    : path.resolve(backendRoot, credPath);
}

const rawCredPath =
  process.env.GOOGLE_APPLICATION_CREDENTIALS || './serviceAccountKey.json';

const resolvedCredPath = resolveCredentialPath(rawCredPath);

if (resolvedCredPath) {
  process.env.GOOGLE_APPLICATION_CREDENTIALS = resolvedCredPath;
}

function parseCorsOrigins(rawOrigin) {
  const source = rawOrigin || 'http://localhost:5173';
  const origins = source
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return origins.length > 0 ? origins : ['http://localhost:5173'];
}

const rawClientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
const rawPrivateKey = (process.env.FIREBASE_PRIVATE_KEY || '')
  .trim()
  .replace(/^"|"$/g, '')
  .replace(/\\n/g, '\n');

const env = {
  port: Number(process.env.PORT) || 5001,
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN),

  firebaseProjectId:
    process.env.FIREBASE_PROJECT_ID || 'aasha-sm-teacher-productivity',

  firebaseClientEmail: rawClientEmail,

  firebasePrivateKey: rawPrivateKey,

  googleApplicationCredentials: resolvedCredPath,

  hasServiceAccountFile: Boolean(
    resolvedCredPath && fs.existsSync(resolvedCredPath)
  ),

  hasFirebaseServiceAccountEnv: Boolean(rawClientEmail && rawPrivateKey),
};

if (!process.env.FIREBASE_PROJECT_ID) {
  console.warn(
    '[Config] FIREBASE_PROJECT_ID is not set; using default project ID.'
  );
}

export default env;
