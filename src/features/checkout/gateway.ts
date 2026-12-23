import type { PaymentSession } from './types';

/**
 * The one place that knows a payment gateway (FRONTEND_STRUCTURE.md §7.1, "Gateway modal /
 * redirect"). Which gateway the shop uses is not decided (PROJECT_CONTEXT OQ-06), and the API
 * runs its test provider until then. A test payment cannot be completed from a browser — the
 * proof of payment is signed with a secret only a real gateway (or the server) holds — so today
 * every session is answered with `unavailable` and the order waits unpaid.
 *
 * Adding the chosen gateway means: load its script here, open it with `session.clientPayload`,
 * and resolve with what it returns. Nothing else in the storefront changes.
 */
export type GatewayOutcome =
  | {
      kind: 'completed';
      providerOrderId: string;
      providerPaymentId: string;
      providerSignature: string;
    }
  | { kind: 'dismissed' }
  | { kind: 'unavailable' };

export function openGateway(session: PaymentSession): Promise<GatewayOutcome> {
  void session;
  return Promise.resolve({ kind: 'unavailable' });
}
