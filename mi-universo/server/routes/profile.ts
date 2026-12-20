import { Hono } from 'hono';
import { one, iso, type DB } from '../db';
import { requireAccess, type Env } from '../auth';
import { encryptJson, decryptJson } from '../crypto';
import { birthSchema, zodMessage } from '../validation';
import { placeById, searchPlaces, type Place } from '../places';
import { computeNatalChart, type NatalChart } from '../../shared/astro';
import { interpretChart } from '../../shared/i18n/interpret';

interface StoredBirth { name: string; date: string; time: string | null; place: Place }

export function profileRoutes(db: DB) {
  const r = new Hono<Env>();
  r.use('*', requireAccess(db));

  r.get('/places', (c) => {
    const q = (c.req.query('q') ?? '').slice(0, 80);
    return c.json({ places: searchPlaces(q) });
  });

  r.get('/', async (c) => {
    const user = c.get('user');
    const row = await one<{ birth_enc: string; chart_enc: string; updated_at: unknown }>(db,
      'SELECT birth_enc, chart_enc, updated_at FROM profiles WHERE user_id = $1', [user.id]);
    if (!row) return c.json({ profile: null });
    const birth = decryptJson<StoredBirth>(row.birth_enc);
    const chart = decryptJson<NatalChart>(row.chart_enc);
    return c.json({ profile: { birth, chart, interpretation: interpretChart(chart, birth.name, user.locale), updatedAt: iso(row.updated_at) } });
  });

  r.put('/', async (c) => {
    const user = c.get('user');
    const parsed = birthSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: zodMessage(parsed.error) }, 400);
    const { name, date, time, placeId } = parsed.data;
    const place = placeById(placeId);
    if (!place) return c.json({ error: 'No encontramos esa ciudad. Elegila de la lista.' }, 400);

    const [year, month, day] = date.split('-').map(Number);
    const [hour, minute] = time ? time.split(':').map(Number) : [null, null];
    const today = new Date();
    if (new Date(Date.UTC(year, month - 1, day)) > today) return c.json({ error: 'La fecha de nacimiento no puede ser futura.' }, 400);

    let chart: NatalChart;
    try {
      chart = computeNatalChart({ year, month, day, hour, minute, latitude: place.latitude, longitude: place.longitude, timezone: place.timezone });
    } catch (e) {
      return c.json({ error: `No pudimos calcular la carta: ${(e as Error).message}` }, 400);
    }
    const birth: StoredBirth = { name, date, time, place };
    await db.query(
      `INSERT INTO profiles (user_id, birth_enc, chart_enc) VALUES ($1,$2,$3)
       ON CONFLICT (user_id) DO UPDATE SET birth_enc=excluded.birth_enc, chart_enc=excluded.chart_enc, updated_at=now()`,
      [user.id, encryptJson(birth), encryptJson(chart)]);
    await db.query('UPDATE users SET name = $1 WHERE id = $2', [name, user.id]);
    return c.json({ profile: { birth, chart, interpretation: interpretChart(chart, name, user.locale) } });
  });

  return r;
}
