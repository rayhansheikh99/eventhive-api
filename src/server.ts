import { app } from './app';
import { pool } from './config/db';
import { env } from './config/env';

async function bootstrap(): Promise<void> {
  await pool.query('SELECT 1');

  const server = app.listen(env.PORT, () => {
    console.log(`EventHive API running on http://localhost:${env.PORT}`);
  });

  server.on('error', (err) => {
    console.error('Failed to start HTTP server:', err.message);
    process.exitCode = 1;
    void pool.end();
  });

  const shutdown = (): void => {
    server.close(() => {
      void pool.end();
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

bootstrap().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : 'Unknown error';
  console.error('Database connection failed:', message);
  process.exitCode = 1;
  void pool.end();
});
