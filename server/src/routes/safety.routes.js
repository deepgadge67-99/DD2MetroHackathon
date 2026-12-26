import { Router } from 'express';
import { prisma } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { safetyReportSchema, updateSafetyReportSchema, uuidParamSchema } from '../validators/schemas.js';
import { generateCode } from '../utils/crypto.js';
import { sendSuccess } from '../utils/response.js';
import { recordAuditLog } from '../utils/audit.js';
import { notifyAdmins } from '../services/notification.service.js';
import { emitToAdmins } from '../config/socket.js';
import { notFound, forbidden } from '../utils/errors.js';

const router = Router();
router.use(authenticate);

router.post('/reports', validate(safetyReportSchema), async (req, res, next) => {
  try {
    const isCritical = req.body.severity === 'CRITICAL' || req.body.category === 'SOS_EMERGENCY';

    const report = await prisma.safetyReport.create({
      data: {
        reportCode: generateCode(isCritical ? 'SOS' : 'SAF', 6),
        bookingId: req.body.bookingId || null,
        tripId: req.body.tripId || null,
        reportedByUserId: req.user.id,
        category: req.body.category,
        severity: isCritical ? 'CRITICAL' : req.body.severity,
        status: isCritical ? 'ESCALATED' : 'OPEN',
        description: req.body.description,
        immediateActionTaken: req.body.immediateActionTaken || null,
        locationDescription: req.body.locationDescription || null,
        escalatedAt: isCritical ? new Date() : null,
      },
    });

    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: isCritical ? 'SOS_EMERGENCY_TRIGGERED' : 'SAFETY_REPORT_CREATED',
      entityType: 'SafetyReport',
      entityId: report.id,
      metadata: { category: report.category, severity: report.severity },
    });

    await notifyAdmins({
      type: 'SAFETY',
      title: isCritical ? `EMERGENCY SOS: ${report.reportCode}` : `Safety Report: ${report.reportCode}`,
      message: `${report.category} (${report.severity}): ${report.description.slice(0, 120)}`,
      actionUrl: '/admin/safety',
      metadata: { reportId: report.id, severity: report.severity },
    });

    emitToAdmins('safety:alert', {
      reportId: report.id,
      reportCode: report.reportCode,
      category: report.category,
      severity: report.severity,
      description: report.description,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: isCritical
        ? 'SOS alert escalated immediately to the operations supervisor!'
        : 'Safety report submitted and logged for review.',
      data: report,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/reports/my', async (req, res, next) => {
  try {
    const reports = await prisma.safetyReport.findMany({
      where: { reportedByUserId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    return sendSuccess(res, { data: reports });
  } catch (err) {
    next(err);
  }
});

router.get('/reports', authorize('ADMIN'), async (req, res, next) => {
  try {
    const status = req.query.status ? String(req.query.status) : undefined;
    const reports = await prisma.safetyReport.findMany({
      where: status ? { status } : {},
      include: {
        reportedBy: { select: { id: true, fullName: true, role: true, phone: true } },
        assignedSupervisor: { select: { id: true, fullName: true } },
        booking: { select: { id: true, bookingCode: true, destinationName: true } },
        trip: { select: { id: true, tripCode: true, status: true } },
      },
      orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
    });
    return sendSuccess(res, { data: reports });
  } catch (err) {
    next(err);
  }
});

router.patch('/reports/:id', authorize('ADMIN'), validate(uuidParamSchema, 'params'), validate(updateSafetyReportSchema), async (req, res, next) => {
  try {
    const existing = await prisma.safetyReport.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound('Safety report not found');

    const updated = await prisma.safetyReport.update({
      where: { id: req.params.id },
      data: {
        status: req.body.status,
        resolutionNotes: req.body.resolutionNotes,
        assignedSupervisorId: req.body.assignedSupervisorId ?? req.user.id,
        ...(req.body.status === 'RESOLVED' || req.body.status === 'CLOSED' ? { resolvedAt: new Date() } : {}),
        ...(req.body.status === 'ESCALATED' ? { escalatedAt: new Date() } : {}),
      },
    });

    await recordAuditLog({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'SAFETY_REPORT_UPDATED',
      entityType: 'SafetyReport',
      entityId: updated.id,
      metadata: { status: updated.status },
    });

    return sendSuccess(res, { message: 'Safety report updated', data: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', authorize('ADMIN'), async (req, res, next) => {
  try {
    if (req.user.role !== 'ADMIN') throw forbidden();
    const logs = await prisma.auditLog.findMany({
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: { actor: { select: { fullName: true, email: true, role: true } } },
    });
    return sendSuccess(res, { data: logs });
  } catch (err) {
    next(err);
  }
});

export default router;
