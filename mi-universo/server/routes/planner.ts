/** Agenda: tareas, eventos/recordatorios y notas por día. */
import { Hono } from 'hono';
import { one, many, iso, type DB } from '../db';
import { requireAccess, type Env } from '../auth';
import { encrypt, decrypt, encryptJson, decryptJson, newId } from '../crypto';
import { itemSchema, itemPatchSchema, dateStr, zodMessage } from '../validation';

interface ItemRow {
  id: string; kind: 'task' | 'event'; date: string | null; time: string | null;
  done: boolean; priority: boolean; reminder: boolean; data_enc: string; created_at: unknown; updated_at: unknown;
}

function toItem(r: ItemRow) {
  const data = decryptJson<{ title: string; notes: string }>(r.data_enc);
  return {
    id: r.id, kind: r.kind, date: r.date, time: r.time, done: !!r.done, priority: !!r.priority, reminder: !!r.reminder,
    title: data.title, notes: data.notes, createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
  };
}

export function plannerRoutes(db: DB) {
  const r = new Hono<Env>();
  r.use('*', requireAccess(db));

  const priorityCount = async (uid: string, date: string, exceptId = '') =>
    (await one<{ n: number }>(db, `SELECT count(*)::int AS n FROM items WHERE user_id=$1 AND date=$2 AND priority AND id<>$3`, [uid, date, exceptId]))!.n;

  /** ?from=&to= (inclusive). Incluye también tareas sin fecha si undated=1. */
  r.get('/items', async (c) => {
    const user = c.get('user');
    const from = dateStr.safeParse(c.req.query('from'));
    const to = dateStr.safeParse(c.req.query('to'));
    if (!from.success || !to.success) return c.json({ error: 'Rango de fechas inválido.' }, 400);
    const rows = await many<ItemRow>(db,
      `SELECT * FROM items WHERE user_id = $1 AND ((date BETWEEN $2 AND $3) ${c.req.query('undated') === '1' ? 'OR date IS NULL' : ''})
       ORDER BY date IS NULL, date, time IS NULL, time, created_at`,
      [user.id, from.data, to.data]);
    return c.json({ items: rows.map(toItem) });
  });

  /** Próximos eventos y recordatorios (desde hoy). */
  r.get('/upcoming', async (c) => {
    const user = c.get('user');
    const from = dateStr.safeParse(c.req.query('from'));
    if (!from.success) return c.json({ error: 'Fecha inválida.' }, 400);
    const rows = await many<ItemRow>(db,
      `SELECT * FROM items WHERE user_id = $1 AND date >= $2 AND NOT done AND (kind = 'event' OR reminder)
       ORDER BY date, time IS NULL, time LIMIT 5`,
      [user.id, from.data]);
    return c.json({ items: rows.map(toItem) });
  });

  r.post('/items', async (c) => {
    const user = c.get('user');
    const parsed = itemSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: zodMessage(parsed.error) }, 400);
    const d = parsed.data;
    if (d.priority && d.date && (await priorityCount(user.id, d.date)) >= 3) {
      return c.json({ error: 'Ya tenés tres prioridades para ese día. Elegí cuál cambiar.' }, 409);
    }
    const row = await one<ItemRow>(db,
      `INSERT INTO items (id, user_id, kind, date, time, done, priority, reminder, data_enc) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [newId(), user.id, d.kind, d.date, d.time, d.done, d.priority, d.reminder, encryptJson({ title: d.title, notes: d.notes })]);
    return c.json({ item: toItem(row!) }, 201);
  });

  r.patch('/items/:id', async (c) => {
    const user = c.get('user');
    const row = await one<ItemRow>(db, 'SELECT * FROM items WHERE id = $1 AND user_id = $2', [c.req.param('id'), user.id]);
    if (!row) return c.json({ error: 'No encontrado.' }, 404);
    const parsed = itemPatchSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: zodMessage(parsed.error) }, 400);
    const cur = toItem(row);
    const next = { ...cur, ...parsed.data };
    if (next.priority && next.date && (!cur.priority || cur.date !== next.date) && (await priorityCount(user.id, next.date, row.id)) >= 3) {
      return c.json({ error: 'Ya tenés tres prioridades para ese día.' }, 409);
    }
    const updated = await one<ItemRow>(db,
      `UPDATE items SET kind=$1, date=$2, time=$3, done=$4, priority=$5, reminder=$6, data_enc=$7, updated_at=now()
       WHERE id=$8 AND user_id=$9 RETURNING *`,
      [next.kind, next.date, next.time, next.done, next.priority, next.reminder, encryptJson({ title: next.title, notes: next.notes }), row.id, user.id]);
    return c.json({ item: toItem(updated!) });
  });

  r.delete('/items/:id', async (c) => {
    const n = (await db.query('DELETE FROM items WHERE id = $1 AND user_id = $2', [c.req.param('id'), c.get('user').id])).rowCount;
    return n ? c.json({ ok: true }) : c.json({ error: 'No encontrado.' }, 404);
  });

  r.get('/notes/:date', async (c) => {
    const d = dateStr.safeParse(c.req.param('date'));
    if (!d.success) return c.json({ error: 'Fecha inválida.' }, 400);
    const row = await one<{ text_enc: string }>(db, 'SELECT text_enc FROM day_notes WHERE user_id = $1 AND date = $2', [c.get('user').id, d.data]);
    return c.json({ date: d.data, text: row ? decrypt(row.text_enc) : '' });
  });

  r.put('/notes/:date', async (c) => {
    const d = dateStr.safeParse(c.req.param('date'));
    const body = await c.req.json().catch(() => null) as { text?: unknown } | null;
    if (!d.success || typeof body?.text !== 'string' || body.text.length > 20000) return c.json({ error: 'Datos inválidos.' }, 400);
    const uid = c.get('user').id;
    if (!body.text.trim()) await db.query('DELETE FROM day_notes WHERE user_id=$1 AND date=$2', [uid, d.data]);
    else await db.query(
      `INSERT INTO day_notes (user_id, date, text_enc) VALUES ($1,$2,$3)
       ON CONFLICT (user_id, date) DO UPDATE SET text_enc=excluded.text_enc, updated_at=now()`,
      [uid, d.data, encrypt(body.text)]);
    return c.json({ ok: true });
  });

  return r;
}
