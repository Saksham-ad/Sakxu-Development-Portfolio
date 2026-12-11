import { COLLECTIONS } from '../config/constants.js';

export async function logAudit(db, { actorId = 'system', actorName = 'system', action, target = '', details = {}, ip = '', level = 'info' }) {
  try {
    await db.collection(COLLECTIONS.AUDIT_LOGS).insertOne({
      actorId: String(actorId),
      actorName: String(actorName),
      action,
      target,
      details,
      ip,
      level,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[AuditLog] Failed to write audit log:', err.message);
  }
}
