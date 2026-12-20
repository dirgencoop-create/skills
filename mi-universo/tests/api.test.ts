/** Pruebas de integración de la API (Postgres real embebido con PGlite, en memoria). */
import { describe, it, expect, beforeEach, beforeAll, afterAll } from 'vitest';
import crypto from 'node:crypto';
import { openDb, one, type DB } from '../server/db';
import { createApp } from '../server/app';
import { grantAccess } from '../server/access';
import { config } from '../server/config';
import { searchPlaces } from '../server/places';

let db: DB;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  db = await openDb({ url: null, memory: true });
  app = createApp(db);
});
afterAll(async () => { await db.close(); });
beforeEach(async () => {
  await db.query('TRUNCATE users, sessions, profiles, entitlements, webhook_events, items, day_notes, journal, rate_limits CASCADE');
});

async function call(method: string, path: string, body?: unknown, cookie?: string, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { 'x-requested-with': 'mi-universo', ...extra };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const res = await app.request(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const setCookie = res.headers.get('set-cookie');
  return { status: res.status, json: await res.json().catch(() => null) as any, cookie: setCookie?.split(';')[0] };
}

async function register(email = 'ana@example.com') {
  const r = await call('POST', '/api/auth/register', { name: 'Ana', email, password: 'unaClaveSegura1' });
  expect(r.status).toBe(201);
  return r.cookie!;
}

describe('autenticación', () => {
  it('registra, consulta /me, cierra sesión', async () => {
    const cookie = await register();
    const me = await call('GET', '/api/auth/me', undefined, cookie);
    expect(me.json.user.email).toBe('ana@example.com');
    expect(me.json.hasAccess).toBe(false);
    await call('POST', '/api/auth/logout', {}, cookie);
    expect((await call('GET', '/api/auth/me', undefined, cookie)).json.user).toBeNull();
  });
  it('no permite emails duplicados ni contraseñas cortas', async () => {
    await register();
    expect((await call('POST', '/api/auth/register', { name: 'A', email: 'ANA@example.com', password: 'unaClaveSegura1' })).status).toBe(409);
    expect((await call('POST', '/api/auth/register', { name: 'B', email: 'b@example.com', password: 'corta' })).status).toBe(400);
  });
  it('rechaza contraseña incorrecta y acepta la correcta', async () => {
    await register();
    expect((await call('POST', '/api/auth/login', { email: 'ana@example.com', password: 'mal' })).status).toBe(401);
    expect((await call('POST', '/api/auth/login', { email: 'ana@example.com', password: 'unaClaveSegura1' })).status).toBe(200);
  });
  it('limita los intentos de ingreso (límite guardado en la base, sirve en serverless)', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await call('POST', '/api/auth/login', { email: 'x@example.com', password: 'mal' })).status);
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
  it('rechaza mutaciones sin el encabezado anti-CSRF', async () => {
    const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    expect(res.status).toBe(403);
  });
  it('la contraseña se guarda con hash scrypt', async () => {
    await register();
    const row = (await one<any>(db, 'SELECT password_hash FROM users'))!;
    expect(row.password_hash.startsWith('scrypt$')).toBe(true);
    expect(row.password_hash).not.toContain('unaClaveSegura1');
  });
});

describe('control de acceso por compra', () => {
  it('sin compra, la agenda responde 402; con compra, 200', async () => {
    const cookie = await register();
    expect((await call('GET', '/api/planner/items?from=2025-01-01&to=2025-01-31', undefined, cookie)).status).toBe(402);
    await grantAccess(db, { email: 'ana@example.com', source: 'manual' });
    expect((await call('GET', '/api/planner/items?from=2025-01-01&to=2025-01-31', undefined, cookie)).status).toBe(200);
  });
  it('sin sesión responde 401', async () => {
    expect((await call('GET', '/api/profile')).status).toBe(401);
  });
});

