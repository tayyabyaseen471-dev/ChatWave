import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/httpError.js';
import * as service from './service.js';

const router = Router();
router.use(requireAuth);

const idParam = z.object({ id: z.string().uuid() });
const invParams = z.object({ id: z.string().uuid(), invitationId: z.string().uuid() });
const inviteBody = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  role: z.enum(['admin', 'member']).default('member'),
});
const closeBody = z.object({ confirmName: z.string().trim().min(1).max(80) });

// FR-08/09: create an invitation (permissions + plan limit enforced inside PostgreSQL).
router.post('/:id/invitations', validate(idParam, 'params'), validate(inviteBody), asyncHandler(async (req, res) => {
  const result = await service.createInvitation(req.db, req.auth, req.params.id, req.body);
  res.status(201).json(result);
}));

router.delete('/:id/invitations/:invitationId', validate(invParams, 'params'), asyncHandler(async (req, res) => {
  await service.revokeInvitation(req.db, req.params.invitationId);
  res.status(204).end();
}));

// BR-10: destructive owner-level action requires explicit confirmation.
router.post('/:id/close', validate(idParam, 'params'), validate(closeBody), asyncHandler(async (req, res) => {
  await service.closeWorkspace(req.db, req.auth, req.params.id, req.body.confirmName);
  res.json({ status: 'closed' });
}));

export default router;
