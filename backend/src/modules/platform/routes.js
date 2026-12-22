import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requirePlatformAdmin } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/httpError.js';
import * as service from './service.js';

const router = Router();
// Platform roles are separate from workspace roles and verified against platform_admins on every request (SEC-07).
router.use(requireAuth, requirePlatformAdmin);

const id = z.object({ id: z.string().uuid() });

router.get('/overview', asyncHandler(async (_req, res) => res.json(await service.overview())));
router.get('/customers', asyncHandler(async (_req, res) => res.json(await service.listCustomers())));

router.patch('/customers/:id', validate(id, 'params'),
  validate(z.object({ status: z.enum(['active', 'suspended']).optional(), planId: z.string().regex(/^[a-z0-9_]{2,30}$/).optional() })
    .refine((v) => v.status || v.planId, { message: 'status or planId required' })),
  asyncHandler(async (req, res) => {
    await service.updateCustomer(req.auth.user.id, req.params.id, req.body);
    res.json({ ok: true });
  }));

router.get('/audit', validate(z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  workspaceId: z.string().uuid().optional(),
  eventType: z.string().max(60).optional(),
}), 'query'), asyncHandler(async (req, res) => res.json(await service.listAudit(req.query))));

router.get('/support', validate(z.object({ status: z.enum(['open', 'in_progress', 'resolved']).optional() }), 'query'),
  asyncHandler(async (req, res) => res.json(await service.listSupport(req.query))));

router.patch('/support/:id', validate(id, 'params'), validate(z.object({ status: z.enum(['open', 'in_progress', 'resolved']) })),
  asyncHandler(async (req, res) => {
    await service.updateSupport(req.auth.user.id, req.params.id, req.body.status);
    res.json({ ok: true });
  }));

export default router;
