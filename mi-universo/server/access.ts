/** Habilitación de acceso: una compra (entitlement) asociada al email de la compradora. */
import { one, type DB } from './db';
import { newId } from './crypto';

export const normalizeEmail = (e: string) => e.trim().toLowerCase();

export async function hasAccess(db: DB, email: string): Promise<boolean> {
  return !!(await one(db, `SELECT 1 FROM entitlements WHERE email = $1 AND status = 'active' LIMIT 1`, [normalizeEmail(email)]));
}

export async function grantAccess(
  db: DB,
  p: { email: string; source: string; orderId?: string | null; note?: string },
): Promise<'created' | 'reactivated' | 'exists'> {
  const email = normalizeEmail(p.email);
  if (p.orderId) {
    const row = await one<{ id: string; status: string }>(db,
      `SELECT id, status FROM entitlements WHERE source = $1 AND external_order_id = $2`, [p.source, p.orderId]);
    if (row) {
      if (row.status === 'active') return 'exists';
      await db.query(`UPDATE entitlements SET status='active', updated_at=now() WHERE id=$1`, [row.id]);
      return 'reactivated';
    }
  } else if (await hasAccess(db, email)) {
    return 'exists';
  }
  // ON CONFLICT: si dos avisos de la misma orden llegan a la vez, sólo se inserta uno.
  const r = await db.query(
    `INSERT INTO entitlements (id, email, source, external_order_id, status, note) VALUES ($1,$2,$3,$4,'active',$5)
     ON CONFLICT (source, external_order_id) DO NOTHING`,
    [newId(), email, p.source, p.orderId ?? null, p.note ?? null]);
  return r.rowCount ? 'created' : 'exists';
}

export async function revokeByOrder(db: DB, source: string, orderId: string, note: string): Promise<number> {
  return (await db.query(`UPDATE entitlements SET status='revoked', note=$1, updated_at=now() WHERE source=$2 AND external_order_id=$3`,
    [note, source, orderId])).rowCount;
}

export async function revokeByEmail(db: DB, email: string, note: string): Promise<number> {
  return (await db.query(`UPDATE entitlements SET status='revoked', note=$1, updated_at=now() WHERE email=$2 AND status='active'`,
    [note, normalizeEmail(email)])).rowCount;
}
