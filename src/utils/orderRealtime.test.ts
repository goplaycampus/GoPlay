import assert from 'node:assert/strict';
import test from 'node:test';
import type { Order } from '../types.ts';
import {
  buildOrderStreamUrl,
  detectOrderStatusChanges,
  hasActiveOrdersToTrack,
  mergeSyncedOrders,
} from './orderRealtime.ts';

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'ord-1',
    orderNumber: 'ORD-GPL-1001',
    shippingAddress: {
      fullName: 'Test Athlete',
      phone: '+8801711223344',
      division: 'Sylhet',
      district: 'Sylhet',
      upazila: 'Kumargaon',
      fullAddress: 'Varsity Gate',
    },
    items: [],
    orderType: 'Ready Stock',
    subtotal: 2000,
    discountAmount: 0,
    deliveryCharge: 0,
    totalAmount: 2000,
    paymentMethod: 'Cash on Delivery',
    paymentStatus: 'COD Upon Delivery',
    status: 'Processing',
    estimatedDeliveryPeriod: '2-3 business days',
    statusHistory: [],
    createdAt: '2026-11-21T09:00:00Z',
    updatedAt: '2026-11-21T09:00:00Z',
    ...overrides,
  };
}

test('buildOrderStreamUrl encodes token cleanly for EventSource', () => {
  assert.equal(buildOrderStreamUrl('abc+123'), '/api/orders/stream?token=abc%2B123');
  assert.equal(buildOrderStreamUrl('   '), '/api/orders/stream');
});

test('hasActiveOrdersToTrack distinguishes active shipments from terminal orders', () => {
  assert.equal(hasActiveOrdersToTrack([makeOrder({ status: 'Shipped' })]), true);
  assert.equal(hasActiveOrdersToTrack([makeOrder({ status: 'Out for Delivery' })]), true);
  assert.equal(hasActiveOrdersToTrack([makeOrder({ status: 'Delivered' })]), false);
  assert.equal(hasActiveOrdersToTrack([makeOrder({ status: 'Cancelled' })]), false);
});

test('mergeSyncedOrders sorts orders newest-first by createdAt', () => {
  const older = makeOrder({ id: 'o1', orderNumber: 'ORD-1', createdAt: '2026-11-20T09:00:00Z' });
  const newer = makeOrder({ id: 'o2', orderNumber: 'ORD-2', createdAt: '2026-11-22T09:00:00Z' });
  const merged = mergeSyncedOrders([older], [older, newer]);
  assert.deepEqual(
    merged.map((o) => o.orderNumber),
    ['ORD-2', 'ORD-1']
  );
});

test('detectOrderStatusChanges identifies status, preOrderStatus, and courier transitions', () => {
  const prev = [
    makeOrder({ id: 'o1', orderNumber: 'ORD-1', status: 'Shipped' }),
    makeOrder({ id: 'o2', orderNumber: 'ORD-2', status: 'Processing' }),
  ];
  const next = [
    makeOrder({
      id: 'o1',
      orderNumber: 'ORD-1',
      status: 'Out for Delivery',
      updatedAt: '2026-11-27T10:00:00Z',
    }),
    makeOrder({ id: 'o2', orderNumber: 'ORD-2', status: 'Processing' }),
  ];

  const diff = detectOrderStatusChanges(prev, next);
  assert.deepEqual(Object.keys(diff), ['o1']);
  assert.equal(diff.o1.previousStatus, 'Shipped');
  assert.equal(diff.o1.nextStatus, 'Out for Delivery');

  // Empty previous snapshot does not flag initial load as a live transition
  assert.deepEqual(detectOrderStatusChanges([], next), {});
});
