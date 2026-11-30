import type {
  PriceAlertDispatch,
  PriceAlertSubscription,
  Product,
} from '../types';
import { isValidNotifyEmail, normalizeNotifyEmail } from './restockNotifications';

export const PRICE_ALERTS_STORAGE_KEY = 'goplay_price_alerts_v1';

export interface LocalPriceAlert {
  id: string;
  productId: string;
  sku: string;
  email: string;
  targetPrice: number;
  priceAtSubscription: number;
  createdAt: string;
}

export interface SuggestedTargetOption {
  discountPct: number;
  targetPrice: number;
}

export function getEffectiveProductPrice(
  product: Pick<Product, 'sellingPrice' | 'discountPrice'>
): number {
  const selling = Number(product.sellingPrice);
  const discount =
    typeof product.discountPrice === 'number' && Number.isFinite(product.discountPrice)
      ? product.discountPrice
      : null;

  if (discount !== null && discount > 0 && discount < selling) {
    return Math.round(discount);
  }
  return Number.isFinite(selling) && selling > 0 ? Math.round(selling) : 0;
}

export function getSuggestedTargetPrices(currentPrice: number): SuggestedTargetOption[] {
  const price = Math.round(Number(currentPrice));
  if (!Number.isFinite(price) || price <= 2) return [];

  const percentages = [10, 15, 25];
  const seenPrices = new Set<number>();
  const suggestions: SuggestedTargetOption[] = [];

  for (const pct of percentages) {
    const raw = price * (1 - pct / 100);
    // Round down to nearest 10 BDT for prices >= 500 so target buttons look clean
    const rounded =
      price >= 500 ? Math.floor(raw / 10) * 10 : Math.floor(raw);
    if (rounded >= 1 && rounded < price && !seenPrices.has(rounded)) {
      seenPrices.add(rounded);
      suggestions.push({ discountPct: pct, targetPrice: rounded });
    }
  }

  return suggestions;
}

export function validatePriceAlertInput(
  emailRaw: string,
  targetPriceRaw: number | string,
  currentPrice: number
):
  | { valid: true; email: string; targetPrice: number }
  | { valid: false; error: string } {
  const email = normalizeNotifyEmail(emailRaw);
  if (!email) {
    return { valid: false, error: 'Please enter your email address.' };
  }
  if (!isValidNotifyEmail(email)) {
    return { valid: false, error: 'Please enter a valid email address (e.g., name@example.com).' };
  }

  const parsedTarget =
    typeof targetPriceRaw === 'string'
      ? Number(targetPriceRaw.replace(/,/g, '').trim())
      : Number(targetPriceRaw);

  if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
    return { valid: false, error: 'Please enter a valid target price greater than ৳0.' };
  }

  const targetPrice = Math.round(parsedTarget);
  const activePrice = Math.round(currentPrice);

  if (activePrice <= 1) {
    return { valid: false, error: 'Price alerts are not available for this item.' };
  }

  if (targetPrice >= activePrice) {
    return {
      valid: false,
      error: `Target price must be lower than the current price (৳${activePrice.toLocaleString()}).`,
    };
  }

  return { valid: true, email, targetPrice };
}

export type UpsertPriceAlertResult =
  | {
      ok: true;
      alreadySubscribed: boolean;
      updatedExisting: boolean;
      subscription: PriceAlertSubscription;
      subscriptions: PriceAlertSubscription[];
    }
  | {
      ok: false;
      error: string;
    };

