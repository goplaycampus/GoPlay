import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isProductAvailableForPurchase,
  isProductOutOfStockForNotify,
  isValidNotifyEmail,
  parseStoredRestockAlerts,
  processRestockAutomation,
  removeLocalRestockAlert,
  upsertLocalRestockAlert,
  upsertRestockSubscription,
} from './restockNotifications';

test('isProductOutOfStockForNotify and isProductAvailableForPurchase classify statuses accurately', () => {
  assert.equal(isProductOutOfStockForNotify({ availabilityStatus: 'Out of Stock', stockQuantity: 0 }), true);
  assert.equal(isProductOutOfStockForNotify({ availabilityStatus: 'Coming Soon', stockQuantity: 0 }), true);
  assert.equal(isProductOutOfStockForNotify({ availabilityStatus: 'In Stock', stockQuantity: 0 }), true);
  assert.equal(isProductOutOfStockForNotify({ availabilityStatus: 'In Stock', stockQuantity: 4 }), false);
  assert.equal(isProductOutOfStockForNotify({ availabilityStatus: 'Pre-order', stockQuantity: 0 }), false);

  assert.equal(isProductAvailableForPurchase({ availabilityStatus: 'In Stock', stockQuantity: 4 }), true);
  assert.equal(isProductAvailableForPurchase({ availabilityStatus: 'Pre-order', stockQuantity: 0 }), true);
  assert.equal(isProductAvailableForPurchase({ availabilityStatus: 'Out of Stock', stockQuantity: 0 }), false);
});

test('isValidNotifyEmail validates and normalizes addresses', () => {
  assert.equal(isValidNotifyEmail('athlete@goplay.bd'), true);
  assert.equal(isValidNotifyEmail('  ATHLETE@EXAMPLE.COM '), true);
  assert.equal(isValidNotifyEmail(''), false);
  assert.equal(isValidNotifyEmail('bad-email'), false);
  assert.equal(isValidNotifyEmail('user@domain'), false);
});

test('upsertRestockSubscription validates availability, email, and deduplicates waiting alerts', () => {
  const oosProduct = {
    id: 'prod-26',
    name: 'Compression Long-Sleeve Athletic Base Layer',
    sku: 'GPL-SPT-BSL-003',
    availabilityStatus: 'Out of Stock' as const,
    stockQuantity: 0,
  };

  const invalidEmail = upsertRestockSubscription([], {
    product: oosProduct,
    email: 'invalid',
  });
  assert.equal(invalidEmail.ok, false);

  const inStockRes = upsertRestockSubscription([], {
    product: { ...oosProduct, availabilityStatus: 'In Stock', stockQuantity: 5 },
    email: 'user@example.com',
  });
  assert.equal(inStockRes.ok, false);

  const first = upsertRestockSubscription(
    [],
    {
      product: oosProduct,
      email: ' Player.One@Example.com ',
      selectedSize: 'L',
      selectedColor: 'Deep Black',
    },
    '2026-11-26T10:00:00Z'
  );
  assert.equal(first.ok, true);
  if (first.ok) {
    assert.equal(first.alreadySubscribed, false);
    assert.equal(first.subscription.email, 'player.one@example.com');
    assert.equal(first.subscription.status, 'waiting');

    const duplicate = upsertRestockSubscription(first.subscriptions, {
      product: oosProduct,
      email: 'player.one@example.com',
      selectedSize: 'M',
    });
    assert.equal(duplicate.ok, true);
    if (duplicate.ok) {
      assert.equal(duplicate.alreadySubscribed, true);
      assert.equal(duplicate.subscriptions.length, 1);
    }

    const secondEmail = upsertRestockSubscription(first.subscriptions, {
      product: oosProduct,
      email: 'coach@example.com',
    });
    assert.equal(secondEmail.ok, true);
    if (secondEmail.ok) {
      assert.equal(secondEmail.alreadySubscribed, false);
      assert.equal(secondEmail.subscriptions.length, 2);
    }
  }
});

test('processRestockAutomation dispatches notifications only when unavailable product becomes available', () => {
  const oosProduct = {
    id: 'prod-26',
    name: 'Compression Long-Sleeve Athletic Base Layer',
    sku: 'GPL-SPT-BSL-003',
    availabilityStatus: 'Out of Stock' as const,
    stockQuantity: 0,
  };
  const sub1 = upsertRestockSubscription([], {
    product: oosProduct,
    email: 'one@example.com',
    selectedSize: 'M',
  });
  assert.equal(sub1.ok, true);
  const sub2 = upsertRestockSubscription(sub1.ok ? sub1.subscriptions : [], {
    product: {
      id: 'prod-27',
      name: 'All-Weather Team Windbreaker Shell',
      sku: 'GPL-SPT-JKT-004',
      availabilityStatus: 'Coming Soon',
      stockQuantity: 0,
    },
    email: 'other@example.com',
  });
  assert.equal(sub2.ok, true);
  const allSubs = sub2.ok ? sub2.subscriptions : [];

  // Still out of stock -> no dispatches
  const noChange = processRestockAutomation(
    allSubs,
    oosProduct,
    { ...oosProduct, stockQuantity: 0 },
    '2026-11-26T12:00:00Z'
  );
  assert.equal(noChange.dispatches.length, 0);

  // Restocked -> triggers automated dispatch for prod-26 only
  const restocked = processRestockAutomation(
    allSubs,
    oosProduct,
    { ...oosProduct, availabilityStatus: 'In Stock', stockQuantity: 8 },
    '2026-11-26T12:05:00Z'
  );
  assert.equal(restocked.dispatches.length, 1);
  assert.equal(restocked.dispatches[0].recipientEmail, 'one@example.com');
  assert.match(restocked.dispatches[0].subject, /GPL-SPT-BSL-003/);
  assert.match(restocked.dispatches[0].message, /8 units ready for dispatch/);

  const updatedOne = restocked.subscriptions.find((s) => s.email === 'one@example.com');
  const untouchedOther = restocked.subscriptions.find((s) => s.email === 'other@example.com');
  assert.equal(updatedOne?.status, 'notified');
  assert.equal(untouchedOther?.status, 'waiting');
});

test('local restock alert storage helpers parse, upsert, and remove entries safely', () => {
  const parsed = parseStoredRestockAlerts(
    JSON.stringify([
      { productId: 'prod-26', sku: 'GPL-SPT-BSL-003', email: 'User@Example.com', createdAt: '2026-11-26T10:00:00Z' },
      { productId: 'prod-26', sku: 'GPL-SPT-BSL-003', email: 'dup@example.com' },
      { productId: 'bad', email: 'invalid' },
    ])
  );
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].email, 'user@example.com');

  const updated = upsertLocalRestockAlert(parsed, {
    productId: 'prod-26',
    sku: 'GPL-SPT-BSL-003',
    email: 'new@example.com',
    createdAt: '2026-11-26T11:00:00Z',
  });
  assert.equal(updated.length, 1);
  assert.equal(updated[0].email, 'new@example.com');

  const cleared = removeLocalRestockAlert(updated, 'prod-26');
  assert.equal(cleared.length, 0);
});
