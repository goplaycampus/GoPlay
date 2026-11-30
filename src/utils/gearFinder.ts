import type { Product, SportCategorySlug } from '../types';

export type GearFinderSport =
  | 'cricket'
  | 'football'
  | 'badminton-tennis'
  | 'gym-fitness'
  | 'running'
  | 'any';

export type GearFinderLevel = 'casual' | 'competitive' | 'conditioning';
export type GearFinderBudget = 'under-1500' | '1500-3500' | '3500-plus' | 'any';

export interface GearFinderQuery {
  sport: GearFinderSport;
  level: GearFinderLevel;
  budget: GearFinderBudget;
}

export interface GearFinderRecommendation {
  product: Product;
  matchScore: number;
  reason: string;
}

function getEffectivePrice(p: Product): number {
  return p.discountPrice ?? p.sellingPrice;
}

function matchesBudget(price: number, budget: GearFinderBudget): boolean {
  if (budget === 'any') return true;
  if (budget === 'under-1500') return price <= 1500;
  if (budget === '1500-3500') return price > 1500 && price <= 3500;
  return price > 3500;
}

const RELATED_SPORT_GROUPS: Record<SportCategorySlug, SportCategorySlug[]> = {
  cricket: ['sportswear', 'tech-recovery'],
  football: ['sportswear', 'running', 'tech-recovery'],
  'badminton-tennis': ['sportswear', 'tech-recovery'],
  'gym-fitness': ['running', 'sportswear', 'tech-recovery'],
  running: ['gym-fitness', 'sportswear', 'tech-recovery'],
  sportswear: ['cricket', 'football', 'running'],
  'swimming-outdoor': ['running', 'tech-recovery'],
  'tech-recovery': ['gym-fitness', 'running', 'football'],
};

export function findRecommendedGearForQuiz(
  products: Product[],
  query: GearFinderQuery,
  limit = 3
): GearFinderRecommendation[] {
  if (limit <= 0 || products.length === 0) return [];

  const orderable = products.filter(
    (p) =>
      p.availabilityStatus === 'Pre-order' ||
      (p.availabilityStatus === 'In Stock' && p.stockQuantity > 0)
  );
  const pool = orderable.length >= limit ? orderable : products;

  const scored = pool.map((product) => {
    const price = getEffectivePrice(product);
    let score = 0;
    const reasons: string[] = [];

    if (query.sport === 'any') {
      score += product.featured || product.isBestSeller ? 30 : 15;
    } else if (product.category === query.sport) {
      score += 100;
      reasons.push(`Matches ${product.categoryLabel}`);
    } else if (RELATED_SPORT_GROUPS[query.sport]?.includes(product.category)) {
      score += 35;
      reasons.push(`Complements ${product.categoryLabel}`);
    }

    if (matchesBudget(price, query.budget)) {
      score += 45;
      if (query.budget !== 'any') {
        reasons.push('Within target budget');
      }
    } else {
      const anchor =
        query.budget === 'under-1500' ? 1500 : query.budget === '1500-3500' ? 2500 : 4000;
      const distancePenalty = Math.min(30, Math.round(Math.abs(price - anchor) / 500));
      score -= distancePenalty;
    }

    const haystack = `${product.name} ${product.description} ${product.model}`.toLowerCase();
    if (query.level === 'competitive') {
      if (
        haystack.includes('pro') ||
        haystack.includes('match') ||
        haystack.includes('tournament') ||
        haystack.includes('grade') ||
        product.availabilityStatus === 'Pre-order'
      ) {
        score += 20;
        reasons.push('Tournament & club spec');
      }
    } else if (query.level === 'conditioning') {
      if (
        product.category === 'gym-fitness' ||
        product.category === 'tech-recovery' ||
        product.category === 'running' ||
        haystack.includes('training') ||
        haystack.includes('agility') ||
        haystack.includes('recovery')
      ) {
        score += 22;
        reasons.push('Built for training & conditioning');
      }
    } else {
      if (product.availabilityStatus === 'In Stock' && price <= 2500) {
        score += 18;
        reasons.push('Ready-stock everyday pick');
      }
    }

    if (product.availabilityStatus === 'In Stock') score += 10;
    if (product.isBestSeller) score += 5;

    return {
      product,
      matchScore: score,
      reason:
        reasons.slice(0, 2).join(' · ') ||
        `${product.categoryLabel} · ${product.availabilityStatus}`,
    };
  });

  scored.sort(
    (a, b) => b.matchScore - a.matchScore || a.product.name.localeCompare(b.product.name)
  );

  return scored.slice(0, limit);
}
