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

const env = {
  port: Number(process.env.PORT) || 5001,
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  firebaseProjectId:
    process.env.FIREBASE_PROJECT_ID || 'aasha-sm-teacher-productivity',
  googleApplicationCredentials: resolvedCredPath,
  hasServiceAccountFile: Boolean(
    resolvedCredPath && fs.existsSync(resolvedCredPath)
  ),
};

if (!process.env.FIREBASE_PROJECT_ID) {
  console.warn(
    '[Config] FIREBASE_PROJECT_ID is not set in backend/.env; using default project ID "aasha-sm-teacher-productivity".'
  );
}

export default env;
