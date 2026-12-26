import { Router } from 'express';
import { prisma } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateProfileSchema, emergencyContactSchema, uuidParamSchema } from '../validators/schemas.js';
import { sendSuccess } from '../utils/response.js';
import { sanitizeUser } from '../utils/geo.js';
import { notFound, forbidden } from '../utils/errors.js';

const router = Router();
router.use(authenticate);

router.patch('/profile', validate(updateProfileSchema), async (req, res, next) => {
  try {
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: req.body,
      include: { captainProfile: true, emergencyContacts: true },
    });
    return sendSuccess(res, { message: 'Profile updated', data: sanitizeUser(updated) });
  } catch (err) {
    next(err);
  }
});

router.get('/emergency-contacts', async (req, res, next) => {
  try {
    const contacts = await prisma.emergencyContact.findMany({
      where: { userId: req.user.id },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
    });
    return sendSuccess(res, { data: contacts });
  } catch (err) {
    next(err);
  }
});

router.post('/emergency-contacts', validate(emergencyContactSchema), async (req, res, next) => {
  try {
    if (req.body.isPrimary) {
      await prisma.emergencyContact.updateMany({
        where: { userId: req.user.id },
        data: { isPrimary: false },
      });
    }
    const contact = await prisma.emergencyContact.create({
      data: { ...req.body, userId: req.user.id },
    });
    return sendSuccess(res, { statusCode: 201, message: 'Emergency contact added', data: contact });
  } catch (err) {
    next(err);
  }
});

router.delete('/emergency-contacts/:id', validate(uuidParamSchema, 'params'), async (req, res, next) => {
  try {
    const existing = await prisma.emergencyContact.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound('Emergency contact not found');
    if (existing.userId !== req.user.id && req.user.role !== 'ADMIN') {
      throw forbidden('Not authorized to remove this contact');
    }
    await prisma.emergencyContact.delete({ where: { id: req.params.id } });
    return sendSuccess(res, { message: 'Emergency contact removed' });
  } catch (err) {
    next(err);
  }
});

export default router;
