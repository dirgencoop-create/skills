/** Webhooks de pago y endpoints de diagnóstico. */
import { Hono } from 'hono';
import crypto from 'node:crypto';
import { many, type DB } from '../db';
import { config } from '../config';
import { encryptJson, newId } from '../crypto';
import { impultienda } from '../payments/impultienda';
import { handlePaymentEvent } from '../payments/handle';
import { grantAccess, revokeByEmail } from '../access';
import type { PaymentProvider } from '../payments/provider';

const PROVIDERS: Record<string, PaymentProvider> = { impultienda };

export function paymentRoutes(db: DB) {
  const r = new Hono();

  r.post('/webhooks/:provider', async (c) => {
    const provider = PROVIDERS[c.req.param('provider')];
    if (!provider) return c.json({ error: 'Proveedor desconocido.' }, 404);
    const raw = await c.req.text();
    if (raw.length > 512_000) return c.json({ error: 'Payload demasiado grande.' }, 413);
    const headers: Record<string, string> = {};
    c.req.raw.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });

    const v = provider.verify(raw, headers);
    const log = (result: string, ev?: { rawType: string | null; orderId: string | null }, payload?: unknown) =>
      db.query(
        `INSERT INTO webhook_events (id, provider, event_type, external_order_id, verified, result, payload_enc) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [newId(), provider.id, ev?.rawType ?? null, ev?.orderId ?? null, v.ok, result,
          payload === undefined ? null : encryptJson({ headers: Object.keys(headers), body: payload })]);

    if (!v.ok) {
      await log(`rejected:${v.reason}`);
      if (v.reason === 'not-configured') return c.json({ error: 'Webhook no configurado en el servidor.' }, 503);
      return c.json({ error: 'Firma inválida.' }, 401);
    }
    let body: unknown;
    try { body = JSON.parse(raw); } catch { await log('error:invalid-json'); return c.json({ error: 'JSON inválido.' }, 400); }

    const ev = provider.parse(body, headers);
    const result = await handlePaymentEvent(db, provider.id, ev, {
      productIds: config.impultienda.productIds,
      acceptTestEvents: config.impultienda.acceptTestEvents,
    });
    await log(`${result} (${v.method})`, ev, body);
    // Errores de datos: 200 igual, para que el proveedor no reintente algo que no va a cambiar; queda registrado.
    return c.json({ ok: true, result });
  });

  const isAdmin = (authHeader?: string) => {
    const token = process.env.ADMIN_TOKEN;
    const given = authHeader?.replace(/^Bearer\s+/i, '') ?? '';
    return !!token && given.length === token.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(token));
  };

  /** Diagnóstico de webhooks (requiere ADMIN_TOKEN). No devuelve los cuerpos, sólo metadatos. */
  r.get('/admin/webhook-events', async (c) => {
    if (!isAdmin(c.req.header('authorization'))) return c.json({ error: 'No autorizado.' }, 401);
    const rows = await many(db,
      `SELECT id, provider, event_type, external_order_id, verified, result, received_at FROM webhook_events ORDER BY received_at DESC LIMIT 50`);
    return c.json({ events: rows });
  });

  /**
   * Habilitación manual (soporte, regalos, ventas cobradas por fuera). Requiere ADMIN_TOKEN.
   * Body: { "email": "...", "revoke": false }
   */
  r.post('/admin/access', async (c) => {
    if (!isAdmin(c.req.header('authorization'))) return c.json({ error: 'No autorizado.' }, 401);
    const body = await c.req.json().catch(() => null) as { email?: unknown; revoke?: unknown } | null;
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return c.json({ error: 'Email inválido.' }, 400);
    if (body?.revoke === true) return c.json({ revoked: await revokeByEmail(db, email, 'manual-revoke') });
    return c.json({ result: await grantAccess(db, { email, source: 'manual', note: 'admin endpoint' }) });
  });

  return r;
}
