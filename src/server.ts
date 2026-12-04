import { app } from './app';
import { pool } from './config/db';
import { env } from './config/env';

async function start(): Promise<void> {
  await pool.query('SELECT 1');
  const server = app.listen(env.PORT, () => {
    console.log(`EventHive is listening on port ${env.PORT}`);
  });
  server.on('error', () => {
    console.error('Unable to start the HTTP server');
    process.exitCode = 1;
    void pool.end();
  });

  const shutdown = () => {
    server.close(() => { void pool.end(); });
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

start().catch(() => {
  console.error('Unable to connect to PostgreSQL');
  process.exitCode = 1;
  void pool.end();
});
