/**
 * Interfaz desacoplada de proveedores de pago.
 *
 * Cada proveedor sólo tiene que traducir su notificación (webhook) a un
 * PaymentEvent normalizado. La lógica de habilitar o revocar acceso vive en
 * un solo lugar (handlePaymentEvent), así cambiar de Impultienda a otro
 * proveedor (Mercado Pago, Stripe, Hotmart…) es agregar un adaptador.
 */
export type PaymentEventKind = 'approved' | 'refunded' | 'chargeback' | 'ignored';

export interface PaymentEvent {
  kind: PaymentEventKind;
  rawType: string | null;
  orderId: string | null;
  email: string | null;
  productIds: string[];
  isTest: boolean;
}

export interface VerificationResult {
  ok: boolean;
  /** Qué mecanismo validó la notificación (para diagnóstico, nunca contiene secretos). */
  method?: string;
  reason?: string;
}

export interface PaymentProvider {
  id: string;
  /** Verifica autenticidad con el cuerpo crudo y los encabezados. */
  verify(rawBody: string, headers: Record<string, string>): VerificationResult;
  /** Convierte el cuerpo ya verificado en un evento normalizado. */
  parse(body: unknown, headers: Record<string, string>): PaymentEvent;
}
