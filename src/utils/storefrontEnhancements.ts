import type { B2BEnquiry, CartItem, Coupon, Product } from '../types';
import { calculateDiscountPct, validateBangladeshPhone } from './commerce';

export const MAX_PREORDER_LINE_QTY = 99;

export function getMaxCartQuantityForProduct(product: Product | undefined): number {
  if (!product) return 0;
  if (product.availabilityStatus === 'Out of Stock' || product.availabilityStatus === 'Coming Soon') {
    return 0;
  }
  if (product.availabilityStatus === 'Pre-order') {
    return MAX_PREORDER_LINE_QTY;
  }
  return Math.max(0, Math.floor(product.stockQuantity));
}

export interface AddToCartResult {
  nextCart: CartItem[];
  addedQty: number;
  capped: boolean;
  unavailableReason?: string;
}

export function addProductToCartWithStockLimit(
  cart: CartItem[],
  product: Product,
  size?: string,
  color?: string,
  requestedQty = 1
): AddToCartResult {
  if (product.availabilityStatus === 'Out of Stock' || product.availabilityStatus === 'Coming Soon') {
    return {
      nextCart: cart,
      addedQty: 0,
      capped: true,
      unavailableReason: `${product.name} is currently ${product.availabilityStatus}.`,
    };
  }

  const maxAllowedForProduct = getMaxCartQuantityForProduct(product);
  const existingTotalForProduct = cart
    .filter((i) => i.productId === product.id)
    .reduce((sum, i) => sum + i.quantity, 0);

  const remainingCapacity =
    product.availabilityStatus === 'In Stock'
      ? Math.max(0, maxAllowedForProduct - existingTotalForProduct)
      : MAX_PREORDER_LINE_QTY;

  const cleanRequested = Math.max(1, Math.floor(Number.isFinite(requestedQty) ? requestedQty : 1));
  if (remainingCapacity <= 0) {
    return {
      nextCart: cart,
      addedQty: 0,
      capped: true,
      unavailableReason:
        product.availabilityStatus === 'In Stock'
          ? `Only ${maxAllowedForProduct} unit(s) available in ready stock for ${product.name}.`
          : `Maximum quantity reached for ${product.name}.`,
    };
  }

  const qtyToAdd = Math.min(cleanRequested, remainingCapacity);
  const capped = qtyToAdd < cleanRequested;
  const chosenSize = size || product.sizes[0] || 'Standard';
  const chosenColor = color || product.colors[0] || 'Default';
  const unitPrice = product.discountPrice ?? product.sellingPrice;

  const nextCart = [...cart];
  const idx = nextCart.findIndex(
    (i) =>
      i.productId === product.id &&
      i.selectedSize === chosenSize &&
      i.selectedColor === chosenColor
  );

  if (idx !== -1) {
    nextCart[idx] = {
      ...nextCart[idx],
      unitPrice,
      availabilityStatus: product.availabilityStatus,
      deliveryEstimate: product.deliveryEstimate,
      quantity: nextCart[idx].quantity + qtyToAdd,
    };
  } else {
    nextCart.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      brand: product.brand,
      image: product.images[0] || '',
      unitPrice,
      quantity: qtyToAdd,
      selectedSize: chosenSize,
      selectedColor: chosenColor,
      availabilityStatus: product.availabilityStatus,
      deliveryEstimate: product.deliveryEstimate,
    });
  }

  return {
    nextCart,
    addedQty: qtyToAdd,
    capped,
  };
}

export interface UpdateCartQtyResult {
  nextCart: CartItem[];
  capped: boolean;
  maxAllowed?: number;
}

