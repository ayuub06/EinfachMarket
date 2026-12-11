import type { IconName } from '@/components/ui';
import type { ThemeColors } from '@/constants/theme';
import type { OrderStatus } from '@/lib/types';

export const ORDER_STATUS: Record<
  OrderStatus,
  { label: string; buyerText: string; sellerText: string; icon: IconName }
> = {
  pending: {
    label: 'Requested',
    buyerText: 'Waiting for the seller to accept your request.',
    sellerText: 'A buyer wants this item. Accept or decline the request.',
    icon: 'time-outline',
  },
  accepted: {
    label: 'Accepted',
    buyerText: 'Arrange the meet-up in chat. Confirm here once you have the item.',
    sellerText: 'Arrange the meet-up in chat. The buyer confirms once they have the item.',
    icon: 'people-outline',
  },
  completed: {
    label: 'Completed',
    buyerText: 'You received the item. Enjoy it!',
    sellerText: 'The buyer confirmed the hand-over. The item is marked as sold.',
    icon: 'checkmark-circle-outline',
  },
  declined: {
    label: 'Declined',
    buyerText: 'The seller declined this request.',
    sellerText: 'You declined this request.',
    icon: 'close-circle-outline',
  },
  cancelled: {
    label: 'Cancelled',
    buyerText: 'This order was cancelled.',
    sellerText: 'This order was cancelled.',
    icon: 'ban-outline',
  },
};

export function orderStatusColor(status: OrderStatus, colors: ThemeColors) {
  switch (status) {
    case 'pending':
      return colors.accent;
    case 'accepted':
      return colors.primary;
    case 'completed':
      return colors.success;
    case 'declined':
      return colors.danger;
    default:
      return colors.muted;
  }
}

/** Position on the Requested > Accepted > Completed track, or -1 if the order ended early. */
export function orderStep(status: OrderStatus) {
  if (status === 'pending') return 0;
  if (status === 'accepted') return 1;
  if (status === 'completed') return 2;
  return -1;
}
