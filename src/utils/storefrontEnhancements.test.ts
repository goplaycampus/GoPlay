import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_COUPONS, SEED_PRODUCTS } from '../data/catalog.ts';
import type { Product } from '../types.ts';
import {
  addProductToCartWithStockLimit,
  getEligiblePromoSuggestions,
  getLowStockAlertLabel,
  sanitizeB2BAdminUpdate,
  sanitizeHttpUrl,
  syncCartWithLiveCatalog,
  updateCartItemQuantityWithStockLimit,
  validateContactInput,
} from './storefrontEnhancements.ts';

function cloneSampleProduct(overrides: Partial<Product> = {}): Product {
  return {
    ...structuredClone(SEED_PRODUCTS[0]),
    ...overrides,
  };
}

test('addProductToCartWithStockLimit caps In Stock additions to stockQuantity across variants', () => {
  const limitedProd = cloneSampleProduct({
    id: 'prod-stock-2',
    name: 'Test Bat',
    stockQuantity: 2,
    availabilityStatus: 'In Stock',
    sizes: ['SH', 'LH'],
    colors: ['Black'],
  });

  const first = addProductToCartWithStockLimit([], limitedProd, 'SH', 'Black', 1);
  assert.equal(first.addedQty, 1);
  assert.equal(first.capped, false);

  const second = addProductToCartWithStockLimit(first.nextCart, limitedProd, 'LH', 'Black', 3);
  assert.equal(second.addedQty, 1);
  assert.equal(second.capped, true);
  assert.equal(
    second.nextCart.reduce((s, i) => s + i.quantity, 0),
    2
  );

  const third = addProductToCartWithStockLimit(second.nextCart, limitedProd, 'SH', 'Black', 1);
  assert.equal(third.addedQty, 0);
  assert.equal(third.capped, true);
  assert.ok(third.unavailableReason?.includes('Only 2 unit(s)'));
});

test('addProductToCartWithStockLimit blocks Out of Stock and Coming Soon items', () => {
  const oos = cloneSampleProduct({ availabilityStatus: 'Out of Stock', stockQuantity: 0 });
  const res = addProductToCartWithStockLimit([], oos, 'SH', 'Black', 1);
  assert.equal(res.addedQty, 0);
  assert.equal(res.nextCart.length, 0);
  assert.ok(res.unavailableReason?.includes('Out of Stock'));
});

test('updateCartItemQuantityWithStockLimit safely handles bounds, decrement removal, and stock cap', () => {
  const limitedProd = cloneSampleProduct({
    id: 'prod-cap-3',
    stockQuantity: 3,
    availabilityStatus: 'In Stock',
  });
  const initial = addProductToCartWithStockLimit([], limitedProd, 'SH', 'Black', 2).nextCart;

  // Out-of-bounds index is safe no-op
  const outOfBounds = updateCartItemQuantityWithStockLimit(initial, 9, 1, [limitedProd]);
  assert.equal(outOfBounds.nextCart.length, 1);
  assert.equal(outOfBounds.nextCart[0].quantity, 2);

  // Increment within stock
  const inc1 = updateCartItemQuantityWithStockLimit(initial, 0, 1, [limitedProd]);
  assert.equal(inc1.capped, false);
  assert.equal(inc1.nextCart[0].quantity, 3);

  // Increment beyond stock is capped
  const incOver = updateCartItemQuantityWithStockLimit(inc1.nextCart, 0, 1, [limitedProd]);
  assert.equal(incOver.capped, true);
  assert.equal(incOver.nextCart[0].quantity, 3);

  // Decrement to 0 removes line item
  const decToZero = updateCartItemQuantityWithStockLimit(inc1.nextCart, 0, -3, [limitedProd]);
  assert.equal(decToZero.nextCart.length, 0);
});