export function updateCartItemQuantityWithStockLimit(
  cart: CartItem[],
  index: number,
  delta: number,
  products: Product[]
): UpdateCartQtyResult {
  if (index < 0 || index >= cart.length || !Number.isFinite(delta)) {
    return { nextCart: cart, capped: false };
  }

  const target = cart[index];
  const rawNextQty = target.quantity + Math.trunc(delta);
  if (rawNextQty <= 0) {
    return {
      nextCart: cart.filter((_, i) => i !== index),
      capped: false,
    };
  }

  const liveProduct = products.find((p) => p.id === target.productId);
  if (liveProduct && liveProduct.availabilityStatus === 'In Stock') {
    const otherVariantsQty = cart
      .filter((i, iIdx) => iIdx !== index && i.productId === target.productId)
      .reduce((sum, i) => sum + i.quantity, 0);
    const maxForThisLine = Math.max(0, Math.floor(liveProduct.stockQuantity) - otherVariantsQty);
    if (rawNextQty > maxForThisLine) {
      const clampedQty = Math.max(target.quantity, maxForThisLine);
      if (clampedQty === 0) {
        return {
          nextCart: cart.filter((_, i) => i !== index),
          capped: true,
          maxAllowed: liveProduct.stockQuantity,
        };
      }
      const nextCart = [...cart];
      nextCart[index] = {
        ...target,
        quantity: clampedQty,
        unitPrice: liveProduct.discountPrice ?? liveProduct.sellingPrice,
        availabilityStatus: liveProduct.availabilityStatus,
        deliveryEstimate: liveProduct.deliveryEstimate,
      };
      return {
        nextCart,
        capped: true,
        maxAllowed: liveProduct.stockQuantity,
      };
    }
  } else if (liveProduct && liveProduct.availabilityStatus === 'Pre-order' && rawNextQty > MAX_PREORDER_LINE_QTY) {
    const nextCart = [...cart];
    nextCart[index] = { ...target, quantity: MAX_PREORDER_LINE_QTY };
    return { nextCart, capped: true, maxAllowed: MAX_PREORDER_LINE_QTY };
  }

  const nextCart = [...cart];
  nextCart[index] = {
    ...target,
    quantity: rawNextQty,
    ...(liveProduct
      ? {
          unitPrice: liveProduct.discountPrice ?? liveProduct.sellingPrice,
          availabilityStatus: liveProduct.availabilityStatus,
          deliveryEstimate: liveProduct.deliveryEstimate,
        }
      : {}),
  };
  return { nextCart, capped: false };
}

export interface CartInventoryIssue {
  productId: string;
  productName: string;
  kind: 'out-of-stock' | 'exceeds-stock' | 'price-updated';
  message: string;
}

export function syncCartWithLiveCatalog(
  cart: CartItem[],
  products: Product[]
): {
  syncedItems: CartItem[];
  issues: CartInventoryIssue[];
  hasBlockingStockIssue: boolean;
} {
  if (products.length === 0) {
    return { syncedItems: cart, issues: [], hasBlockingStockIssue: false };
  }

  const byId = new Map(products.map((p) => [p.id, p]));
  const totalRequestedById = new Map<string, number>();
  for (const item of cart) {
    totalRequestedById.set(item.productId, (totalRequestedById.get(item.productId) ?? 0) + item.quantity);
  }

  const issues: CartInventoryIssue[] = [];
  const seenIssueKeys = new Set<string>();
  let hasBlockingStockIssue = false;

  const syncedItems = cart.map((item) => {
    const live = byId.get(item.productId);
    if (!live) return item;

    const livePrice = live.discountPrice ?? live.sellingPrice;
    if (livePrice !== item.unitPrice) {
      const key = `price:${live.id}`;
      if (!seenIssueKeys.has(key)) {
        seenIssueKeys.add(key);
        issues.push({
          productId: live.id,
          productName: live.name,
          kind: 'price-updated',
          message: `${live.name} price updated to ৳${livePrice.toLocaleString('en-US')}.`,
        });
      }
    }

    if (live.availabilityStatus === 'Out of Stock' || live.availabilityStatus === 'Coming Soon') {
      hasBlockingStockIssue = true;
      const key = `oos:${live.id}`;
      if (!seenIssueKeys.has(key)) {
        seenIssueKeys.add(key);
        issues.push({
          productId: live.id,
          productName: live.name,
          kind: 'out-of-stock',
          message: `${live.name} is now ${live.availabilityStatus} — remove it from your bag before checkout.`,
        });
      }
    } else if (live.availabilityStatus === 'In Stock') {
      const totalRequested = totalRequestedById.get(live.id) ?? item.quantity;
      if (totalRequested > live.stockQuantity) {
        hasBlockingStockIssue = true;
        const key = `stock:${live.id}`;
        if (!seenIssueKeys.has(key)) {
          seenIssueKeys.add(key);
          issues.push({
            productId: live.id,
            productName: live.name,
            kind: 'exceeds-stock',
            message: `${live.name}: requested ${totalRequested}, only ${live.stockQuantity} in ready stock.`,
          });
        }
      }
    }

    return {
      ...item,
      name: live.name,
      image: live.images[0] || item.image,
      unitPrice: livePrice,
      availabilityStatus: live.availabilityStatus,
      deliveryEstimate: live.deliveryEstimate,
    };
  });

  return { syncedItems, issues, hasBlockingStockIssue };
}

