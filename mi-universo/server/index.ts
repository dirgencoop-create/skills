/**
 * Servidor Node para desarrollo local (y opcionalmente para un VPS).
 * En Netlify no se usa: allí la API corre en netlify/functions/api.mts.
 */
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import fs from 'node:fs';
import { config } from './config';
import { openDb, cleanup } from './db';
import { createApp } from './app';

const db = await openDb();
await cleanup(db);
setInterval(() => { cleanup(db).catch((e) => console.error('[cleanup]', e)); }, 6 * 3600_000).unref();

const app = createApp(db);

if (fs.existsSync('dist/index.html')) {
  app.use('/*', serveStatic({ root: './dist' }));
  app.get('*', (c) => c.html(fs.readFileSync('dist/index.html', 'utf8')));
}

serve({ fetch: app.fetch, port: config.port }, (info) => {
  const where = config.databaseUrl ? 'Postgres (DATABASE_URL)' : 'PGlite local en ' + config.dataDir;
  console.log(`MI UNIVERSO API escuchando en http://localhost:${info.port} · base: ${where}`);
});
