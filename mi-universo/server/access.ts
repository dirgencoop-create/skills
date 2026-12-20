/** Habilitación de acceso: una compra (entitlement) asociada al email de la compradora. */
import type { DB } from './db';
import { newId } from './crypto';

export const normalizeEmail = (e: string) => e.trim().toLowerCase();

export function hasAccess(db: DB, email: string): boolean {
  return !!db.prepare(`SELECT 1 FROM entitlements WHERE email = ? AND status = 'active' LIMIT 1`).get(normalizeEmail(email));
}

export function grantAccess(
  db: DB,
  p: { email: string; source: string; orderId?: string | null; note?: string },
): 'created' | 'reactivated' | 'exists' {
  const email = normalizeEmail(p.email);
  if (p.orderId) {
    const row = db.prepare(`SELECT id, status FROM entitlements WHERE source = ? AND external_order_id = ?`)
      .get(p.source, p.orderId) as { id: string; status: string } | undefined;
    if (row) {
      if (row.status === 'active') return 'exists';
      db.prepare(`UPDATE entitlements SET status='active', updated_at=datetime('now') WHERE id=?`).run(row.id);
      return 'reactivated';
    }
  } else if (hasAccess(db, email)) {
    return 'exists';
  }
  db.prepare(`INSERT INTO entitlements (id, email, source, external_order_id, status, note) VALUES (?,?,?,?, 'active', ?)`)
    .run(newId(), email, p.source, p.orderId ?? null, p.note ?? null);
  return 'created';
}

export function revokeByOrder(db: DB, source: string, orderId: string, note: string): number {
  return db.prepare(`UPDATE entitlements SET status='revoked', note=?, updated_at=datetime('now') WHERE source=? AND external_order_id=?`)
    .run(note, source, orderId).changes;
}

export function revokeByEmail(db: DB, email: string, note: string): number {
  return db.prepare(`UPDATE entitlements SET status='revoked', note=?, updated_at=datetime('now') WHERE email=? AND status='active'`)
    .run(note, normalizeEmail(email)).changes;
}