export interface PromoSuggestion {
  coupon: Coupon;
  eligible: boolean;
  savingsBdt: number;
  amountToUnlock: number;
}

export function getEligiblePromoSuggestions(
  subtotal: number,
  coupons: Coupon[]
): PromoSuggestion[] {
  const cleanSubtotal = Math.max(0, Math.round(Number.isFinite(subtotal) ? subtotal : 0));
  return coupons
    .filter((c) => c.active)
    .map((coupon) => {
      const eligible = cleanSubtotal >= coupon.minOrderAmount && cleanSubtotal > 0;
      const savingsBdt = eligible
        ? coupon.discountType === 'percent'
          ? Math.round((cleanSubtotal * coupon.value) / 100)
          : Math.min(cleanSubtotal, coupon.value)
        : 0;
      const amountToUnlock = Math.max(0, coupon.minOrderAmount - cleanSubtotal);
      return {
        coupon,
        eligible,
        savingsBdt,
        amountToUnlock,
      };
    })
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      if (b.savingsBdt !== a.savingsBdt) return b.savingsBdt - a.savingsBdt;
      return a.amountToUnlock - b.amountToUnlock;
    });
}

export function sanitizeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export interface ContactInputValidationResult {
  valid: boolean;
  error?: string;
  cleaned?: {
    name: string;
    phone: string;
    email?: string;
    subject?: string;
    message: string;
  };
}

export function validateContactInput(input: {
  name?: string;
  phone?: string;
  email?: string;
  subject?: string;
  message?: string;
}): ContactInputValidationResult {
  const name = String(input.name || '').trim();
  const phone = String(input.phone || '').trim();
  const email = String(input.email || '').trim().toLowerCase();
  const subject = String(input.subject || '').trim();
  const message = String(input.message || '').trim();

  if (name.length < 2) {
    return { valid: false, error: 'Please enter your name (at least 2 characters).' };
  }
  if (!validateBangladeshPhone(phone)) {
    return {
      valid: false,
      error: 'Please enter a valid 11-digit Bangladesh mobile number (e.g. 01711223344).',
    };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { valid: false, error: 'Please enter a valid email address or leave email blank.' };
  }
  if (message.length < 10) {
    return {
      valid: false,
      error: 'Please enter at least 10 characters describing how we can help.',
    };
  }

  return {
    valid: true,
    cleaned: {
      name: name.slice(0, 120),
      phone,
      email: email || undefined,
      subject: subject ? subject.slice(0, 120) : undefined,
      message: message.slice(0, 2000),
    },
  };
}

const VALID_B2B_STATUSES: ReadonlySet<B2BEnquiry['status']> = new Set([
  'New',
  'Reviewing',
  'Quotation Sent',
  'Confirmed',
  'Closed',
]);

export function sanitizeB2BAdminUpdate(
  rawBody: unknown
): Partial<Pick<B2BEnquiry, 'status' | 'quotedTotalBdt' | 'internalNotes'>> {
  if (!rawBody || typeof rawBody !== 'object') return {};
  const body = rawBody as Record<string, unknown>;
  const updates: Partial<Pick<B2BEnquiry, 'status' | 'quotedTotalBdt' | 'internalNotes'>> = {};

  if (typeof body.status === 'string' && VALID_B2B_STATUSES.has(body.status as B2BEnquiry['status'])) {
    updates.status = body.status as B2BEnquiry['status'];
  }
  if (body.quotedTotalBdt !== undefined) {
    const num = Number(body.quotedTotalBdt);
    if (Number.isFinite(num) && num >= 0) {
      updates.quotedTotalBdt = Math.round(num);
    }
  }
  if (typeof body.internalNotes === 'string') {
    updates.internalNotes = body.internalNotes.trim().slice(0, 1000);
  }
  return updates;
}

export function getLowStockAlertLabel(product: Product): string | null {
  if (product.availabilityStatus !== 'In Stock') return null;
  if (product.stockQuantity > 0 && product.stockQuantity <= 3) {
    return product.stockQuantity === 1
      ? 'Only 1 unit left in ready stock'
      : `Only ${product.stockQuantity} units left in ready stock`;
  }
  return null;
}

export function computeProductEffectiveDiscount(product: Product): number {
  return calculateDiscountPct(product.sellingPrice, product.discountPrice);
}
