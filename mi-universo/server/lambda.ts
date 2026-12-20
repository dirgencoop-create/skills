/**
 * Instancia compartida para funciones serverless: la conexión y las migraciones
 * se preparan una vez por "arranque en frío" y se reutilizan mientras la instancia viva.
 */
import type { Hono } from 'hono';
import { openDb, type DB } from './db';
import { createApp } from './app';

let ready: Promise<{ db: DB; app: Hono<any> }> | null = null;

export function getRuntime() {
  if (!ready) {
    ready = openDb().then((db) => ({ db, app: createApp(db) }));
    ready.catch(() => { ready = null; }); // si falló (p. ej. base caída), se reintenta en el próximo pedido
  }
  return ready;
}
