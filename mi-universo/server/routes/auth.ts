import { Hono } from 'hono';
import type { DB } from '../db';
import { createSession, destroySession, currentUser, rateLimit, requireUser, type Env } from '../auth';
import { hashPassword, verifyPassword, newId } from '../crypto';
import { hasAccess } from '../access';
import { registerSchema, loginSchema, zodMessage } from '../validation';

// Hash de referencia para igualar tiempos cuando el email no existe.
const DUMMY_HASH = hashPassword('mi-universo-dummy-password');

export function authRoutes(db: DB) {
  const r = new Hono<Env>();
  const limiter = rateLimit(10, 10 * 60_000);

  r.post('/register', limiter, async (c) => {
    const parsed = registerSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: zodMessage(parsed.error) }, 400);
    const { name, email, password } = parsed.data;
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      return c.json({ error: 'Ya existe una cuenta con ese email. Probá ingresar.' }, 409);
    }
    const id = newId();
    db.prepare('INSERT INTO users (id, email, password_hash, name) VALUES (?,?,?,?)').run(id, email, hashPassword(password), name);
    createSession(db, c, id);
    return c.json({ user: { id, email, name }, hasAccess: hasAccess(db, email) }, 201);
  });

  r.post('/login', limiter, async (c) => {
    const parsed = loginSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: zodMessage(parsed.error) }, 400);
    const row = db.prepare('SELECT id, name, password_hash FROM users WHERE email = ?').get(parsed.data.email) as
      { id: string; name: string; password_hash: string } | undefined;
    const ok = verifyPassword(parsed.data.password, row?.password_hash ?? DUMMY_HASH) && !!row;
    if (!ok || !row) return c.json({ error: 'Email o contraseña incorrectos.' }, 401);
    createSession(db, c, row.id);
    return c.json({ user: { id: row.id, email: parsed.data.email, name: row.name }, hasAccess: hasAccess(db, parsed.data.email) });
  });

  r.post('/logout', (c) => {
    destroySession(db, c);
    return c.json({ ok: true });
  });

  r.get('/me', (c) => {
    const user = currentUser(db, c);
    if (!user) return c.json({ user: null });
    const hasProfile = !!db.prepare('SELECT 1 FROM profiles WHERE user_id = ?').get(user.id);
    return c.json({ user, hasAccess: hasAccess(db, user.email), hasProfile });
  });

  /** Borrado de cuenta y de todos los datos personales (derecho de supresión). */
  r.delete('/account', requireUser(db), async (c) => {
    const body = await c.req.json().catch(() => ({})) as { password?: string };
    const user = c.get('user');
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as { password_hash: string };
    if (!body.password || !verifyPassword(body.password, row.password_hash)) {
      return c.json({ error: 'Contraseña incorrecta.' }, 401);
    }
    destroySession(db, c);
    db.prepare('DELETE FROM users WHERE id = ?').run(user.id); // en cascada: sesiones, perfil, agenda, diario
    return c.json({ ok: true });
  });

  return r;
}
