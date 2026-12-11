import type { IconName } from '@/components/ui';
import type { PaymentMethod } from '@/lib/types';

/**
 * PAYMENT PROVIDER PLUG-IN POINT
 *
 * Today the app supports paying the seller in person. Card payment is shown in
 * the checkout as "coming soon".
 *
 * When you have a payment provider account:
 *   1. Create a Supabase Edge Function that asks the provider for a payment
 *      session for an order (the secret key must stay on the server).
 *   2. Implement startCardPayment() below: call that function, then open the
 *      provider's own payment page or payment sheet with what it returns.
 *   3. Have the provider's webhook mark the order as paid in the database.
 *   4. Set CARD_PAYMENTS_ENABLED to true, and allow 'card' in the create_order
 *      database function.
 *
 * Never build your own card-number fields: card details must only be typed into
 * the provider's page or SDK, so they never pass through this app or its database.
 */
export const CARD_PAYMENTS_ENABLED = false;

/** Shown in the checkout total. Set this when the provider's fee is known. */
export const SERVICE_FEE = 0;

export const PAYMENT_METHODS: {
  value: PaymentMethod;
  label: string;
  description: string;
  icon: IconName;
  enabled: boolean;
}[] = [
  {
    value: 'cash',
    label: 'Pay at meet-up',
    description: 'Pay the seller in person when you collect the item.',
    icon: 'cash-outline',
    enabled: true,
  },
  {
    value: 'card',
    label: 'Card',
    description: 'Secure online payment. Coming soon.',
    icon: 'card-outline',
    enabled: CARD_PAYMENTS_ENABLED,
  },
];

export async function startCardPayment(_orderId: string): Promise<void> {
  throw new Error('Card payments are not connected yet.');
}
