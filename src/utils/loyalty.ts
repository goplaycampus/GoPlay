import type { LoyaltySummary, LoyaltyTierName, Order, OrderLoyaltyEntry } from '../types';

export const LOYALTY_BDT_PER_POINT_EARNED = 25;
export const LOYALTY_BDT_PER_POINT_REDEEMED = 1;

export function isOrderVoidedForLoyalty(status: Order['status']): boolean {
  return status === 'Cancelled' || status === 'Refunded' || status === 'Returned';
}

export function calculateOrderEligibleSpend(order: Pick<
  Order,
  'subtotal' | 'discountAmount' | 'loyaltyDiscountAmount' | 'giftCardDiscountAmount'
>): number {
  const subtotal = Math.max(0, Number(order.subtotal) || 0);
  const couponDiscount = Math.max(0, Number(order.discountAmount) || 0);
  const loyaltyDiscount = Math.max(0, Number(order.loyaltyDiscountAmount) || 0);
  const giftCardDiscount = Math.max(0, Number(order.giftCardDiscountAmount) || 0);
  return Math.max(0, subtotal - couponDiscount - loyaltyDiscount - giftCardDiscount);
}

export function calculatePointsEarnedForCheckoutAmount(eligibleSpendBdt: number): number {
  if (!Number.isFinite(eligibleSpendBdt) || eligibleSpendBdt <= 0) return 0;
  return Math.floor(eligibleSpendBdt / LOYALTY_BDT_PER_POINT_EARNED);
}

export function calculateOrderLoyaltyPointsEarned(
  order: Pick<
    Order,
    | 'status'
    | 'subtotal'
    | 'discountAmount'
    | 'loyaltyDiscountAmount'
    | 'giftCardDiscountAmount'
    | 'loyaltyPointsEarned'
  >
): number {
  if (isOrderVoidedForLoyalty(order.status)) {
    return 0;
  }
  if (typeof order.loyaltyPointsEarned === 'number' && Number.isFinite(order.loyaltyPointsEarned)) {
    return Math.max(0, Math.floor(order.loyaltyPointsEarned));
  }
  return calculatePointsEarnedForCheckoutAmount(calculateOrderEligibleSpend(order));
}

export function calculateLoyaltyRedemption(params: {
  availablePoints: number;
  requestedPoints: number;
  maxPayableBdt: number;
}): {
  pointsRedeemed: number;
  discountAmount: number;
  remainingPoints: number;
  maxRedeemablePoints: number;
} {
  const safeAvailable = Number.isFinite(params.availablePoints)
    ? Math.max(0, Math.floor(params.availablePoints))
    : 0;
  const safeRequested = Number.isFinite(params.requestedPoints)
    ? Math.max(0, Math.floor(params.requestedPoints))
    : 0;
  const safeMaxPayable = Number.isFinite(params.maxPayableBdt)
    ? Math.max(0, Math.floor(params.maxPayableBdt))
    : 0;

  const maxPointsByOrder = Math.floor(safeMaxPayable / LOYALTY_BDT_PER_POINT_REDEEMED);
  const maxRedeemablePoints = Math.min(safeAvailable, maxPointsByOrder);
  const pointsRedeemed = Math.min(safeRequested, maxRedeemablePoints);
  const discountAmount = pointsRedeemed * LOYALTY_BDT_PER_POINT_REDEEMED;

  return {
    pointsRedeemed,
    discountAmount,
    remainingPoints: Math.max(0, safeAvailable - pointsRedeemed),
    maxRedeemablePoints,
  };
}

export function resolveLoyaltyTier(totalEarned: number): {
  tier: LoyaltyTierName;
  nextTier: LoyaltyTierName | null;
  pointsToNextTier: number;
  tierProgressPct: number;
} {
  const earned = Number.isFinite(totalEarned) ? Math.max(0, Math.floor(totalEarned)) : 0;

  if (earned >= 500) {
    return {
      tier: 'National Elite',
      nextTier: null,
      pointsToNextTier: 0,
      tierProgressPct: 100,
    };
  }

  if (earned >= 100) {
    return {
      tier: 'Club Pro',
      nextTier: 'National Elite',
      pointsToNextTier: 500 - earned,
      tierProgressPct: Math.min(100, Math.round(((earned - 100) / 400) * 100)),
    };
  }

  return {
    tier: 'Rookie',
    nextTier: 'Club Pro',
    pointsToNextTier: 100 - earned,
    tierProgressPct: Math.min(100, Math.round((earned / 100) * 100)),
  };
}

export function summarizeUserLoyalty(orders: Order[]): LoyaltySummary {
  let totalEarned = 0;
  let totalRedeemed = 0;

  const perOrder: OrderLoyaltyEntry[] = orders.map((order) => {
    const isVoided = isOrderVoidedForLoyalty(order.status);
    const eligibleSpend = calculateOrderEligibleSpend(order);
    const pointsEarned = calculateOrderLoyaltyPointsEarned(order);
    const pointsRedeemed = isVoided
      ? 0
      : Math.max(0, Math.floor(Number(order.loyaltyPointsRedeemed) || 0));
    const loyaltyDiscountAmount = isVoided
      ? 0
      : Math.max(0, Math.floor(Number(order.loyaltyDiscountAmount) || 0));

    totalEarned += pointsEarned;
    totalRedeemed += pointsRedeemed;

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      orderType: order.orderType,
      status: order.status,
      subtotal: order.subtotal,
      totalAmount: order.totalAmount,
      eligibleSpend,
      pointsEarned,
      pointsRedeemed,
      loyaltyDiscountAmount,
      isVoided,
    };
  });

  const availablePoints = Math.max(0, totalEarned - totalRedeemed);
  const availableDiscountBdt = availablePoints * LOYALTY_BDT_PER_POINT_REDEEMED;
  const tierInfo = resolveLoyaltyTier(totalEarned);

  return {
    availablePoints,
    availableDiscountBdt,
    totalEarned,
    totalRedeemed,
    bdtPerPointEarned: LOYALTY_BDT_PER_POINT_EARNED,
    bdtPerPointRedeemed: LOYALTY_BDT_PER_POINT_REDEEMED,
    ...tierInfo,
    perOrder,
  };
}
