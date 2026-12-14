import { API_URL, ApiError, apiFetch } from '@/lib/api';

export interface TryOnStatus {
  configured: boolean;
  dailyLimit: number;
  remainingToday: number;
}

export interface TryOnRenderItem {
  productId: string;
  color?: string;
}

export type TryOnErrorKey = 'unavailable' | 'dailyLimit' | 'busy' | 'product' | 'failed' | 'disabled';

const ERROR_KEYS: Record<string, TryOnErrorKey> = {
  TRYON_NOT_CONFIGURED: 'unavailable',
  TRYON_PROVIDER_QUOTA: 'unavailable',
  TRYON_DAILY_LIMIT: 'dailyLimit',
  TRYON_BUSY: 'busy',
  TRYON_PRODUCT_UNAVAILABLE: 'product',
  TRYON_DISABLED: 'disabled',
};

export function tryOnErrorKey(error: unknown): TryOnErrorKey {
  if (error instanceof ApiError) return ERROR_KEYS[error.message] ?? 'failed';
  return 'failed';
}

/** Stored renders come back as `/uploads/…` (local disk) or a full bucket URL. */
export function absoluteImageUrl(url: string): string {
  return url.startsWith('/') ? `${API_URL}${url}` : url;
}

export function fetchTryOnStatus() {
  return apiFetch<TryOnStatus>('/try-on/status', { auth: true });
}

export function renderTryOn(items: TryOnRenderItem[]) {
  return apiFetch<{ imageUrl: string; cached: boolean }>('/try-on/render', {
    method: 'POST',
    auth: true,
    body: JSON.stringify({ items }),
  });
}
