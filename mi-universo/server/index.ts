/** Arranque del servidor. En producción también sirve el frontend compilado (dist/). */
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import fs from 'node:fs';
import { config } from './config';
import { openDb } from './db';
import { createApp } from './app';

const db = openDb();
// Higiene: sesiones vencidas y registros de webhooks de más de 30 días.
const cleanup = () => {
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
  db.prepare(`DELETE FROM webhook_events WHERE received_at < datetime('now', '-30 days')`).run();
};
cleanup();
setInterval(cleanup, 6 * 3600_000).unref();

const app = createApp(db);

if (fs.existsSync('dist/index.html')) {
  app.use('/*', serveStatic({ root: './dist' }));
  app.get('*', (c) => c.html(fs.readFileSync('dist/index.html', 'utf8')));
}

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`MI UNIVERSO API escuchando en http://localhost:${info.port}`);
});
