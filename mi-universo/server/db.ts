/**
 * Acceso a Postgres.
 *
 * - Producción (Netlify): Neon, por HTTP con @neondatabase/serverless
 *   (sin conexiones persistentes, ideal para funciones serverless).
 *   Lee DATABASE_URL o NETLIFY_DATABASE_URL (la que crea la integración de Neon).
 * - Desarrollo local y pruebas: PGlite, un Postgres real embebido (WASM),
 *   guardado en DATA_DIR/pglite o en memoria. No hace falta instalar nada.
 */
import { neon } from '@neondatabase/serverless';
import path from 'node:path';
import fs from 'node:fs';
import { config } from './config';

export interface QueryResult<T> { rows: T[]; rowCount: number }

export interface DB {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<QueryResult<T>>;
  close(): Promise<void>;
}

/** Conveniencias para consultas frecuentes. */
export async function one<T = Record<string, unknown>>(db: DB, text: string, params: unknown[] = []): Promise<T | undefined> {
  return (await db.query<T>(text, params)).rows[0];
}
export async function many<T = Record<string, unknown>>(db: DB, text: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(text, params)).rows;
}

function neonDb(url: string): DB {
  const sql = neon(url, { fullResults: true });
  return {
    async query<T>(text: string, params: unknown[] = []) {
      const r = await sql.query(text, params as any[]);
      return { rows: r.rows as T[], rowCount: r.rowCount ?? r.rows.length };
    },
    async close() { /* HTTP: no hay conexión que cerrar */ },
  };
}

async function pgliteDb(dir: string | null): Promise<DB> {
  // Import con especificador variable: el empaquetador de Netlify no lo incluye en producción.
  const mod = '@electric-sql/pglite';
  const { PGlite } = await import(/* @vite-ignore */ mod);
  if (dir) fs.mkdirSync(dir, { recursive: true });
  const pg = dir ? new PGlite(dir) : new PGlite();
  return {
    async query<T>(text: string, params: unknown[] = []) {
      const r = await pg.query(text, params);
      return { rows: r.rows as T[], rowCount: r.affectedRows ?? r.rows.length };
    },
    async close() { await pg.close(); },
  };
}

export async function openDb(opts: { url?: string | null; memory?: boolean } = {}): Promise<DB> {
  const url = opts.url !== undefined ? opts.url : config.databaseUrl;
  let db: DB;
  if (url) db = neonDb(url);
  else if (config.isProd) throw new Error('Falta DATABASE_URL (o NETLIFY_DATABASE_URL) en producción.');
  else db = await pgliteDb(opts.memory ? null : path.join(config.dataDir, 'pglite'));
  await migrate(db);
  return db;
}

/**
 * Migraciones idempotentes (IF NOT EXISTS): se pueden ejecutar varias veces y en paralelo
 * (varias funciones arrancando a la vez) sin romper nada.
 */
const MIGRATIONS: string[][] = [
  [
    `CREATE TABLE IF NOT EXISTS users (
       id TEXT PRIMARY KEY,
       email TEXT NOT NULL UNIQUE,
       password_hash TEXT NOT NULL,
       name TEXT NOT NULL,
       locale TEXT NOT NULL DEFAULT 'es',
       created_at TIMESTAMPTZ NOT NULL DEFAULT now()
     )`,
    `CREATE TABLE IF NOT EXISTS sessions (
       token_hash TEXT PRIMARY KEY,
       user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       expires_at BIGINT NOT NULL,
       created_at TIMESTAMPTZ NOT NULL DEFAULT now()
     )`,
    `CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id)`,
    `CREATE TABLE IF NOT EXISTS profiles (
       user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
       birth_enc TEXT NOT NULL,
       chart_enc TEXT NOT NULL,
       updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
     )`,
    `CREATE TABLE IF NOT EXISTS entitlements (
       id TEXT PRIMARY KEY,
       email TEXT NOT NULL,
       source TEXT NOT NULL,
       external_order_id TEXT,
       status TEXT NOT NULL CHECK (status IN ('active','revoked')),
       note TEXT,
       created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
       updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
       UNIQUE (source, external_order_id)
     )`,
    `CREATE INDEX IF NOT EXISTS entitlements_email ON entitlements(email)`,
    `CREATE TABLE IF NOT EXISTS webhook_events (
       id TEXT PRIMARY KEY,
       provider TEXT NOT NULL,
       event_type TEXT,
       external_order_id TEXT,
       verified BOOLEAN NOT NULL,
       result TEXT NOT NULL,
       payload_enc TEXT,
       received_at TIMESTAMPTZ NOT NULL DEFAULT now()
     )`,
    `CREATE TABLE IF NOT EXISTS items (
       id TEXT PRIMARY KEY,
       user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       kind TEXT NOT NULL CHECK (kind IN ('task','event')),
       date TEXT,
       time TEXT,
       done BOOLEAN NOT NULL DEFAULT false,
       priority BOOLEAN NOT NULL DEFAULT false,
       reminder BOOLEAN NOT NULL DEFAULT false,
       data_enc TEXT NOT NULL,
       created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
       updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
     )`,
    `CREATE INDEX IF NOT EXISTS items_user_date ON items(user_id, date)`,
    `CREATE TABLE IF NOT EXISTS day_notes (
       user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       date TEXT NOT NULL,
       text_enc TEXT NOT NULL,
       updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
       PRIMARY KEY (user_id, date)
     )`,
    `CREATE TABLE IF NOT EXISTS journal (
       user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
       date TEXT NOT NULL,
       data_enc TEXT NOT NULL,
       updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
       PRIMARY KEY (user_id, date)
     )`,
    `CREATE TABLE IF NOT EXISTS rate_limits (
       key TEXT PRIMARY KEY,
       count INTEGER NOT NULL,
       reset_at BIGINT NOT NULL
     )`,
  ],
];

export async function migrate(db: DB): Promise<void> {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const row = await one<{ v: number | null }>(db, `SELECT max(version) AS v FROM schema_migrations`);
  const current = row?.v ?? 0;
  for (let i = current; i < MIGRATIONS.length; i++) {
    for (const stmt of MIGRATIONS[i]) await db.query(stmt);
    await db.query(`INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT DO NOTHING`, [i + 1]);
  }
}

/** Higiene periódica: sesiones vencidas, límites viejos y registros de webhooks de más de 30 días. */
export async function cleanup(db: DB): Promise<void> {
  const now = Date.now();
  await db.query(`DELETE FROM sessions WHERE expires_at < $1`, [now]);
  await db.query(`DELETE FROM rate_limits WHERE reset_at < $1`, [now]);
  await db.query(`DELETE FROM webhook_events WHERE received_at < now() - interval '30 days'`);
}

/** Normaliza fechas de la base (Date o texto) a ISO 8601. */
export function iso(v: unknown): string {
  return v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString();
}
