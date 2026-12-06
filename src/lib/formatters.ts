export function formatBDT(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `৳${safe.toLocaleString('en-US')}`;
}

export function formatDateTime(timestamp: number): string {
  if (!timestamp) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function formatShortDate(timestamp: number): string {
  if (!timestamp) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export function sanitizeExternalUrl(url?: string): string {
  if (!url) return '#';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return '#';
}

export function getEffectivePrice(price: number, discountPrice?: number): number {
  if (
    typeof discountPrice === 'number' &&
    discountPrice > 0 &&
    discountPrice < price
  ) {
    return discountPrice;
  }
  return price;
}

export function getDiscountPercent(price: number, discountPrice?: number): number {
  if (
    typeof discountPrice === 'number' &&
    discountPrice > 0 &&
    discountPrice < price &&
    price > 0
  ) {
    return Math.round(((price - discountPrice) / price) * 100);
  }
  return 0;
}
