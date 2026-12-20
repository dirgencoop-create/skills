/** Agenda: tareas, eventos/recordatorios y notas por día. */
import { Hono } from 'hono';
import type { DB } from '../db';
import { requireAccess, type Env } from '../auth';
import { encrypt, decrypt, encryptJson, decryptJson, newId } from '../crypto';
import { itemSchema, itemPatchSchema, dateStr, zodMessage } from '../validation';

interface ItemRow {
  id: string; kind: 'task' | 'event'; date: string | null; time: string | null;
  done: number; priority: number; reminder: number; data_enc: string; created_at: string; updated_at: string;
}

function toItem(r: ItemRow) {
  const data = decryptJson<{ title: string; notes: string }>(r.data_enc);
  return {
    id: r.id, kind: r.kind, date: r.date, time: r.time, done: !!r.done, priority: !!r.priority, reminder: !!r.reminder,
    title: data.title, notes: data.notes, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

export function plannerRoutes(db: DB) {
  const r = new Hono<Env>();
  r.use('*', requireAccess(db));

  /** ?from=&to= (inclusive). Incluye también tareas sin fecha si undated=1. */
  r.get('/items', (c) => {
    const user = c.get('user');
    const from = dateStr.safeParse(c.req.query('from'));
    const to = dateStr.safeParse(c.req.query('to'));
    if (!from.success || !to.success) return c.json({ error: 'Rango de fechas inválido.' }, 400);
    const rows = db.prepare(
      `SELECT * FROM items WHERE user_id = ? AND ((date BETWEEN ? AND ?) ${c.req.query('undated') === '1' ? 'OR date IS NULL' : ''})
       ORDER BY date IS NULL, date, time IS NULL, time, created_at`,
    ).all(user.id, from.data, to.data) as ItemRow[];
    return c.json({ items: rows.map(toItem) });
  });

  /** Próximos eventos y recordatorios (desde hoy). */
  r.get('/upcoming', (c) => {
    const user = c.get('user');
    const from = dateStr.safeParse(c.req.query('from'));
    if (!from.success) return c.json({ error: 'Fecha inválida.' }, 400);
    const rows = db.prepare(
      `SELECT * FROM items WHERE user_id = ? AND date >= ? AND done = 0 AND (kind = 'event' OR reminder = 1)
       ORDER BY date, time IS NULL, time LIMIT 5`,
    ).all(user.id, from.data) as ItemRow[];
    return c.json({ items: rows.map(toItem) });
  });

  r.post('/items', async (c) => {
    const user = c.get('user');
    const parsed = itemSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: zodMessage(parsed.error) }, 400);
    const d = parsed.data;
    if (d.priority && d.date) {
      const n = (db.prepare(`SELECT COUNT(*) n FROM items WHERE user_id=? AND date=? AND priority=1`).get(user.id, d.date) as { n: number }).n;
      if (n >= 3) return c.json({ error: 'Ya tenés tres prioridades para ese día. Elegí cuál cambiar.' }, 409);
    }
    const id = newId();
    db.prepare(
      `INSERT INTO items (id, user_id, kind, date, time, done, priority, reminder, data_enc) VALUES (?,?,?,?,?,?,?,?,?)`,
    ).run(id, user.id, d.kind, d.date, d.time, +d.done, +d.priority, +d.reminder, encryptJson({ title: d.title, notes: d.notes }));
    return c.json({ item: toItem(db.prepare('SELECT * FROM items WHERE id = ?').get(id) as ItemRow) }, 201);
  });

  r.patch('/items/:id', async (c) => {
    const user = c.get('user');
    const row = db.prepare('SELECT * FROM items WHERE id = ? AND user_id = ?').get(c.req.param('id'), user.id) as ItemRow | undefined;
    if (!row) return c.json({ error: 'No encontrado.' }, 404);
    const parsed = itemPatchSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: zodMessage(parsed.error) }, 400);
    const cur = toItem(row);
    const next = { ...cur, ...parsed.data };
    if (next.priority && next.date && (!cur.priority || cur.date !== next.date)) {
      const n = (db.prepare(`SELECT COUNT(*) n FROM items WHERE user_id=? AND date=? AND priority=1 AND id<>?`).get(user.id, next.date, row.id) as { n: number }).n;
      if (n >= 3) return c.json({ error: 'Ya tenés tres prioridades para ese día.' }, 409);
    }
    db.prepare(
      `UPDATE items SET kind=?, date=?, time=?, done=?, priority=?, reminder=?, data_enc=?, updated_at=datetime('now') WHERE id=? AND user_id=?`,
    ).run(next.kind, next.date, next.time, +next.done, +next.priority, +next.reminder, encryptJson({ title: next.title, notes: next.notes }), row.id, user.id);
    return c.json({ item: toItem(db.prepare('SELECT * FROM items WHERE id = ?').get(row.id) as ItemRow) });
  });

  r.delete('/items/:id', (c) => {
    const n = db.prepare('DELETE FROM items WHERE id = ? AND user_id = ?').run(c.req.param('id'), c.get('user').id).changes;
    return n ? c.json({ ok: true }) : c.json({ error: 'No encontrado.' }, 404);
  });

  r.get('/notes/:date', (c) => {
    const d = dateStr.safeParse(c.req.param('date'));
    if (!d.success) return c.json({ error: 'Fecha inválida.' }, 400);
    const row = db.prepare('SELECT text_enc FROM day_notes WHERE user_id = ? AND date = ?').get(c.get('user').id, d.data) as { text_enc: string } | undefined;
    return c.json({ date: d.data, text: row ? decrypt(row.text_enc) : '' });
  });

  r.put('/notes/:date', async (c) => {
    const d = dateStr.safeParse(c.req.param('date'));
    const body = await c.req.json().catch(() => null) as { text?: unknown } | null;
    if (!d.success || typeof body?.text !== 'string' || body.text.length > 20000) return c.json({ error: 'Datos inválidos.' }, 400);
    const uid = c.get('user').id;
    if (!body.text.trim()) db.prepare('DELETE FROM day_notes WHERE user_id=? AND date=?').run(uid, d.data);
    else db.prepare(
      `INSERT INTO day_notes (user_id, date, text_enc) VALUES (?,?,?) ON CONFLICT(user_id, date) DO UPDATE SET text_enc=excluded.text_enc, updated_at=datetime('now')`,
    ).run(uid, d.data, encrypt(body.text));
    return c.json({ ok: true });
  });

  return r;
}
