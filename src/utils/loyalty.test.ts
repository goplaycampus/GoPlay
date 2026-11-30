import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_ORDERS } from '../data/catalog';
import type { Order } from '../types';
import {
  calculateLoyaltyRedemption,
  calculateOrderLoyaltyPointsEarned,
  calculatePointsEarnedForCheckoutAmount,
  resolveLoyaltyTier,
  summarizeUserLoyalty,
} from './loyalty';

function makeOrder(overrides: Partial<Order>): Order {
  return {
    id: 'ord-test-1',
    orderNumber: 'ORD-GPL-9001',
    customerEmail: 'demo.athlete@example.com',
    shippingAddress: {
      fullName: 'Arifuzzaman Chowdhury',
      phone: '+8801711223344',
      email: 'demo.athlete@example.com',
      division: 'Sylhet',
      district: 'Sylhet',
      upazila: 'Kumargaon',
      fullAddress: 'Varsity Gate Road',
    },
    items: [],
    orderType: 'Ready Stock',
    subtotal: 2500,
    discountAmount: 0,
    deliveryCharge: 130,
    totalAmount: 2630,
    paymentMethod: 'Cash on Delivery',
    paymentStatus: 'COD Upon Delivery',
    status: 'Delivered',
    estimatedDeliveryPeriod: '3-5 days',
    statusHistory: [],
    createdAt: '2026-11-25T10:00:00Z',
    updatedAt: '2026-11-25T10:00:00Z',
    ...overrides,
  };
}

test('calculateOrderLoyaltyPointsEarned awards 1 point per 25 BDT eligible spend and 0 for voided orders', () => {
  assert.equal(calculatePointsEarnedForCheckoutAmount(3780), 151);
  assert.equal(calculatePointsEarnedForCheckoutAmount(24), 0);

  const seedSummary = summarizeUserLoyalty(SEED_ORDERS);
  assert.equal(seedSummary.totalEarned, 151);
  assert.equal(seedSummary.availablePoints, 151);
  assert.equal(seedSummary.availableDiscountBdt, 151);
  assert.equal(seedSummary.tier, 'Club Pro');
  assert.equal(seedSummary.perOrder[0].pointsEarned, 151);

  const discountedOrder = makeOrder({
    subtotal: 2500,
    discountAmount: 250,
    loyaltyDiscountAmount: 100,
    giftCardDiscountAmount: 150,
  });
  // Eligible spend = 2500 - 250 - 100 - 150 = 2000 -> 80 points
  assert.equal(calculateOrderLoyaltyPointsEarned(discountedOrder), 80);

  const cancelledOrder = makeOrder({
    status: 'Cancelled',
    loyaltyPointsEarned: 100,
    loyaltyPointsRedeemed: 50,
  });
  assert.equal(calculateOrderLoyaltyPointsEarned(cancelledOrder), 0);
});

test('summarizeUserLoyalty aggregates earned and redeemed points across multiple orders and restores voided redemptions', () => {
  const orders: Order[] = [
    makeOrder({
      id: 'ord-1',
      orderNumber: 'ORD-GPL-1001',
      subtotal: 3780,
      status: 'Delivered',
    }),
    makeOrder({
      id: 'ord-2',
      orderNumber: 'ORD-GPL-1002',
      subtotal: 1500,
      loyaltyPointsRedeemed: 100,
      loyaltyDiscountAmount: 100,
      status: 'Shipped',
    }),
    makeOrder({
      id: 'ord-3',
      orderNumber: 'ORD-GPL-1003',
      subtotal: 1000,
      loyaltyPointsRedeemed: 50,
      loyaltyDiscountAmount: 50,
      status: 'Refunded',
    }),
  ];

  const summary = summarizeUserLoyalty(orders);
  // Order 1: +151 pts. Order 2: (1500 - 100)/25 = +56 pts earned, 100 redeemed. Order 3: Refunded -> 0 earned, 0 redeemed.
  assert.equal(summary.totalEarned, 207);
  assert.equal(summary.totalRedeemed, 100);
  assert.equal(summary.availablePoints, 107);
  assert.equal(summary.availableDiscountBdt, 107);
  assert.equal(summary.perOrder[0].pointsEarned, 151);
  assert.equal(summary.perOrder[1].pointsEarned, 56);
  assert.equal(summary.perOrder[1].pointsRedeemed, 100);
  assert.equal(summary.perOrder[2].isVoided, true);
  assert.equal(summary.perOrder[2].pointsEarned, 0);
});

test('calculateLoyaltyRedemption caps points by available balance and payable order total', () => {
  const normal = calculateLoyaltyRedemption({
    availablePoints: 151,
    requestedPoints: 100,
    maxPayableBdt: 850,
  });
  assert.equal(normal.pointsRedeemed, 100);
  assert.equal(normal.discountAmount, 100);
  assert.equal(normal.remainingPoints, 51);

  const cappedByBalance = calculateLoyaltyRedemption({
    availablePoints: 151,
    requestedPoints: 500,
    maxPayableBdt: 2000,
  });
  assert.equal(cappedByBalance.pointsRedeemed, 151);
  assert.equal(cappedByBalance.discountAmount, 151);
  assert.equal(cappedByBalance.remainingPoints, 0);

  const cappedByTotal = calculateLoyaltyRedemption({
    availablePoints: 1000,
    requestedPoints: 800,
    maxPayableBdt: 420,
  });
  assert.equal(cappedByTotal.pointsRedeemed, 420);
  assert.equal(cappedByTotal.discountAmount, 420);
  assert.equal(cappedByTotal.remainingPoints, 580);

  const invalid = calculateLoyaltyRedemption({
    availablePoints: -10,
    requestedPoints: NaN,
    maxPayableBdt: 500,
  });
  assert.equal(invalid.pointsRedeemed, 0);
  assert.equal(invalid.discountAmount, 0);
});

test('resolveLoyaltyTier tracks Rookie, Club Pro, and National Elite milestones', () => {
  assert.deepEqual(resolveLoyaltyTier(40), {
    tier: 'Rookie',
    nextTier: 'Club Pro',
    pointsToNextTier: 60,
    tierProgressPct: 40,
  });
  assert.deepEqual(resolveLoyaltyTier(300), {
    tier: 'Club Pro',
    nextTier: 'National Elite',
    pointsToNextTier: 200,
    tierProgressPct: 50,
  });
  assert.deepEqual(resolveLoyaltyTier(650), {
    tier: 'National Elite',
    nextTier: null,
    pointsToNextTier: 0,
    tierProgressPct: 100,
  });
});