describe('perfil y carta natal', () => {
  it('calcula y guarda la carta cifrada', async () => {
    const cookie = await register();
    await grantAccess(db, { email: 'ana@example.com', source: 'manual' });
    const places = await call('GET', '/api/profile/places?q=rosario', undefined, cookie);
    const rosario = places.json.places.find((p: any) => p.country === 'AR');
    expect(rosario.region).toBe('Santa Fe');
    expect(rosario.timezone).toMatch(/^America\/Argentina\//);
    const put = await call('PUT', '/api/profile', { name: 'Ana', date: '1992-08-03', time: '07:15', placeId: rosario.id }, cookie);
    expect(put.status).toBe(200);
    expect(put.json.profile.chart.planets.find((p: any) => p.id === 'sun').sign).toBe('leo');
    expect(put.json.profile.chart.angles).not.toBeNull();
    expect(put.json.profile.interpretation.pillars).toHaveLength(3);
    const raw = (await one<any>(db, 'SELECT birth_enc FROM profiles'))!;
    expect(raw.birth_enc).not.toContain('1992');
    const get = await call('GET', '/api/profile', undefined, cookie);
    expect(get.json.profile.birth.date).toBe('1992-08-03');
  });
  it('hora desconocida: sin ascendente', async () => {
    const cookie = await register();
    await grantAccess(db, { email: 'ana@example.com', source: 'manual' });
    const place = searchPlaces('Córdoba').find((p) => p.country === 'AR')!;
    const put = await call('PUT', '/api/profile', { name: 'Ana', date: '1992-08-03', time: null, placeId: place.id }, cookie);
    expect(put.json.profile.chart.angles).toBeNull();
    expect(put.json.profile.interpretation.pillars).toHaveLength(2);
  });
  it('rechaza fecha futura', async () => {
    const cookie = await register();
    await grantAccess(db, { email: 'ana@example.com', source: 'manual' });
    const place = searchPlaces('Mendoza')[0];
    expect((await call('PUT', '/api/profile', { name: 'Ana', date: '2999-01-01', time: null, placeId: place.id }, cookie)).status).toBe(400);
  });
});

describe('agenda y diario', () => {
  it('CRUD de tareas, límite de 3 prioridades y aislamiento entre usuarias', async () => {
    const ana = await register();
    await grantAccess(db, { email: 'ana@example.com', source: 'manual' });
    const created = await call('POST', '/api/planner/items', { title: 'Llamar a mamá', date: '2025-03-10', priority: true }, ana);
    expect(created.status).toBe(201);
    const id = created.json.item.id;
    await call('POST', '/api/planner/items', { title: 'B', date: '2025-03-10', priority: true }, ana);
    await call('POST', '/api/planner/items', { title: 'C', date: '2025-03-10', priority: true }, ana);
    expect((await call('POST', '/api/planner/items', { title: 'D', date: '2025-03-10', priority: true }, ana)).status).toBe(409);
    const patched = await call('PATCH', `/api/planner/items/${id}`, { done: true }, ana);
    expect(patched.json.item.done).toBe(true);

    const eva = await register('eva@example.com');
    await grantAccess(db, { email: 'eva@example.com', source: 'manual' });
    expect((await call('PATCH', `/api/planner/items/${id}`, { title: 'hackeado' }, eva)).status).toBe(404);
    expect((await call('DELETE', `/api/planner/items/${id}`, undefined, eva)).status).toBe(404);
    expect((await call('GET', '/api/planner/items?from=2025-03-01&to=2025-03-31', undefined, eva)).json.items).toHaveLength(0);

    expect((await call('DELETE', `/api/planner/items/${id}`, undefined, ana)).status).toBe(200);
    expect((await call('GET', '/api/planner/items?from=2025-03-01&to=2025-03-31', undefined, ana)).json.items).toHaveLength(2);
    const raw = (await one<any>(db, 'SELECT data_enc FROM items LIMIT 1'))!;
    expect(raw.data_enc.startsWith('v1.')).toBe(true);
  });
  it('guarda y lee una entrada de diario y notas del día', async () => {
    const cookie = await register();
    await grantAccess(db, { email: 'ana@example.com', source: 'manual' });
    const entry = { energy: 4, moods: ['tranquila', 'agradecida'], grateful: 'El sol de la mañana', free: 'Hoy...' };
    expect((await call('PUT', '/api/journal/2025-03-10', entry, cookie)).status).toBe(200);
    const got = await call('GET', '/api/journal/2025-03-10', undefined, cookie);
    expect(got.json.entry.grateful).toBe('El sol de la mañana');
    expect((await call('PUT', '/api/journal/2025-03-10', { moods: ['inexistente'] }, cookie)).status).toBe(400);
    await call('PUT', '/api/planner/notes/2025-03-10', { text: 'Nota' }, cookie);
    expect((await call('GET', '/api/planner/notes/2025-03-10', undefined, cookie)).json.text).toBe('Nota');
  });
  it('calendario lunar del mes', async () => {
    const cookie = await register();
    await grantAccess(db, { email: 'ana@example.com', source: 'manual' });
    const r = await call('GET', '/api/lunar?from=2024-01-01T00:00:00Z&to=2024-01-31T23:59:59Z', undefined, cookie);
    expect(r.json.events.map((e: any) => e.quarter)).toContain('full');
    expect(r.json.events[0].reflection.prompts.length).toBeGreaterThan(0);
  });
});

describe('webhook de Impultienda', () => {
  const secret = 'clave-de-firma-de-prueba';
  const approved = (orderId = 'ord_1', extra: Record<string, unknown> = {}) =>
    JSON.stringify({ event: 'order.approved', order: { id: orderId, number: 1001 }, customer: { email: 'Compradora@Mail.com' }, ...extra });
  const sign = (body: string) => crypto.createHmac('sha256', secret).update(body).digest('hex');
  const post = (body: string, headers: Record<string, string>) =>
    app.request('/api/webhooks/impultienda', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body });

  beforeEach(() => {
    config.impultienda.webhookSecret = secret;
    config.impultienda.webhookToken = null;
    config.impultienda.signatureHeader = null;
    config.impultienda.productIds = [];
    config.impultienda.acceptTestEvents = false;
  });

  it('sin configuración responde 503 y no habilita nada', async () => {
    config.impultienda.webhookSecret = null;
    const res = await post(approved(), {});
    expect(res.status).toBe(503);
  });
  it('rechaza firma inválida', async () => {
    const res = await post(approved(), { 'x-impultienda-signature': 'abc' });
    expect(res.status).toBe(401);
    expect((await one<any>(db, 'SELECT count(*)::int AS n FROM entitlements')).n).toBe(0);
  });
  it('pago confirmado firmado habilita el acceso (idempotente) y la compradora puede registrarse', async () => {
    const body = approved();
    const r1 = await post(body, { 'x-signature': `sha256=${sign(body)}` });
    expect(r1.status).toBe(200);
    const r2 = await post(body, { 'x-signature': sign(body) });
    expect((await r2.json()).result).toContain('exists');
    const cookie = await register('compradora@mail.com');
    expect((await call('GET', '/api/auth/me', undefined, cookie)).json.hasAccess).toBe(true);
  });
  it('acepta firma con timestamp (t=…,v1=…)', async () => {
    const body = approved('ord_ts');
    const ts = '1700000000';
    const sig = crypto.createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');
    const res = await post(body, { 'x-webhook-signature': `t=${ts},v1=${sig}` });
    expect((await res.json()).result).toMatch(/^granted/);
  });
  it('un reembolso revoca el acceso', async () => {
    const body = approved('ord_2');
    await post(body, { 'x-signature': sign(body) });
    const refund = JSON.stringify({ event: 'order.refunded', order: { id: 'ord_2' } });
    await post(refund, { 'x-signature': sign(refund) });
    const row = (await one<any>(db, `SELECT status FROM entitlements WHERE external_order_id='ord_2'`))!;
    expect(row.status).toBe('revoked');
  });
  it('los eventos de prueba se registran pero no habilitan (salvo configuración)', async () => {
    const body = approved('ord_test', { test: true });
    const res = await post(body, { 'x-signature': sign(body) });
    expect((await res.json()).result).toBe('test-event-recorded-not-applied');
    config.impultienda.acceptTestEvents = true;
    const res2 = await post(body, { 'x-signature': sign(body) });
    expect((await res2.json()).result).toMatch(/^granted/);
  });
  it('filtra por producto si IMPULTIENDA_PRODUCT_IDS está definido', async () => {
    config.impultienda.productIds = ['prod_mi_universo'];
    const other = approved('ord_3', { products: [{ id: 'otro_ebook' }] });
    expect((await (await post(other, { 'x-signature': sign(other) })).json()).result).toBe('ignored:other-product');
    const ours = approved('ord_4', { products: [{ id: 'prod_mi_universo' }] });
    expect((await (await post(ours, { 'x-signature': sign(ours) })).json()).result).toMatch(/^granted/);
  });
  it('sin email no habilita y queda registrado', async () => {
    const body = JSON.stringify({ event: 'order.approved', order: { id: 'ord_5' } });
    const res = await post(body, { 'x-signature': sign(body) });
    expect((await res.json()).result).toBe('error:missing-email');
    const log = (await one<any>(db, `SELECT result FROM webhook_events ORDER BY received_at DESC LIMIT 1`))!;
    expect(log.result).toContain('missing-email');
  });
  it('modo token: acepta el token correcto', async () => {
    config.impultienda.webhookSecret = null;
    config.impultienda.webhookToken = 'tok_123';
    const body = approved('ord_6');
    expect((await post(body, { authorization: 'Bearer tok_mal' })).status).toBe(401);
    expect((await post(body, { 'x-webhook-token': 'tok_123' })).status).toBe(200);
  });
});

describe('administración', () => {
  it('habilita y revoca acceso con ADMIN_TOKEN, y rechaza sin token', async () => {
    process.env.ADMIN_TOKEN = 'admin_token_de_prueba_123';
    const cookie = await register();
    expect((await call('POST', '/api/admin/access', { email: 'ana@example.com' }, undefined, { authorization: 'Bearer otro' })).status).toBe(401);
    const ok = await call('POST', '/api/admin/access', { email: 'ana@example.com' }, undefined, { authorization: 'Bearer admin_token_de_prueba_123' });
    expect(ok.json.result).toBe('created');
    expect((await call('GET', '/api/auth/me', undefined, cookie)).json.hasAccess).toBe(true);
    const rev = await call('POST', '/api/admin/access', { email: 'ana@example.com', revoke: true }, undefined, { authorization: 'Bearer admin_token_de_prueba_123' });
    expect(rev.json.revoked).toBe(1);
    expect((await call('GET', '/api/auth/me', undefined, cookie)).json.hasAccess).toBe(false);
    delete process.env.ADMIN_TOKEN;
  });
});
