import { env } from './config/env.js';
import { createApp } from './app.js';
import { startSampler } from './modules/health/service.js';
import { logger } from './utils/logger.js';

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info('server_started', { port: env.PORT, env: env.NODE_ENV });
  console.log(`ChatWave backend listening on http://localhost:${env.PORT}  (health: /api/health)`);
});
startSampler();

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
