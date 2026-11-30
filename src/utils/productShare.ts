import type { Product } from '../types';

export function buildProductShareUrl(
  currentHref: string,
  product: Pick<Product, 'id'>
): string {
  const productId = product.id.trim();
  if (!productId) {
    return currentHref;
  }

  try {
    const parsed = new URL(currentHref);
    parsed.hash = '';
    parsed.searchParams.set('product', productId);
    return parsed.toString();
  } catch {
    const base = currentHref.split('#')[0].split('?')[0] || '/';
    return `${base}?product=${encodeURIComponent(productId)}`;
  }
}

export function buildUrlWithoutSharedProduct(currentHref: string): string {
  try {
    const parsed = new URL(currentHref);
    parsed.searchParams.delete('product');
    return parsed.toString();
  } catch {
    return currentHref;
  }
}

export function extractSharedProductKey(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const value = params.get('product')?.trim() || '';
    return value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

export function findProductByShareKey<T extends Pick<Product, 'id' | 'sku'>>(
  products: T[],
  key: string | null
): T | undefined {
  if (!key) return undefined;
  const trimmed = key.trim();
  if (!trimmed) return undefined;

  const byId = products.find((p) => p.id === trimmed);
  if (byId) return byId;

  const normalized = trimmed.toLowerCase();
  return products.find((p) => p.sku.toLowerCase() === normalized);
}
