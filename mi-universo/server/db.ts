/** Base de datos SQLite (un archivo; económico y suficiente para validar el producto). */
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config';

const MIGRATIONS: string[] = [
  `CREATE TABLE users (
     id TEXT PRIMARY KEY,
     email TEXT NOT NULL UNIQUE,
     password_hash TEXT NOT NULL,
     name TEXT NOT NULL,
     locale TEXT NOT NULL DEFAULT 'es',
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE sessions (
     token_hash TEXT PRIMARY KEY,
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     expires_at INTEGER NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX sessions_user ON sessions(user_id);
   CREATE TABLE profiles (
     user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
     birth_enc TEXT NOT NULL,
     chart_enc TEXT NOT NULL,
     updated_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE entitlements (
     id TEXT PRIMARY KEY,
     email TEXT NOT NULL,
     source TEXT NOT NULL,
     external_order_id TEXT,
     status TEXT NOT NULL CHECK (status IN ('active','revoked')),
     note TEXT,
     created_at TEXT NOT NULL DEFAULT (datetime('now')),
     updated_at TEXT NOT NULL DEFAULT (datetime('now')),
     UNIQUE (source, external_order_id)
   );
   CREATE INDEX entitlements_email ON entitlements(email);
   CREATE TABLE webhook_events (
     id TEXT PRIMARY KEY,
     provider TEXT NOT NULL,
     event_type TEXT,
     external_order_id TEXT,
     verified INTEGER NOT NULL,
     result TEXT NOT NULL,
     payload_enc TEXT,
     received_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE items (
     id TEXT PRIMARY KEY,
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     kind TEXT NOT NULL CHECK (kind IN ('task','event')),
     date TEXT,
     time TEXT,
     done INTEGER NOT NULL DEFAULT 0,
     priority INTEGER NOT NULL DEFAULT 0,
     reminder INTEGER NOT NULL DEFAULT 0,
     data_enc TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now')),
     updated_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX items_user_date ON items(user_id, date);
   CREATE TABLE day_notes (
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     date TEXT NOT NULL,
     text_enc TEXT NOT NULL,
     updated_at TEXT NOT NULL DEFAULT (datetime('now')),
     PRIMARY KEY (user_id, date)
   );
   CREATE TABLE journal (
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     date TEXT NOT NULL,
     data_enc TEXT NOT NULL,
     updated_at TEXT NOT NULL DEFAULT (datetime('now')),
     PRIMARY KEY (user_id, date)
   );`,
];

export type DB = Database.Database;

export function openDb(file = config.databaseFile): DB {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  const version = db.pragma('user_version', { simple: true }) as number;
  for (let i = version; i < MIGRATIONS.length; i++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[i]);
      db.pragma(`user_version = ${i + 1}`);
    })();
  }
  return db;
}
