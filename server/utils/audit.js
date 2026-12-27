import { AuditLog, Notification } from '../models/index.js';
import { emitToUser } from '../sockets/socket.js';

export async function logAudit({
  actor = null,
  req = null,
  action,
  targetType = '',
  targetId = '',
  summary,
  metadata = {},
}) {
  try {
    await AuditLog.create({
      actorId: actor?._id || actor?.id || null,
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'SYSTEM',
      action,
      targetType,
      targetId: targetId ? String(targetId) : '',
      summary,
      metadata,
      ipAddress: req?.ip || req?.socket?.remoteAddress || '',
    });
  } catch (err) {
    console.error('[AuditLog Error]', err.message);
  }
}

export async function createNotification({ userId, title, message, type = 'SYSTEM', metadata = {} }) {
  if (!userId) return null;
  try {
    const doc = await Notification.create({
      userId,
      title,
      message,
      type,
      metadata,
    });
    emitToUser(String(userId), 'notification:new', doc);
    return doc;
  } catch (err) {
    console.error('[Notification Error]', err.message);
    return null;
  }
}
