/** Configuración leída de variables de entorno (ver .env.example). */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Carga mínima de .env sin dependencias (no pisa variables ya definidas).
const envFile = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

// En Netlify (fuera de `netlify dev`) siempre se comporta como producción.
const onNetlify = (!!process.env.NETLIFY || !!process.env.AWS_LAMBDA_FUNCTION_NAME) && !process.env.NETLIFY_DEV;
const isProd = process.env.NODE_ENV === 'production' || onNetlify;
const isTest = process.env.VITEST === 'true' || process.env.NODE_ENV === 'test';
const dataDir = path.resolve(process.env.DATA_DIR ?? '.data');

function loadKey(): Buffer {
  const raw = process.env.DATA_ENCRYPTION_KEY;
  if (raw) {
    const key = Buffer.from(raw, 'base64');
    if (key.length !== 32) throw new Error('DATA_ENCRYPTION_KEY debe ser 32 bytes en base64 (openssl rand -base64 32).');
    return key;
  }
  if (isProd) throw new Error('Falta DATA_ENCRYPTION_KEY en producción.');
  if (isTest) return crypto.randomBytes(32);
  // Desarrollo: se genera una clave local una sola vez.
  fs.mkdirSync(dataDir, { recursive: true });
  const file = path.join(dataDir, 'dev-encryption.key');
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, crypto.randomBytes(32).toString('base64'), { mode: 0o600 });
    console.warn('[config] Generé una clave de cifrado de desarrollo en', file);
  }
  return Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'base64');
}

const csv = (v?: string) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);

export const config = {
  isProd,
  isTest,
  port: Number(process.env.PORT ?? 8787),
  appUrl: process.env.APP_URL ?? 'http://localhost:5173',
  dataDir,
  databaseUrl: process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL || null,
  encryptionKey: loadKey(),
  sessionDays: Number(process.env.SESSION_DAYS ?? 60),
  checkoutUrl: process.env.CHECKOUT_URL || null,
  priceLabel: process.env.PRICE_LABEL || 'USD 9,90',
  impultienda: {
    webhookSecret: process.env.IMPULTIENDA_WEBHOOK_SECRET || null,
    webhookToken: process.env.IMPULTIENDA_WEBHOOK_TOKEN || null,
    signatureHeader: (process.env.IMPULTIENDA_SIGNATURE_HEADER || '').toLowerCase() || null,
    productIds: csv(process.env.IMPULTIENDA_PRODUCT_IDS),
    acceptTestEvents: process.env.IMPULTIENDA_ACCEPT_TEST_EVENTS === 'true',
  },
};
