/** Sesiones con cookie httpOnly + token aleatorio guardado como hash. */
import type { Context, MiddlewareHandler } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { one, type DB } from './db';
import { config } from './config';
import { randomToken, sha256 } from './crypto';
import { hasAccess } from './access';

export const COOKIE = 'mu_session';

export interface User { id: string; email: string; name: string; locale: string }
export type Env = { Variables: { user: User; hasAccess: boolean } };

export async function createSession(db: DB, c: Context, userId: string) {
  const token = randomToken();
  const expires = Date.now() + config.sessionDays * 86400_000;
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1,$2,$3)', [sha256(token), userId, expires]);
  setCookie(c, COOKIE, token, {
    httpOnly: true, secure: config.isProd, sameSite: 'Lax', path: '/', expires: new Date(expires),
  });
}

export async function destroySession(db: DB, c: Context) {
  const token = getCookie(c, COOKIE);
  if (token) await db.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
  deleteCookie(c, COOKIE, { path: '/' });
}

export async function currentUser(db: DB, c: Context): Promise<User | null> {
  const token = getCookie(c, COOKIE);
  if (!token) return null;
  const row = await one<User & { expires_at: string | number }>(db,
    `SELECT u.id, u.email, u.name, u.locale, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1`,
    [sha256(token)]);
  if (!row) return null;
  if (Number(row.expires_at) < Date.now()) {
    await db.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
    return null;
  }
  return { id: row.id, email: row.email, name: row.name, locale: row.locale };
}

/** Requiere sesión. */
export const requireUser = (db: DB): MiddlewareHandler<Env> => async (c, next) => {
  const user = await currentUser(db, c);
  if (!user) return c.json({ error: 'Necesitás iniciar sesión.' }, 401);
  c.set('user', user);
  c.set('hasAccess', await hasAccess(db, user.email));
  await next();
};

/** Requiere sesión y una compra activa. */
export const requireAccess = (db: DB): MiddlewareHandler<Env> => async (c, next) => {
  const user = await currentUser(db, c);
  if (!user) return c.json({ error: 'Necesitás iniciar sesión.' }, 401);
  if (!(await hasAccess(db, user.email))) {
    return c.json({ error: 'Tu cuenta todavía no tiene una compra asociada.', code: 'NO_ACCESS' }, 402);
  }
  c.set('user', user);
  c.set('hasAccess', true);
  await next();
};

/** IP real de la visitante (Netlify la informa en x-nf-client-connection-ip). */
export function clientIp(c: Context): string {
  return c.req.header('x-nf-client-connection-ip')
    ?? c.req.header('x-forwarded-for')?.split(',')[0].trim()
    ?? c.req.header('x-real-ip')
    ?? 'local';
}

/**
 * Limitador de intentos guardado en la base: funciona aunque cada pedido
 * lo atienda una instancia distinta (como pasa en funciones serverless).
 */
export function rateLimit(db: DB, max: number, windowMs: number): MiddlewareHandler {
  return async (c, next) => {
    const key = `${clientIp(c)}:${c.req.path}`;
    const now = Date.now();
    const row = await one<{ count: number }>(db,
      `INSERT INTO rate_limits (key, count, reset_at) VALUES ($1, 1, $2)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN rate_limits.reset_at < $3 THEN 1 ELSE rate_limits.count + 1 END,
         reset_at = CASE WHEN rate_limits.reset_at < $3 THEN $2 ELSE rate_limits.reset_at END
       RETURNING count`,
      [key, now + windowMs, now]);
    if ((row?.count ?? 0) > max) return c.json({ error: 'Demasiados intentos. Probá de nuevo en unos minutos.' }, 429);
    await next();
  };
}
