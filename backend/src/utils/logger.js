import { env } from '../config/env.js';

const levels = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold = levels[env.LOG_LEVEL] ?? 20;
const SENSITIVE = /authorization|token|password|secret|key|body/i;

function scrub(value) {
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SENSITIVE.test(k) ? '[redacted]' : v]));
}

function write(level, msg, fields) {
  if (levels[level] < threshold || env.NODE_ENV === 'test') return;
  const line = JSON.stringify({ time: new Date().toISOString(), level, msg, ...scrub(fields) });
  (level === 'error' ? console.error : console.log)(line);
}

/** Structured JSON logger. Never logs tokens, secrets or message bodies (SEC-10). */
export const logger = {
  debug: (msg, f) => write('debug', msg, f),
  info: (msg, f) => write('info', msg, f),
  warn: (msg, f) => write('warn', msg, f),
  error: (msg, f) => write('error', msg, f),
};
