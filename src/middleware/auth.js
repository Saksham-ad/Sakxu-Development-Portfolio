import { ObjectId } from 'mongodb';
import { getDb } from '../db/connection.js';
import { COLLECTIONS } from '../config/constants.js';
import { sha256 } from '../services/crypto.js';

export const SESSION_COOKIE = 'sakxu_session';

export async function attachUser(req, res, next) {
  req.user = null;
  req.permissions = new Set();
  req.sessionDoc = null;

  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return next();

  try {
    const db = await getDb();
    const tokenHash = sha256(token);
    const session = await db.collection(COLLECTIONS.SESSIONS).findOne({
      tokenHash,
      expiresAt: { $gt: new Date() },
    });
    if (!session) return next();

    const user = await db.collection(COLLECTIONS.USERS).findOne(
      { _id: new ObjectId(session.userId) },
      { projection: { passwordHash: 0, twoFactorSecret: 0, recoveryCodes: 0 } }
    );
    if (!user || user.status === 'disabled') return next();

    const roleDoc = await db.collection(COLLECTIONS.ROLES).findOne({ slug: user.role });
    const perms = new Set(roleDoc?.permissions || []);

    req.user = user;
    req.permissions = perms;
    req.sessionDoc = session;

    // Update lastSeen asynchronously
    db.collection(COLLECTIONS.SESSIONS)
      .updateOne({ _id: session._id }, { $set: { lastActiveAt: new Date().toISOString() } })
      .catch(() => {});
  } catch {
    // Ignore DB errors during attachUser
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    if (req.path.startsWith('/api/')) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    return res.redirect('/admin/login');
  }
  next();
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (req.permissions.has('*') || req.permissions.has(permission)) {
      return next();
    }
    return res.status(403).json({ error: `Missing required permission: ${permission}` });
  };
}
