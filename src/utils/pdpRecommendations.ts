import type { Product } from '../types';

export interface ProductPriceBand {
  targetPrice: number;
  min: number;
  max: number;
}

export type PdpRecommendationMatchType =
  | 'category-and-price'
  | 'category'
  | 'price-range'
  | 'closest-match';

export interface PdpRecommendationItem {
  product: Product;
  matchType: PdpRecommendationMatchType;
  reasonLabel: string;
  priceDeltaPct: number;
}

export interface PdpRecommendationResult {
  priceBand: ProductPriceBand;
  items: PdpRecommendationItem[];
}

export function getEffectiveProductPrice(
  product: Pick<Product, 'sellingPrice' | 'discountPrice'>
): number {
  const raw = product.discountPrice ?? product.sellingPrice;
  return Number.isFinite(raw) && raw > 0 ? raw : 0;
}

export function computeTargetPriceRange(
  product: Pick<Product, 'sellingPrice' | 'discountPrice'>,
  toleranceRatio = 0.4,
  minSpread = 400
): ProductPriceBand {
  const targetPrice = getEffectiveProductPrice(product);
  const ratio = Number.isFinite(toleranceRatio) && toleranceRatio > 0 ? toleranceRatio : 0.4;
  const floorSpread = Number.isFinite(minSpread) && minSpread >= 0 ? minSpread : 400;
  const spread = Math.max(floorSpread, Math.round(targetPrice * ratio));

  return {
    targetPrice,
    min: Math.max(0, targetPrice - spread),
    max: targetPrice + spread,
  };
}

function getAvailabilityPriority(product: Product): number {
  if (product.availabilityStatus === 'In Stock') return 2;
  if (product.availabilityStatus === 'Pre-order') return 1;
  return 0;
}

export function getModalRecommendations(
  target: Product,
  allProducts: Product[],
  limit = 4
): PdpRecommendationResult {
  const priceBand = computeTargetPriceRange(target);
  if (limit <= 0 || allProducts.length === 0) {
    return { priceBand, items: [] };
  }

  const otherProducts = allProducts.filter((p) => p.id !== target.id);
  const orderableOnly = otherProducts.filter((p) => getAvailabilityPriority(p) > 0);
  const candidatePool = orderableOnly.length >= limit ? orderableOnly : otherProducts;

  const scored = candidatePool.map((candidate) => {
    const candidatePrice = getEffectiveProductPrice(candidate);
    const sameCategory = candidate.category === target.category;
    const inPriceRange = candidatePrice >= priceBand.min && candidatePrice <= priceBand.max;
    const priceDiff = Math.abs(candidatePrice - priceBand.targetPrice);
    const priceDeltaPct =
      priceBand.targetPrice > 0 ? Math.round((priceDiff / priceBand.targetPrice) * 100) : 0;

    let tier = 1;
    let matchType: PdpRecommendationMatchType = 'closest-match';
    let reasonLabel = candidate.categoryLabel;

    if (sameCategory && inPriceRange) {
      tier = 4;
      matchType = 'category-and-price';
      reasonLabel = `${target.categoryLabel} · Similar Price`;
    } else if (sameCategory) {
      tier = 3;
      matchType = 'category';
      reasonLabel = `More in ${target.categoryLabel}`;
    } else if (inPriceRange) {
      tier = 2;
      matchType = 'price-range';
      reasonLabel = `Similar Price · ${candidate.categoryLabel}`;
    }

    return {
      product: candidate,
      matchType,
      reasonLabel,
      priceDeltaPct,
      tier,
      availabilityPriority: getAvailabilityPriority(candidate),
      priceDiff,
      merchandisingBonus: (candidate.isBestSeller ? 2 : 0) + (candidate.featured ? 1 : 0),
    };
  });

  scored.sort((a, b) => {
    if (b.tier !== a.tier) return b.tier - a.tier;
    if (b.availabilityPriority !== a.availabilityPriority) {
      return b.availabilityPriority - a.availabilityPriority;
    }
    if (a.priceDiff !== b.priceDiff) return a.priceDiff - b.priceDiff;
    if (b.merchandisingBonus !== a.merchandisingBonus) {
      return b.merchandisingBonus - a.merchandisingBonus;
    }
    return a.product.name.localeCompare(b.product.name);
  });

  return {
    priceBand,
    items: scored.slice(0, limit).map(({ product, matchType, reasonLabel, priceDeltaPct }) => ({
      product,
      matchType,
      reasonLabel,
      priceDeltaPct,
    })),
  };
}
