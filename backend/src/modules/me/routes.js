import { Router } from 'express';
import { adminClient } from '../../config/supabase.js';
import { requireAuth } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/httpError.js';

const router = Router();

// Current identity as verified by the server, including the (separately stored) platform-operator flag.
router.get('/', requireAuth, asyncHandler(async (req, res) => {
  const { data } = await adminClient.from('platform_admins').select('user_id').eq('user_id', req.auth.user.id).maybeSingle();
  res.json({ id: req.auth.user.id, email: req.auth.profile.email, displayName: req.auth.profile.display_name, isPlatformAdmin: Boolean(data) });
}));

export default router;
