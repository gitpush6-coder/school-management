import { adminAuth, adminDb } from '../config/firebaseAdmin.js';

const ALLOWED_ROLES = new Set(['admin', 'teacher']);

export default async function authenticate(req, res, next) {
  try {
    if (!adminAuth || !adminDb) {
      return res.status(503).json({
        status: 'error',
        message: 'Authentication service is not configured',
      });
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        status: 'error',
        message: 'Authentication required',
      });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      return res.status(401).json({
        status: 'error',
        message: 'Authentication required',
      });
    }

    let decodedToken;
    try {
      decodedToken = await adminAuth.verifyIdToken(token, true);
    } catch {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid or expired authentication token',
      });
    }

    const userDoc = await adminDb.collection('users').doc(decodedToken.uid).get();
    if (!userDoc.exists) {
      return res.status(403).json({
        status: 'error',
        message: 'User profile not found',
      });
    }

    const userData = userDoc.data();
    if (userData?.isActive !== true) {
      return res.status(403).json({
        status: 'error',
        message: 'Account is inactive',
      });
    }

    const claimRole = decodedToken.role;
    const firestoreRole = userData.role;

    if (
      !ALLOWED_ROLES.has(firestoreRole) ||
      !ALLOWED_ROLES.has(claimRole) ||
      firestoreRole !== claimRole
    ) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied: invalid or mismatched role',
      });
    }

    req.user = {
      uid: decodedToken.uid,
      email: userData.email || decodedToken.email || '',
      displayName: userData.displayName || decodedToken.name || '',
      role: firestoreRole,
      isActive: true,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}
