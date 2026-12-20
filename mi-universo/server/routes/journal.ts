/** Diario íntimo: una entrada por día, cifrada. */
import { Hono } from 'hono';
import { one, many, iso, type DB } from '../db';
import { requireAccess, type Env } from '../auth';
import { encryptJson, decryptJson } from '../crypto';
import { journalSchema, dateStr, zodMessage, MOODS, type JournalEntry } from '../validation';

export function journalRoutes(db: DB) {
  const r = new Hono<Env>();
  r.use('*', requireAccess(db));

  r.get('/moods', (c) => c.json({ moods: MOODS }));

  /** Lista resumida de entradas en un rango (para calendario e historial). */
  r.get('/', async (c) => {
    const from = dateStr.safeParse(c.req.query('from'));
    const to = dateStr.safeParse(c.req.query('to'));
    if (!from.success || !to.success) return c.json({ error: 'Rango inválido.' }, 400);
    const rows = await many<{ date: string; data_enc: string }>(db,
      'SELECT date, data_enc FROM journal WHERE user_id = $1 AND date BETWEEN $2 AND $3 ORDER BY date DESC',
      [c.get('user').id, from.data, to.data]);
    return c.json({
      entries: rows.map((r) => {
        const e = decryptJson<JournalEntry>(r.data_enc);
        return { date: r.date, energy: e.energy, moods: e.moods, preview: (e.feel || e.free || e.grateful).slice(0, 140) };
      }),
    });
  });

  r.get('/:date', async (c) => {
    const d = dateStr.safeParse(c.req.param('date'));
    if (!d.success) return c.json({ error: 'Fecha inválida.' }, 400);
    const row = await one<{ data_enc: string; updated_at: unknown }>(db,
      'SELECT data_enc, updated_at FROM journal WHERE user_id = $1 AND date = $2', [c.get('user').id, d.data]);
    return c.json({ date: d.data, entry: row ? decryptJson<JournalEntry>(row.data_enc) : null, updatedAt: row ? iso(row.updated_at) : null });
  });

  r.put('/:date', async (c) => {
    const d = dateStr.safeParse(c.req.param('date'));
    if (!d.success) return c.json({ error: 'Fecha inválida.' }, 400);
    const parsed = journalSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: zodMessage(parsed.error) }, 400);
    await db.query(
      `INSERT INTO journal (user_id, date, data_enc) VALUES ($1,$2,$3)
       ON CONFLICT (user_id, date) DO UPDATE SET data_enc=excluded.data_enc, updated_at=now()`,
      [c.get('user').id, d.data, encryptJson(parsed.data)]);
    return c.json({ ok: true });
  });

  r.delete('/:date', async (c) => {
    const d = dateStr.safeParse(c.req.param('date'));
    if (!d.success) return c.json({ error: 'Fecha inválida.' }, 400);
    await db.query('DELETE FROM journal WHERE user_id = $1 AND date = $2', [c.get('user').id, d.data]);
    return c.json({ ok: true });
  });

  return r;
}