test('syncCartWithLiveCatalog updates changed prices and flags stock / OOS issues', () => {
  const prod = cloneSampleProduct({
    id: 'prod-sync-1',
    name: 'Sync Shoe',
    sellingPrice: 3000,
    discountPrice: undefined,
    stockQuantity: 2,
    availabilityStatus: 'In Stock',
  });

  const staleCart = [
    {
      productId: 'prod-sync-1',
      sku: prod.sku,
      name: prod.name,
      brand: prod.brand,
      image: prod.images[0],
      unitPrice: 3500,
      quantity: 4,
      selectedSize: 'EU 42',
      selectedColor: 'Black',
      availabilityStatus: 'In Stock' as const,
      deliveryEstimate: prod.deliveryEstimate,
    },
  ];

  const synced = syncCartWithLiveCatalog(staleCart, [prod]);
  assert.equal(synced.syncedItems[0].unitPrice, 3000);
  assert.equal(synced.hasBlockingStockIssue, true);
  assert.ok(synced.issues.some((i) => i.kind === 'price-updated'));
  assert.ok(synced.issues.some((i) => i.kind === 'exceeds-stock'));
});

test('getEligiblePromoSuggestions ranks highest live BDT savings first and computes unlock gap', () => {
  const lowSubtotal = getEligiblePromoSuggestions(1200, SEED_COUPONS);
  assert.equal(lowSubtotal.every((s) => !s.eligible), true);
  assert.equal(
    lowSubtotal.find((s) => s.coupon.code === 'GOPLAY100')?.amountToUnlock,
    300
  );

  const highSubtotal = getEligiblePromoSuggestions(4000, SEED_COUPONS);
  assert.equal(highSubtotal[0].coupon.code, 'GPKIT8');
  assert.equal(highSubtotal[0].eligible, true);
  assert.equal(highSubtotal[0].savingsBdt, 320);
});

test('sanitizeHttpUrl rejects javascript/data protocols and normalizes valid http/https links', () => {
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>'), undefined);
  assert.equal(sanitizeHttpUrl('not a url'), undefined);
  assert.equal(
    sanitizeHttpUrl('  https://www.yonex.com/astrox  '),
    'https://www.yonex.com/astrox'
  );
});

test('validateContactInput validates Bangladesh mobile, name, email, and message length', () => {
  const badPhone = validateContactInput({
    name: 'Rashed',
    phone: '12345',
    message: 'Need help picking bat handle size.',
  });
  assert.equal(badPhone.valid, false);

  const shortMsg = validateContactInput({
    name: 'Rashed',
    phone: '01711223344',
    message: 'Hi',
  });
  assert.equal(shortMsg.valid, false);

  const ok = validateContactInput({
    name: '  Rashed Karim  ',
    phone: '01711223344',
    email: 'Rashed@Example.COM',
    subject: 'Sizing enquiry',
    message: 'Checking Short Handle bat availability for Sylhet delivery.',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.cleaned?.email, 'rashed@example.com');
});

test('sanitizeB2BAdminUpdate allowlists strictly status, quotedTotalBdt, and internalNotes', () => {
  const sanitized = sanitizeB2BAdminUpdate({
    status: 'Quotation Sent',
    quotedTotalBdt: 48500.4,
    internalNotes: '  Prepared 20x academy kit quote  ',
    id: 'hacked-id',
    enquiryNumber: 'B2B-EVIL',
  });
  assert.deepEqual(sanitized, {
    status: 'Quotation Sent',
    quotedTotalBdt: 48500,
    internalNotes: 'Prepared 20x academy kit quote',
  });
});

test('getLowStockAlertLabel only flags authentic low-stock In Stock items (1..3 units)', () => {
  assert.equal(
    getLowStockAlertLabel(cloneSampleProduct({ availabilityStatus: 'In Stock', stockQuantity: 2 })),
    'Only 2 units left in ready stock'
  );
  assert.equal(
    getLowStockAlertLabel(cloneSampleProduct({ availabilityStatus: 'In Stock', stockQuantity: 6 })),
    null
  );
  assert.equal(
    getLowStockAlertLabel(cloneSampleProduct({ availabilityStatus: 'Pre-order', stockQuantity: 0 })),
    null
  );
});
