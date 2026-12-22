import { adminClient } from '../../config/supabase.js';
import { env, isConfigured } from '../../config/env.js';

const MAX_SAMPLES = 12;
const samples = [];
let timer = null;

async function timed(fn) {
  const t0 = performance.now();
  try {
    const ok = await fn();
    return { ok: Boolean(ok), ms: Math.round(performance.now() - t0) };
  } catch {
    return { ok: false, ms: Math.round(performance.now() - t0) };
  }
}

export async function probe() {
  if (!isConfigured) return { time: new Date().toISOString(), database: { ok: false, ms: 0 }, auth: { ok: false, ms: 0 }, configured: false };
  const [database, auth] = await Promise.all([
    timed(async () => {
      const { error } = await adminClient.from('plans').select('id', { head: true, count: 'exact' }).limit(1);
      return !error;
    }),
    timed(async () => {
      const res = await fetch(`${env.SUPABASE_URL}/auth/v1/health`, { headers: { apikey: env.SUPABASE_ANON_KEY }, signal: AbortSignal.timeout(5000) });
      return res.ok;
    }),
  ]);
  return { time: new Date().toISOString(), database, auth, configured: true };
}

export async function recordSample() {
  const s = await probe();
  samples.push(s);
  while (samples.length > MAX_SAMPLES) samples.shift();
  return s;
}

export const getSamples = () => [...samples];

/** Background sampler for the platform "Service health" view (FR-55). Realtime is not probed server-side. */
export function startSampler(intervalMs = 30_000) {
  if (timer) return;
  recordSample().catch(() => {});
  timer = setInterval(() => recordSample().catch(() => {}), intervalMs);
  timer.unref();
}

export function stopSampler() {
  clearInterval(timer);
  timer = null;
}
