import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/httpError.js';
import * as service from './service.js';

const router = Router();
router.use(requireAuth);

// FR-59: authorised export of the caller's own data.
router.get('/export', asyncHandler(async (req, res) => {
  const data = await service.exportData(req.db, req.auth);
  res.setHeader('Content-Disposition', 'attachment; filename="chatwave-export.json"');
  res.json(data);
}));

// FR-58 / BR-10: account deletion requires explicit confirmation.
router.post('/delete', validate(z.object({ confirm: z.literal('DELETE') })), asyncHandler(async (req, res) => {
  await service.deleteAccount(req.auth);
  res.json({ status: 'deleted' });
}));

export default router;