export function upsertPriceAlertSubscription(
  existing: PriceAlertSubscription[],
  input: {
    product: Pick<Product, 'id' | 'name' | 'sku' | 'sellingPrice' | 'discountPrice'>;
    email: string;
    targetPrice: number | string;
  },
  nowIso: string = new Date().toISOString()
): UpsertPriceAlertResult {
  const currentPrice = getEffectiveProductPrice(input.product);
  const validation = validatePriceAlertInput(input.email, input.targetPrice, currentPrice);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  const { email, targetPrice } = validation;

  const existingIdx = existing.findIndex(
    (sub) =>
      sub.productId === input.product.id &&
      normalizeNotifyEmail(sub.email) === email &&
      sub.status === 'waiting'
  );

  if (existingIdx !== -1) {
    const prevSub = existing[existingIdx];
    if (prevSub.targetPrice === targetPrice) {
      return {
        ok: true,
        alreadySubscribed: true,
        updatedExisting: false,
        subscription: prevSub,
        subscriptions: existing,
      };
    }

    const updatedSub: PriceAlertSubscription = {
      ...prevSub,
      targetPrice,
      priceAtSubscription: currentPrice,
      updatedAt: nowIso,
    };
    const nextSubscriptions = existing.map((item, idx) =>
      idx === existingIdx ? updatedSub : item
    );
    return {
      ok: true,
      alreadySubscribed: false,
      updatedExisting: true,
      subscription: updatedSub,
      subscriptions: nextSubscriptions,
    };
  }

  const subscription: PriceAlertSubscription = {
    id: `pal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    productId: input.product.id,
    productName: input.product.name,
    sku: input.product.sku,
    email,
    targetPrice,
    priceAtSubscription: currentPrice,
    status: 'waiting',
    createdAt: nowIso,
  };

  return {
    ok: true,
    alreadySubscribed: false,
    updatedExisting: false,
    subscription,
    subscriptions: [subscription, ...existing],
  };
}

export function cancelPriceAlertSubscription(
  existing: PriceAlertSubscription[],
  input: {
    productId: string;
    subscriptionId?: string;
    email?: string;
  }
): { removed: boolean; subscriptions: PriceAlertSubscription[] } {
  const normalizedEmail = input.email ? normalizeNotifyEmail(input.email) : '';
  const next = existing.filter((sub) => {
    if (sub.productId !== input.productId) return true;
    if (input.subscriptionId && sub.id === input.subscriptionId) {
      if (!normalizedEmail || normalizeNotifyEmail(sub.email) === normalizedEmail) {
        return false;
      }
      return true;
    }
    if (!input.subscriptionId && normalizedEmail && sub.status === 'waiting') {
      return normalizeNotifyEmail(sub.email) !== normalizedEmail;
    }
    return true;
  });

  return {
    removed: next.length < existing.length,
    subscriptions: next,
  };
}

export function processPriceDropAutomation(
  subscriptions: PriceAlertSubscription[],
  productBefore: Pick<Product, 'id' | 'sellingPrice' | 'discountPrice'>,
  productAfter: Pick<Product, 'id' | 'name' | 'sku' | 'sellingPrice' | 'discountPrice'>,
  nowIso: string = new Date().toISOString()
): {
  subscriptions: PriceAlertSubscription[];
  dispatches: PriceAlertDispatch[];
} {
  const prevPrice = getEffectiveProductPrice(productBefore);
  const nextPrice = getEffectiveProductPrice(productAfter);

  if (nextPrice <= 0 || nextPrice >= prevPrice) {
    return { subscriptions, dispatches: [] };
  }

  const dispatches: PriceAlertDispatch[] = [];
  const savings = prevPrice - nextPrice;

  const nextSubscriptions = subscriptions.map((sub) => {
    if (sub.productId !== productAfter.id || sub.status !== 'waiting') {
      return sub;
    }
    if (nextPrice > sub.targetPrice) {
      return sub;
    }

    dispatches.push({
      id: `pdsp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      productId: productAfter.id,
      productName: productAfter.name,
      sku: productAfter.sku,
      recipientEmail: sub.email,
      previousPrice: prevPrice,
      newPrice: nextPrice,
      targetPrice: sub.targetPrice,
      subject: `Price Drop Alert: ${productAfter.name} (${productAfter.sku}) is now ৳${nextPrice.toLocaleString()}`,
      message: `Good news from GoPlay — ${productAfter.name} [${productAfter.sku}] dropped from ৳${prevPrice.toLocaleString()} to ৳${nextPrice.toLocaleString()} (saving ৳${savings.toLocaleString()}), meeting your ৳${sub.targetPrice.toLocaleString()} price alert threshold.`,
      sentAt: nowIso,
    });

    return {
      ...sub,
      status: 'notified' as const,
      notifiedAt: nowIso,
      triggeredPrice: nextPrice,
    };
  });

  return { subscriptions: nextSubscriptions, dispatches };
}

export function parseStoredPriceAlerts(raw: string | null): LocalPriceAlert[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: LocalPriceAlert[] = [];

    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<LocalPriceAlert>;
      if (
        typeof rec.productId !== 'string' ||
        typeof rec.email !== 'string' ||
        typeof rec.targetPrice !== 'number' ||
        !Number.isFinite(rec.targetPrice) ||
        rec.targetPrice <= 0
      ) {
        continue;
      }
      const productId = rec.productId.trim();
      const email = normalizeNotifyEmail(rec.email);
      if (!productId || !isValidNotifyEmail(email) || seen.has(productId)) continue;
      seen.add(productId);
      result.push({
        id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : `local-${productId}`,
        productId,
        sku: typeof rec.sku === 'string' ? rec.sku.trim() : '',
        email,
        targetPrice: Math.round(rec.targetPrice),
        priceAtSubscription:
          typeof rec.priceAtSubscription === 'number' && Number.isFinite(rec.priceAtSubscription)
            ? Math.round(rec.priceAtSubscription)
            : Math.round(rec.targetPrice),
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

export function upsertLocalPriceAlert(
  existing: LocalPriceAlert[],
  alert: LocalPriceAlert
): LocalPriceAlert[] {
  const email = normalizeNotifyEmail(alert.email);
  if (!alert.productId || !isValidNotifyEmail(email) || !Number.isFinite(alert.targetPrice) || alert.targetPrice <= 0) {
    return existing;
  }
  const filtered = existing.filter((a) => a.productId !== alert.productId);
  return [{ ...alert, email, targetPrice: Math.round(alert.targetPrice) }, ...filtered];
}

export function removeLocalPriceAlert(
  existing: LocalPriceAlert[],
  productId: string
): LocalPriceAlert[] {
  return existing.filter((a) => a.productId !== productId);
}
