import { Router } from 'express';
import { asyncHandler } from '../../utils/httpError.js';
import { probe } from './service.js';

const router = Router();

// Liveness: process is up.
router.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'chatwave-backend', uptime_s: Math.round(process.uptime()), time: new Date().toISOString() });
});

// Readiness: Supabase reachable.
router.get('/ready', asyncHandler(async (_req, res) => {
  const result = await probe();
  const ready = result.configured && result.database.ok && result.auth.ok;
  res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'degraded', database: result.database.ok, auth: result.auth.ok, configured: result.configured });
}));

export default router;
