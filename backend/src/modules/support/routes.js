import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler, fromDb } from '../../utils/httpError.js';

// FR-57: users report abuse / request support. Insert runs as the user, so RLS verifies ownership and membership.
const router = Router();
router.use(requireAuth);

const body = z.object({
  workspaceId: z.string().uuid().nullish(),
  category: z.enum(['support', 'abuse', 'plan_change', 'data_request']).default('support'),
  subject: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(4000),
});

router.post('/', validate(body), asyncHandler(async (req, res) => {
  const { data, error } = await req.db.from('support_requests')
    .insert({ user_id: req.auth.user.id, workspace_id: req.body.workspaceId ?? null, category: req.body.category, subject: req.body.subject, body: req.body.body })
    .select('id,status,created_at').single();
  if (error) throw fromDb(error);
  res.status(201).json(data);
}));

router.get('/mine', asyncHandler(async (req, res) => {
  const { data, error } = await req.db.from('support_requests').select('id,category,subject,status,created_at').order('created_at', { ascending: false }).limit(50);
  if (error) throw fromDb(error);
  res.json(data);
}));

export default router;
