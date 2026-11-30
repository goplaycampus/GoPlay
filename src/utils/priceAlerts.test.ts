import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cancelPriceAlertSubscription,
  getEffectiveProductPrice,
  getSuggestedTargetPrices,
  parseStoredPriceAlerts,
  processPriceDropAutomation,
  removeLocalPriceAlert,
  upsertLocalPriceAlert,
  upsertPriceAlertSubscription,
  validatePriceAlertInput,
} from './priceAlerts';

const SAMPLE_BAT = {
  id: 'prod-1',
  name: 'SG Scorer Classic Kashmir Willow Cricket Bat',
  sku: 'GPL-CRI-BAT-001',
  sellingPrice: 4200,
  discountPrice: 3780,
};

test('getEffectiveProductPrice uses active discountPrice when valid and lower than sellingPrice', () => {
  assert.equal(getEffectiveProductPrice({ sellingPrice: 4200, discountPrice: 3780 }), 3780);
  assert.equal(getEffectiveProductPrice({ sellingPrice: 4200, discountPrice: undefined }), 4200);
  assert.equal(getEffectiveProductPrice({ sellingPrice: 4200, discountPrice: 4500 }), 4200);
});

test('getSuggestedTargetPrices generates ascending/clean lower price presets', () => {
  const suggestions = getSuggestedTargetPrices(3780);
  assert.equal(suggestions.length, 3);
  for (const s of suggestions) {
    assert.ok(s.targetPrice > 0 && s.targetPrice < 3780);
  }
  assert.ok(suggestions[0].targetPrice > suggestions[1].targetPrice);
  assert.ok(suggestions[1].targetPrice > suggestions[2].targetPrice);
});

test('validatePriceAlertInput enforces valid email and target strictly lower than current price', () => {
  assert.equal(validatePriceAlertInput('', 3000, 3780).valid, false);
  assert.equal(validatePriceAlertInput('not-an-email', 3000, 3780).valid, false);
  assert.equal(validatePriceAlertInput('user@example.com', 0, 3780).valid, false);
  assert.equal(validatePriceAlertInput('user@example.com', -500, 3780).valid, false);
  assert.equal(validatePriceAlertInput('user@example.com', 3780, 3780).valid, false);
  assert.equal(validatePriceAlertInput('user@example.com', 4100, 3780).valid, false);

  const ok = validatePriceAlertInput(' Athlete@Example.com ', '3,200', 3780);
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.email, 'athlete@example.com');
    assert.equal(ok.targetPrice, 3200);
  }
});

test('upsertPriceAlertSubscription creates, deduplicates, and updates target prices per product and email', () => {
  const first = upsertPriceAlertSubscription(
    [],
    { product: SAMPLE_BAT, email: 'Buyer@Example.com', targetPrice: 3200 },
    '2026-11-27T10:00:00Z'
  );
  assert.equal(first.ok, true);
  if (!first.ok) return;

  assert.equal(first.alreadySubscribed, false);
  assert.equal(first.updatedExisting, false);
  assert.equal(first.subscription.targetPrice, 3200);
  assert.equal(first.subscription.priceAtSubscription, 3780);
  assert.equal(first.subscription.email, 'buyer@example.com');

  const duplicate = upsertPriceAlertSubscription(
    first.subscriptions,
    { product: SAMPLE_BAT, email: 'buyer@example.com', targetPrice: 3200 },
    '2026-11-27T10:05:00Z'
  );
  assert.equal(duplicate.ok, true);
  if (duplicate.ok) {
    assert.equal(duplicate.alreadySubscribed, true);
    assert.equal(duplicate.updatedExisting, false);
    assert.equal(duplicate.subscriptions.length, 1);
  }

  const updated = upsertPriceAlertSubscription(
    first.subscriptions,
    { product: SAMPLE_BAT, email: 'buyer@example.com', targetPrice: 2950 },
    '2026-11-27T10:10:00Z'
  );
  assert.equal(updated.ok, true);
  if (updated.ok) {
    assert.equal(updated.alreadySubscribed, false);
    assert.equal(updated.updatedExisting, true);
    assert.equal(updated.subscriptions.length, 1);
    assert.equal(updated.subscription.targetPrice, 2950);
  }
});

