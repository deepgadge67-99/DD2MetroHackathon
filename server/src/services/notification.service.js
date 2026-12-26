import { prisma } from '../config/db.js';
import { emitToUser, emitToAdmins } from '../config/socket.js';
import { env } from '../config/env.js';

/**
 * Optional Firebase Cloud Messaging hook.
 * Safely no-ops when FCM_ENABLED=false so MVP runs seamlessly without cloud credentials.
 */
async function sendOptionalPushNotification({ userId, title, message }) {
  if (!env.FCM_ENABLED || !env.FCM_PROJECT_ID) {
    return { sent: false, reason: 'FCM disabled' };
  }
  // Placeholder for production firebase-admin messaging.send()
  console.log(`[FCM] Would dispatch push to user=${userId}: ${title} - ${message}`);
  return { sent: true };
}

export async function notifyUser({ userId, type = 'SYSTEM', title, message, actionUrl = null, metadata = undefined }, tx = prisma) {
  const notification = await tx.notification.create({
    data: {
      userId,
      type,
      title,
      message,
      actionUrl,
      metadata,
    },
  });

  emitToUser(userId, 'notification:new', notification);
  sendOptionalPushNotification({ userId, title, message }).catch(() => {});
  return notification;
}

export async function notifyAdmins({ type = 'SAFETY', title, message, actionUrl = null, metadata = undefined }) {
  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN', isActive: true },
    select: { id: true },
  });

  const created = await Promise.all(
    admins.map((admin) =>
      prisma.notification.create({
        data: {
          userId: admin.id,
          type,
          title,
          message,
          actionUrl,
          metadata,
        },
      })
    )
  );

  emitToAdmins('notification:admin', { type, title, message, actionUrl, metadata, createdAt: new Date().toISOString() });
  return created;
}
