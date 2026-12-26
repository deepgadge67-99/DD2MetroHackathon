import { prisma } from '../config/db.js';

export async function recordAuditLog(
  { actorUserId = null, actorRole = null, action, entityType, entityId = null, ipAddress = null, userAgent = null, metadata = undefined },
  tx = prisma
) {
  try {
    return await tx.auditLog.create({
      data: {
        actorUserId,
        actorRole,
        action,
        entityType,
        entityId,
        ipAddress,
        userAgent: userAgent ? String(userAgent).slice(0, 255) : null,
        metadata,
      },
    });
  } catch (err) {
    // Audit logging should not crash read paths, though inside transactions callers can pass tx
    console.error('Audit log error:', err.message);
    return null;
  }
}

export function extractRequestMeta(req) {
  return {
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    userAgent: req.get('user-agent') || null,
  };
}
