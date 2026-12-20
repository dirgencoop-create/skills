/** Sesiones con cookie httpOnly + token aleatorio guardado como hash. */
import type { Context, MiddlewareHandler } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { DB } from './db';
import { config } from './config';
import { randomToken, sha256 } from './crypto';
import { hasAccess } from './access';

export const COOKIE = 'mu_session';

export interface User { id: string; email: string; name: string; locale: string }
export type Env = { Variables: { user: User; hasAccess: boolean } };

export function createSession(db: DB, c: Context, userId: string) {
  const token = randomToken();
  const expires = Date.now() + config.sessionDays * 86400_000;
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)').run(sha256(token), userId, expires);
  setCookie(c, COOKIE, token, {
    httpOnly: true, secure: config.isProd, sameSite: 'Lax', path: '/', expires: new Date(expires),
  });
}

export function destroySession(db: DB, c: Context) {
  const token = getCookie(c, COOKIE);
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  deleteCookie(c, COOKIE, { path: '/' });
}

export function currentUser(db: DB, c: Context): User | null {
  const token = getCookie(c, COOKIE);
  if (!token) return null;
  const row = db.prepare(
    `SELECT u.id, u.email, u.name, u.locale, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
  ).get(sha256(token)) as (User & { expires_at: number }) | undefined;
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
    return null;
  }
  return { id: row.id, email: row.email, name: row.name, locale: row.locale };
}

/** Requiere sesión. */
export const requireUser = (db: DB): MiddlewareHandler<Env> => async (c, next) => {
  const user = currentUser(db, c);
  if (!user) return c.json({ error: 'Necesitás iniciar sesión.' }, 401);
  c.set('user', user);
  c.set('hasAccess', hasAccess(db, user.email));
  await next();
};

/** Requiere sesión y una compra activa. */
export const requireAccess = (db: DB): MiddlewareHandler<Env> => async (c, next) => {
  const user = currentUser(db, c);
  if (!user) return c.json({ error: 'Necesitás iniciar sesión.' }, 401);
  if (!hasAccess(db, user.email)) return c.json({ error: 'Tu cuenta todavía no tiene una compra asociada.', code: 'NO_ACCESS' }, 402);
  c.set('user', user);
  c.set('hasAccess', true);
  await next();
};

/** Limitador simple en memoria (suficiente para una sola instancia). */
export function rateLimit(max: number, windowMs: number): MiddlewareHandler {
  const hits = new Map<string, { n: number; reset: number }>();
  return async (c, next) => {
    const ip = c.req.header('x-forwarded-for')?.split(',')[0].trim() ?? c.req.header('x-real-ip') ?? 'local';
    const key = `${ip}:${c.req.path}`;
    const now = Date.now();
    const h = hits.get(key);
    if (!h || h.reset < now) hits.set(key, { n: 1, reset: now + windowMs });
    else if (++h.n > max) return c.json({ error: 'Demasiados intentos. Probá de nuevo en unos minutos.' }, 429);
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    await next();
  };
}
