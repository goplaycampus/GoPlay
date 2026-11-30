import type {
  Product,
  RestockNotificationDispatch,
  RestockNotificationSubscription,
} from '../types';

export const RESTOCK_ALERTS_STORAGE_KEY = 'goplay_restock_alerts_v1';

export interface LocalRestockAlert {
  productId: string;
  sku: string;
  email: string;
  createdAt: string;
}

export function normalizeNotifyEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidNotifyEmail(raw: string): boolean {
  const normalized = normalizeNotifyEmail(raw);
  if (!normalized || normalized.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized);
}

export function isProductOutOfStockForNotify(
  product: Pick<Product, 'availabilityStatus' | 'stockQuantity'>
): boolean {
  if (product.availabilityStatus === 'Out of Stock' || product.availabilityStatus === 'Coming Soon') {
    return true;
  }
  if (product.availabilityStatus === 'In Stock' && product.stockQuantity <= 0) {
    return true;
  }
  return false;
}

export function isProductAvailableForPurchase(
  product: Pick<Product, 'availabilityStatus' | 'stockQuantity'>
): boolean {
  if (product.availabilityStatus === 'Pre-order') return true;
  if (product.availabilityStatus === 'In Stock' && product.stockQuantity > 0) return true;
  return false;
}

export type RestockSubscribeResult =
  | {
      ok: true;
      alreadySubscribed: boolean;
      subscription: RestockNotificationSubscription;
      subscriptions: RestockNotificationSubscription[];
    }
  | {
      ok: false;
      error: string;
    };

export function upsertRestockSubscription(
  existing: RestockNotificationSubscription[],
  input: {
    product: Pick<Product, 'id' | 'name' | 'sku' | 'availabilityStatus' | 'stockQuantity'>;
    email: string;
    selectedSize?: string;
    selectedColor?: string;
  },
  nowIso: string = new Date().toISOString()
): RestockSubscribeResult {
  if (!isProductOutOfStockForNotify(input.product)) {
    return {
      ok: false,
      error: `${input.product.name} is already available to order.`,
    };
  }

  const email = normalizeNotifyEmail(input.email);
  if (!email) {
    return { ok: false, error: 'Please enter your email address.' };
  }
  if (!isValidNotifyEmail(email)) {
    return { ok: false, error: 'Please enter a valid email address (e.g., name@example.com).' };
  }

  const existingWaiting = existing.find(
    (sub) =>
      sub.productId === input.product.id &&
      normalizeNotifyEmail(sub.email) === email &&
      sub.status === 'waiting'
  );

  if (existingWaiting) {
    return {
      ok: true,
      alreadySubscribed: true,
      subscription: existingWaiting,
      subscriptions: existing,
    };
  }

  const subscription: RestockNotificationSubscription = {
    id: `rstk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    productId: input.product.id,
    productName: input.product.name,
    sku: input.product.sku,
    email,
    selectedSize: input.selectedSize ? String(input.selectedSize).trim() : undefined,
    selectedColor: input.selectedColor ? String(input.selectedColor).trim() : undefined,
    status: 'waiting',
    createdAt: nowIso,
  };

  return {
    ok: true,
    alreadySubscribed: false,
    subscription,
    subscriptions: [subscription, ...existing],
  };
}

export function processRestockAutomation(
  subscriptions: RestockNotificationSubscription[],
  productBefore: Pick<Product, 'id' | 'availabilityStatus' | 'stockQuantity'>,
  productAfter: Pick<Product, 'id' | 'name' | 'sku' | 'availabilityStatus' | 'stockQuantity'>,
  nowIso: string = new Date().toISOString()
): {
  subscriptions: RestockNotificationSubscription[];
  dispatches: RestockNotificationDispatch[];
} {
  const wasUnavailable = isProductOutOfStockForNotify(productBefore);
  const isNowAvailable = isProductAvailableForPurchase(productAfter);

  if (!wasUnavailable || !isNowAvailable) {
    return { subscriptions, dispatches: [] };
  }

  const dispatches: RestockNotificationDispatch[] = [];
  const nextSubscriptions = subscriptions.map((sub) => {
    if (sub.productId !== productAfter.id || sub.status !== 'waiting') {
      return sub;
    }
    const specNote = sub.selectedSize && sub.selectedSize !== 'Standard' ? ` (${sub.selectedSize})` : '';
    const stockNote =
      productAfter.availabilityStatus === 'Pre-order'
        ? 'is now open for pre-order'
        : `is back in stock (${productAfter.stockQuantity} unit${productAfter.stockQuantity === 1 ? '' : 's'} ready for dispatch)`;

    dispatches.push({
      id: `dsp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      productId: productAfter.id,
      productName: productAfter.name,
      sku: productAfter.sku,
      recipientEmail: sub.email,
      subject: `Back in Stock: ${productAfter.name} (${productAfter.sku})`,
      message: `Good news from GoPlay — ${productAfter.name}${specNote} [${productAfter.sku}] ${stockNote}.`,
      sentAt: nowIso,
    });

    return {
      ...sub,
      status: 'notified' as const,
      notifiedAt: nowIso,
    };
  });

  return { subscriptions: nextSubscriptions, dispatches };
}

export function parseStoredRestockAlerts(raw: string | null): LocalRestockAlert[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: LocalRestockAlert[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<LocalRestockAlert>;
      if (typeof rec.productId !== 'string' || typeof rec.email !== 'string') continue;
      const productId = rec.productId.trim();
      const email = normalizeNotifyEmail(rec.email);
      if (!productId || !isValidNotifyEmail(email) || seen.has(productId)) continue;
      seen.add(productId);
      result.push({
        productId,
        sku: typeof rec.sku === 'string' ? rec.sku.trim() : '',
        email,
        createdAt:
          typeof rec.createdAt === 'string' && rec.createdAt.trim()
            ? rec.createdAt
            : new Date().toISOString(),
      });
    }
    return result;
  } catch {
    return [];
  }
}

export function upsertLocalRestockAlert(
  existing: LocalRestockAlert[],
  alert: LocalRestockAlert
): LocalRestockAlert[] {
  const email = normalizeNotifyEmail(alert.email);
  if (!alert.productId || !isValidNotifyEmail(email)) return existing;
  const filtered = existing.filter((a) => a.productId !== alert.productId);
  return [{ ...alert, email }, ...filtered];
}

export function removeLocalRestockAlert(
  existing: LocalRestockAlert[],
  productId: string
): LocalRestockAlert[] {
  return existing.filter((a) => a.productId !== productId);
}
