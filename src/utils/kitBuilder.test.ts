import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_PRODUCTS } from '../data/catalog.ts';
import {
  buildKitBundleSummary,
  KIT_BUNDLE_COUPON_CODE,
  KIT_PRESETS,
} from './kitBuilder.ts';

test('every kit preset resolves 3 purchasable slots cleanly from catalog', () => {
  for (const preset of KIT_PRESETS) {
    const summary = buildKitBundleSummary(preset.id, SEED_PRODUCTS);
    assert.equal(summary.slots.length, 3);
    assert.equal(summary.selectedProducts.length, 3);
    assert.equal(summary.allOrderable, true);
    assert.ok(summary.regularSubtotal > 0);
  }
});

test('buildKitBundleSummary applies 8% discount when 3-piece kit meets minimum subtotal', () => {
  const summary = buildKitBundleSummary('cricket', SEED_PRODUCTS);
  assert.equal(KIT_BUNDLE_COUPON_CODE, 'GPKIT8');
  assert.equal(summary.bundleEligible, true);
  assert.equal(summary.discountAmount, Math.round(summary.regularSubtotal * 0.08));
  assert.equal(summary.bundleTotal, summary.regularSubtotal - summary.discountAmount);
});

test('buildKitBundleSummary respects custom slot selection overrides and recalculates totals', () => {
  const base = buildKitBundleSummary('cricket', SEED_PRODUCTS);
  const custom = buildKitBundleSummary('cricket', SEED_PRODUCTS, {
    primary: 'prod-05',
    protection: 'prod-06',
  });

  assert.equal(custom.slots[0].selectedProduct?.id, 'prod-05');
  assert.equal(custom.slots[1].selectedProduct?.id, 'prod-06');
  assert.ok(custom.regularSubtotal > base.regularSubtotal);
  assert.equal(custom.bundleTotal, custom.regularSubtotal - custom.discountAmount);
});
