import { Hono } from 'hono';
import { one, type DB } from '../db';
import { createSession, destroySession, currentUser, rateLimit, requireUser, type Env } from '../auth';
import { hashPassword, verifyPassword, newId } from '../crypto';
import { hasAccess } from '../access';
import { registerSchema, loginSchema, zodMessage } from '../validation';

// Hash de referencia para igualar tiempos cuando el email no existe.
const DUMMY_HASH = hashPassword('mi-universo-dummy-password');

const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === '23505';

export function authRoutes(db: DB) {
  const r = new Hono<Env>();
  const limiter = rateLimit(db, 10, 10 * 60_000);
  const duplicate = { error: 'Ya existe una cuenta con ese email. Probá ingresar.' };

  r.post('/register', limiter, async (c) => {
    const parsed = registerSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: zodMessage(parsed.error) }, 400);
    const { name, email, password } = parsed.data;
    if (await one(db, 'SELECT 1 FROM users WHERE email = $1', [email])) return c.json(duplicate, 409);
    const id = newId();
    try {
      await db.query('INSERT INTO users (id, email, password_hash, name) VALUES ($1,$2,$3,$4)', [id, email, hashPassword(password), name]);
    } catch (e) {
      if (isUniqueViolation(e)) return c.json(duplicate, 409);
      throw e;
    }
    await createSession(db, c, id);
    return c.json({ user: { id, email, name }, hasAccess: await hasAccess(db, email) }, 201);
  });

  r.post('/login', limiter, async (c) => {
    const parsed = loginSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: zodMessage(parsed.error) }, 400);
    const row = await one<{ id: string; name: string; password_hash: string }>(db,
      'SELECT id, name, password_hash FROM users WHERE email = $1', [parsed.data.email]);
    const ok = verifyPassword(parsed.data.password, row?.password_hash ?? DUMMY_HASH) && !!row;
    if (!ok || !row) return c.json({ error: 'Email o contraseña incorrectos.' }, 401);
    await createSession(db, c, row.id);
    return c.json({ user: { id: row.id, email: parsed.data.email, name: row.name }, hasAccess: await hasAccess(db, parsed.data.email) });
  });

  r.post('/logout', async (c) => {
    await destroySession(db, c);
    return c.json({ ok: true });
  });

  r.get('/me', async (c) => {
    const user = await currentUser(db, c);
    if (!user) return c.json({ user: null });
    const hasProfile = !!(await one(db, 'SELECT 1 FROM profiles WHERE user_id = $1', [user.id]));
    return c.json({ user, hasAccess: await hasAccess(db, user.email), hasProfile });
  });

  /** Borrado de cuenta y de todos los datos personales (derecho de supresión). */
  r.delete('/account', requireUser(db), async (c) => {
    const body = await c.req.json().catch(() => ({})) as { password?: string };
    const user = c.get('user');
    const row = await one<{ password_hash: string }>(db, 'SELECT password_hash FROM users WHERE id = $1', [user.id]);
    if (!row || !body.password || !verifyPassword(body.password, row.password_hash)) {
      return c.json({ error: 'Contraseña incorrecta.' }, 401);
    }
    await destroySession(db, c);
    await db.query('DELETE FROM users WHERE id = $1', [user.id]); // en cascada: sesiones, perfil, agenda, diario
    return c.json({ ok: true });
  });

  return r;
}
