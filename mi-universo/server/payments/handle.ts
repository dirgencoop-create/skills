/** Aplica un evento de pago normalizado: habilita o revoca acceso. Idempotente por número de orden. */
import type { DB } from '../db';
import { grantAccess, revokeByOrder } from '../access';
import type { PaymentEvent } from './provider';

export interface HandleOptions {
  productIds: string[];
  acceptTestEvents: boolean;
}

export async function handlePaymentEvent(db: DB, source: string, ev: PaymentEvent, opts: HandleOptions): Promise<string> {
  if (ev.kind === 'ignored') return `ignored:${ev.rawType ?? 'unknown'}`;
  if (ev.isTest && !opts.acceptTestEvents) return 'test-event-recorded-not-applied';
  if (!ev.orderId) return 'error:missing-order-id';

  if (ev.kind === 'approved') {
    if (!ev.email) return 'error:missing-email';
    if (opts.productIds.length && !ev.productIds.some((p) => opts.productIds.includes(p))) {
      return 'ignored:other-product';
    }
    return `granted:${await grantAccess(db, { email: ev.email, source, orderId: ev.orderId })}`;
  }
  const n = await revokeByOrder(db, source, ev.orderId, ev.kind);
  return `revoked:${n}`;
}
