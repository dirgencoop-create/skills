/**
 * Adaptador de webhooks salientes de Impultienda.
 *
 * Lo que está confirmado por la base de conocimiento oficial de Impultienda
 * (consultada con su conector): los webhooks son del plan Max en adelante, se
 * configuran en Configuraciones → Webhooks, cada aviso es un POST firmado con
 * reintentos (~32 h), cada endpoint muestra un «token» y una «clave de firma»,
 * los eventos son order.created, order.approved, order.refunded,
 * order.chargeback, order.rejected, order.abandoned y order.email_bounced, y
 * el aviso trae email del comprador, id y número de orden, productos y una
 * marca de prueba en los envíos de «Probar».
 *
 * Lo que NO pudimos confirmar (la documentación pública,
 * https://impultienda.ar/docs/webhooks, no fue accesible desde este entorno):
 * el nombre exacto de los encabezados, el formato de la firma y la ruta exacta
 * de cada campo en el JSON. Por eso:
 *  - la verificación acepta las variantes estándar de HMAC-SHA256 (hex/base64,
 *    con o sin prefijo "sha256=", y el formato "t=…,v1=…" con timestamp);
 *    ninguna puede falsificarse sin la clave de firma;
 *  - el nombre del encabezado de firma se puede fijar con
 *    IMPULTIENDA_SIGNATURE_HEADER una vez confirmado;
 *  - la extracción de campos prueba varias rutas razonables y, si no encuentra
 *    email u orden, NO habilita acceso: deja el evento registrado para revisar.
 * Antes de vender: usar el botón «Probar» del endpoint y revisar el registro
 * (GET /api/admin/webhook-events con ADMIN_TOKEN). Ver README.
 */
import crypto from 'node:crypto';
import { config } from '../config';
import type { PaymentEvent, PaymentProvider, VerificationResult } from './provider';

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function hmac(secret: string, data: string) {
  const h = crypto.createHmac('sha256', secret).update(data, 'utf8').digest();
  return { hex: h.toString('hex'), b64: h.toString('base64'), b64url: h.toString('base64url') };
}

function matchesSignature(secret: string, rawBody: string, headerValue: string): boolean {
  const value = headerValue.trim();
  // Formato con timestamp: "t=1700000000,v1=abcdef…"
  const parts = Object.fromEntries(
    value.split(',').map((p) => p.trim().split('=')).filter((kv) => kv.length === 2) as [string, string][],
  );
  if (parts.t && (parts.v1 || parts.s || parts.sig)) {
    const sig = parts.v1 ?? parts.s ?? parts.sig;
    const h = hmac(secret, `${parts.t}.${rawBody}`);
    return [h.hex, h.b64, h.b64url].some((c) => safeEqual(c, sig));
  }
  const sig = value.replace(/^sha256=/i, '');
  const h = hmac(secret, rawBody);
  return [h.hex, h.b64, h.b64url].some((c) => safeEqual(c, sig));
}

export function verifyImpultienda(
  rawBody: string,
  headers: Record<string, string>,
  opts = config.impultienda,
): VerificationResult {
  const { webhookSecret, webhookToken, signatureHeader } = opts;
  if (!webhookSecret && !webhookToken) {
    return { ok: false, reason: 'not-configured' };
  }
  if (webhookSecret) {
    const candidates = signatureHeader
      ? [signatureHeader]
      : Object.keys(headers).filter((h) => h.includes('signature') || h.includes('firma'));
    for (const name of candidates) {
      const v = headers[name];
      if (v && matchesSignature(webhookSecret, rawBody, v)) return { ok: true, method: `hmac:${name}` };
    }
    // Si hay clave de firma configurada, exigimos firma válida (no alcanza el token).
    return { ok: false, reason: candidates.length ? 'bad-signature' : 'missing-signature-header' };
  }
  // Sólo token configurado: se compara contra encabezados de token o Authorization: Bearer.
  for (const [name, v] of Object.entries(headers)) {
    if (!v) continue;
    const value = name === 'authorization' ? v.replace(/^Bearer\s+/i, '') : v;
    if ((name.includes('token') || name === 'authorization') && safeEqual(value.trim(), webhookToken!)) {
      return { ok: true, method: `token:${name}` };
    }
  }
  return { ok: false, reason: 'bad-token' };
}

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

function get(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, k) => (isObj(acc) ? acc[k] : undefined), obj);
}
function firstString(obj: unknown, paths: string[]): string | null {
  for (const p of paths) {
    const v = get(obj, p);
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number') return String(v);
  }
  return null;
}

const EMAIL_PATHS = [
  'customer.email', 'buyer.email', 'comprador.email', 'client.email', 'email', 'customer_email', 'buyer_email',
  'order.customer.email', 'order.buyer.email', 'order.email',
  'data.customer.email', 'data.buyer.email', 'data.email', 'data.order.customer.email', 'data.order.buyer.email', 'data.order.email',
];
const ORDER_PATHS = [
  'order.id', 'order_id', 'orderId', 'order.number', 'order_number', 'id',
  'data.order.id', 'data.order_id', 'data.id', 'data.order.number', 'data.order_number',
];
const EVENT_PATHS = ['event', 'type', 'event_type', 'evento', 'data.event', 'data.type'];
const PRODUCT_ARRAYS = ['products', 'items', 'order.products', 'order.items', 'data.products', 'data.items', 'data.order.products', 'data.order.items'];

export function parseImpultienda(body: unknown, headers: Record<string, string> = {}): PaymentEvent {
  const rawType = firstString(body, EVENT_PATHS) ?? headers['x-impultienda-event'] ?? headers['x-event'] ?? headers['x-event-type'] ?? null;
  const orderId = firstString(body, ORDER_PATHS);
  const email = firstString(body, EMAIL_PATHS);

  const productIds: string[] = [];
  for (const p of PRODUCT_ARRAYS) {
    const arr = get(body, p);
    if (Array.isArray(arr)) {
      for (const it of arr) {
        const id = firstString(it, ['id', 'product_id', 'productId', 'sku', 'product.id']);
        if (id) productIds.push(id);
      }
    }
  }

  const testFlags = ['test', 'is_test', 'isTest', 'prueba', 'livemode', 'data.test', 'data.is_test', 'order.test'];
  let isTest = false;
  for (const p of testFlags) {
    const v = get(body, p);
    if (p === 'livemode' ? v === false : v === true || v === 'true') isTest = true;
  }

  const t = (rawType ?? '').toLowerCase();
  const kind = t.endsWith('approved') || t === 'order.paid'
    ? 'approved'
    : t.endsWith('refunded') ? 'refunded'
      : t.endsWith('chargeback') ? 'chargeback'
        : 'ignored';

  return { kind, rawType, orderId, email, productIds, isTest };
}

export const impultienda: PaymentProvider = {
  id: 'impultienda',
  verify: (raw, headers) => verifyImpultienda(raw, headers),
  parse: parseImpultienda,
};
