// Change the currency label to whatever your campus uses.
export const CURRENCY = 'MAD';

export const SCHOOL_EMAIL_DOMAIN = (process.env.EXPO_PUBLIC_SCHOOL_EMAIL_DOMAIN ?? '')
  .trim()
  .toLowerCase();

export const CATEGORIES = [
  { value: 'books', label: 'Books', icon: 'book-outline' },
  { value: 'electronics', label: 'Electronics', icon: 'phone-portrait-outline' },
  { value: 'furniture', label: 'Furniture', icon: 'bed-outline' },
  { value: 'clothing', label: 'Clothing', icon: 'shirt-outline' },
  { value: 'sports', label: 'Sports', icon: 'football-outline' },
  { value: 'other', label: 'Other', icon: 'pricetag-outline' },
] as const;

export const CONDITIONS = [
  { value: 'new', label: 'New' },
  { value: 'like_new', label: 'Like new' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
] as const;

export const MAX_IMAGES = 5;
export const PAGE_SIZE = 20;
export const IMAGE_BUCKET = 'listing-images';

export function formatPrice(price: number | string) {
  const n = Number(price);
  if (n === 0) return 'Free';
  return `${n.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${CURRENCY}`;
}

export function labelFor(
  list: readonly { value: string; label: string }[],
  value: string,
) {
  return list.find((i) => i.value === value)?.label ?? value;
}
