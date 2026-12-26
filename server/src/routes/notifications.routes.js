import { Router } from 'express';
import { prisma } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uuidParamSchema } from '../validators/schemas.js';
import { sendSuccess } from '../utils/response.js';
import { notFound, forbidden } from '../utils/errors.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return sendSuccess(res, { data: notifications, meta: { unreadCount } });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', validate(uuidParamSchema, 'params'), async (req, res, next) => {
  try {
    const existing = await prisma.notification.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound('Notification not found');
    if (existing.userId !== req.user.id) throw forbidden();

    const updated = await prisma.notification.update({
      where: { id: existing.id },
      data: { isRead: true, readAt: new Date() },
    });
    return sendSuccess(res, { data: updated });
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return sendSuccess(res, { message: 'All notifications marked as read' });
  } catch (err) {
    next(err);
  }
});

export default router;