test('processPriceDropAutomation triggers email dispatches only when price drops to or below target', () => {
  const s1 = upsertPriceAlertSubscription([], {
    product: SAMPLE_BAT,
    email: 'high-target@example.com',
    targetPrice: 3300,
  });
  assert.equal(s1.ok, true);
  const s2 = upsertPriceAlertSubscription(s1.ok ? s1.subscriptions : [], {
    product: SAMPLE_BAT,
    email: 'low-target@example.com',
    targetPrice: 2700,
  });
  assert.equal(s2.ok, true);
  const subs = s2.ok ? s2.subscriptions : [];

  // Same price (stock update only) -> no dispatches
  const noDrop = processPriceDropAutomation(subs, SAMPLE_BAT, { ...SAMPLE_BAT });
  assert.equal(noDrop.dispatches.length, 0);

  // Price dropped to 3400 (still above both 3300 and 2700) -> no dispatches
  const aboveTarget = processPriceDropAutomation(subs, SAMPLE_BAT, {
    ...SAMPLE_BAT,
    discountPrice: 3400,
  });
  assert.equal(aboveTarget.dispatches.length, 0);

  // Price dropped to 3150 -> triggers high-target (3300) only, leaves low-target (2700) waiting
  const dropped = processPriceDropAutomation(
    subs,
    SAMPLE_BAT,
    { ...SAMPLE_BAT, discountPrice: 3150 },
    '2026-11-27T11:00:00Z'
  );
  assert.equal(dropped.dispatches.length, 1);
  assert.equal(dropped.dispatches[0].recipientEmail, 'high-target@example.com');
  assert.equal(dropped.dispatches[0].newPrice, 3150);
  assert.match(dropped.dispatches[0].subject, /Price Drop Alert/);
  assert.match(dropped.dispatches[0].message, /3,150/);

  const highSub = dropped.subscriptions.find((s) => s.email === 'high-target@example.com');
  const lowSub = dropped.subscriptions.find((s) => s.email === 'low-target@example.com');
  assert.equal(highSub?.status, 'notified');
  assert.equal(highSub?.triggeredPrice, 3150);
  assert.equal(lowSub?.status, 'waiting');
});

test('cancelPriceAlertSubscription and local storage helpers behave deterministically', () => {
  const s1 = upsertPriceAlertSubscription([], {
    product: SAMPLE_BAT,
    email: 'cancel@example.com',
    targetPrice: 3100,
  });
  assert.equal(s1.ok, true);
  if (!s1.ok) return;

  const wrongEmail = cancelPriceAlertSubscription(s1.subscriptions, {
    productId: SAMPLE_BAT.id,
    subscriptionId: s1.subscription.id,
    email: 'other@example.com',
  });
  assert.equal(wrongEmail.removed, false);

  const rightEmail = cancelPriceAlertSubscription(s1.subscriptions, {
    productId: SAMPLE_BAT.id,
    subscriptionId: s1.subscription.id,
    email: 'cancel@example.com',
  });
  assert.equal(rightEmail.removed, true);
  assert.equal(rightEmail.subscriptions.length, 0);

  const parsed = parseStoredPriceAlerts(
    JSON.stringify([
      {
        id: 'pal-1',
        productId: 'prod-1',
        sku: 'GPL-CRI-BAT-001',
        email: 'Test@Example.com',
        targetPrice: 3100,
        priceAtSubscription: 3780,
      },
      { productId: 'prod-2', email: 'bad', targetPrice: 100 },
    ])
  );
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].email, 'test@example.com');

  const updatedLocal = upsertLocalPriceAlert(parsed, {
    id: 'pal-1',
    productId: 'prod-1',
    sku: 'GPL-CRI-BAT-001',
    email: 'test@example.com',
    targetPrice: 2900,
    priceAtSubscription: 3780,
    createdAt: '2026-11-27T12:00:00Z',
  });
  assert.equal(updatedLocal[0].targetPrice, 2900);
  assert.equal(removeLocalPriceAlert(updatedLocal, 'prod-1').length, 0);
});
