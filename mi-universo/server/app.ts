/** Construcción de la app HTTP (separada de index.ts para poder testearla). */
import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import type { DB } from './db';
import { config } from './config';
import { authRoutes } from './routes/auth';
import { profileRoutes } from './routes/profile';
import { plannerRoutes } from './routes/planner';
import { journalRoutes } from './routes/journal';
import { paymentRoutes } from './routes/payments';
import { requireAccess, type Env } from './auth';
import { lunarPhasesBetween, moonNow } from '../shared/astro';
import { t } from '../shared/i18n';

export function createApp(db: DB) {
  const app = new Hono<Env>();

  app.use('*', secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:'], styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"], connectSrc: ["'self'"], fontSrc: ["'self'", 'data:'], frameAncestors: ["'none'"],
      baseUri: ["'self'"], formAction: ["'self'"],
    },
    strictTransportSecurity: config.isProd ? 'max-age=31536000; includeSubDomains' : false,
  }));

  // Protección CSRF: las mutaciones de la API (salvo webhooks) exigen un encabezado propio,
  // que un formulario de otro sitio no puede enviar sin permiso CORS.
  app.use('/api/*', async (c, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method) && !c.req.path.startsWith('/api/webhooks/')) {
      if (c.req.header('x-requested-with') !== 'mi-universo') return c.json({ error: 'Solicitud rechazada.' }, 403);
    }
    await next();
  });

  app.get('/api/health', (c) => c.json({ ok: true }));
  app.get('/api/config', (c) => c.json({ checkoutUrl: config.checkoutUrl, priceLabel: config.priceLabel }));

  app.route('/api/auth', authRoutes(db));
  app.route('/api/profile', profileRoutes(db));
  app.route('/api/planner', plannerRoutes(db));
  app.route('/api/journal', journalRoutes(db));
  app.route('/api', paymentRoutes(db));

  // Calendario lunar: datos astronómicos públicos, pero sólo dentro de la app.
  app.get('/api/lunar', requireAccess(db), (c) => {
    const from = new Date(c.req.query('from') ?? '');
    const to = new Date(c.req.query('to') ?? '');
    if (isNaN(+from) || isNaN(+to)) return c.json({ error: 'Rango inválido.' }, 400);
    try {
      const L = t(c.get('user').locale);
      const events = lunarPhasesBetween(from, to).map((e) => ({ ...e, reflection: L.quarterReflection[e.quarter] }));
      return c.json({ events });
    } catch (e) {
      return c.json({ error: (e as Error).message }, 400);
    }
  });
  app.get('/api/lunar/now', requireAccess(db), (c) => {
    const L = t(c.get('user').locale);
    const m = moonNow(new Date());
    return c.json({ moon: m, nextReflection: L.quarterReflection[m.next.quarter] });
  });

  app.notFound((c) => c.json({ error: 'No encontrado.' }, 404));
  app.onError((err, c) => {
    console.error('[error]', c.req.method, c.req.path, err);
    return c.json({ error: 'Ocurrió un error inesperado. Probá de nuevo.' }, 500);
  });

  return app;
}
