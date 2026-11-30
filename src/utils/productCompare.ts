import type { Product, Review } from '../types';

export const MAX_COMPARE_PRODUCTS = 4;
export const MIN_COMPARE_PRODUCTS = 2;
export const COMPARE_STORAGE_KEY = 'goplay_compare_v1';

export type ComparisonSectionKey = 'overview' | 'availability' | 'sizing' | 'specifications';

export interface ComparisonCell {
  text: string;
  secondary?: string;
  tone?: 'default' | 'best' | 'muted' | 'positive' | 'warning';
}

export interface ComparisonRow {
  key: string;
  section: ComparisonSectionKey;
  label: string;
  values: ComparisonCell[];
  hasDifference: boolean;
}

export interface ComparisonSectionGroup {
  key: ComparisonSectionKey;
  title: string;
  rows: ComparisonRow[];
}

export interface ToggleCompareResult {
  nextIds: string[];
  action: 'added' | 'removed' | 'limit-reached';
}

export function parseStoredCompareIds(
  raw: string | null,
  max = MAX_COMPARE_PRODUCTS
): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of parsed) {
      if (typeof item === 'string' && item.trim() && !seen.has(item)) {
        seen.add(item);
        result.push(item);
        if (result.length >= max) break;
      }
    }
    return result;
  } catch {
    return [];
  }
}

export function toggleCompareProductId(
  currentIds: string[],
  productId: string,
  max = MAX_COMPARE_PRODUCTS
): ToggleCompareResult {
  if (currentIds.includes(productId)) {
    return {
      nextIds: currentIds.filter((id) => id !== productId),
      action: 'removed',
    };
  }
  if (currentIds.length >= max) {
    return {
      nextIds: currentIds,
      action: 'limit-reached',
    };
  }
  return {
    nextIds: [...currentIds, productId],
    action: 'added',
  };
}

export function resolveComparedProducts(products: Product[], compareIds: string[]): Product[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const result: Product[] = [];
  for (const id of compareIds) {
    const product = byId.get(id);
    if (product) result.push(product);
  }
  return result;
}

export function getEffectivePrice(
  product: Pick<Product, 'sellingPrice' | 'discountPrice'>
): number {
  const raw = product.discountPrice ?? product.sellingPrice;
  return Number.isFinite(raw) && raw > 0 ? raw : 0;
}

export function getBestPriceProductIds(items: Product[]): string[] {
  if (items.length < 2) return [];
  const prices = items.map((item) => getEffectivePrice(item));
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  if (minPrice === maxPrice) return [];
  return items
    .filter((item) => getEffectivePrice(item) === minPrice)
    .map((item) => item.id);
}

export function getCompareProductRating(
  productId: string,
  reviews: Review[]
): { averageRating: number | null; reviewCount: number } {
  const approved = reviews.filter((r) => r.productId === productId && r.approved);
  if (approved.length === 0) {
    return { averageRating: null, reviewCount: 0 };
  }
  const sum = approved.reduce((acc, r) => acc + r.rating, 0);
  return {
    averageRating: Math.round((sum / approved.length) * 10) / 10,
    reviewCount: approved.length,
  };
}

function normalizeComparableValue(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function computeRowDifference(values: ComparisonCell[]): boolean {
  if (values.length < 2) return false;
  const first = normalizeComparableValue(values[0].text);
  return values.some((v) => normalizeComparableValue(v.text) !== first);
}

function formatPriceText(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}

export function buildComparisonRows(
  items: Product[],
  reviews: Review[] = []
): ComparisonRow[] {
  if (items.length === 0) return [];

  const bestPriceIds = new Set(getBestPriceProductIds(items));

  const overviewRows: ComparisonRow[] = [
    (() => {
      const values: ComparisonCell[] = items.map((p) => {
        const effective = getEffectivePrice(p);
        const hasDiscount = p.discountPrice != null && p.discountPrice < p.sellingPrice;
        return {
          text: formatPriceText(effective),
          secondary: hasDiscount ? `MRP ${formatPriceText(p.sellingPrice)}` : undefined,
          tone: bestPriceIds.has(p.id) ? 'best' : 'default',
        };
      });
      return {
        key: 'overview:price',
        section: 'overview',
        label: 'Effective Price',
        values,
        hasDifference: computeRowDifference(values),
      };
    })(),
    (() => {
      const values: ComparisonCell[] = items.map((p) => ({
        text: p.categoryLabel,
      }));
      return {
        key: 'overview:category',
        section: 'overview',
        label: 'Category',
        values,
        hasDifference: computeRowDifference(values),
      };
    })(),
    (() => {
      const values: ComparisonCell[] = items.map((p) => ({
        text: `${p.brand} · ${p.model}`,
      }));
      return {
        key: 'overview:brand-model',
        section: 'overview',
        label: 'Brand & Model',
        values,
        hasDifference: computeRowDifference(values),
      };
    })(),
    (() => {
      const values: ComparisonCell[] = items.map((p) => ({
        text: p.sku,
      }));
      return {
        key: 'overview:sku',
        section: 'overview',
        label: 'SKU',
        values,
        hasDifference: computeRowDifference(values),
      };
    })(),
    (() => {
      const values: ComparisonCell[] = items.map((p) => {
        const rating = getCompareProductRating(p.id, reviews);
        if (rating.averageRating === null) {
          return { text: 'No reviews yet', tone: 'muted' };
        }
        return {
          text: `${rating.averageRating.toFixed(1)} / 5 (${rating.reviewCount})`,
          tone: 'default',
        };
      });
      return {
        key: 'overview:rating',
        section: 'overview',
        label: 'Customer Rating',
        values,
        hasDifference: computeRowDifference(values),
      };
    })(),
  ];

  const availabilityRows: ComparisonRow[] = [
    (() => {
      const values: ComparisonCell[] = items.map((p) => ({
        text:
          p.availabilityStatus === 'In Stock'
            ? `In Stock (${p.stockQuantity} left)`
            : p.availabilityStatus,
        tone:
          p.availabilityStatus === 'In Stock'
            ? 'positive'
            : p.availabilityStatus === 'Out of Stock'
            ? 'warning'
            : 'default',
      }));
      return {
        key: 'availability:status',
        section: 'availability',
        label: 'Availability',
        values,
        hasDifference: computeRowDifference(values),
      };
    })(),
    (() => {
      const values: ComparisonCell[] = items.map((p) => ({
        text: p.deliveryEstimate,
      }));
      return {
        key: 'availability:delivery',
        section: 'availability',
        label: 'Delivery Estimate',
        values,
        hasDifference: computeRowDifference(values),
      };
    })(),
    (() => {
      const values: ComparisonCell[] = items.map((p) => ({
        text: p.warrantyInfo,
      }));
      return {
        key: 'availability:warranty',
        section: 'availability',
        label: 'Warranty & QC',
        values,
        hasDifference: computeRowDifference(values),
      };
    })(),
    (() => {
      const values: ComparisonCell[] = items.map((p) => ({
        text: p.returnEligibility,
      }));
      return {
        key: 'availability:returns',
        section: 'availability',
        label: 'Return Eligibility',
        values,
        hasDifference: computeRowDifference(values),
      };
    })(),
    (() => {
      const values: ComparisonCell[] = items.map((p) => ({
        text: p.countryOfOrigin,
      }));
      return {
        key: 'availability:origin',
        section: 'availability',
        label: 'Origin',
        values,
        hasDifference: computeRowDifference(values),
      };
    })(),
  ];

  const sizingRows: ComparisonRow[] = [
    (() => {
      const values: ComparisonCell[] = items.map((p) => ({
        text: p.sizes.length > 0 ? p.sizes.join(', ') : 'Standard',
      }));
      return {
        key: 'sizing:sizes',
        section: 'sizing',
        label: 'Sizes / Options',
        values,
        hasDifference: computeRowDifference(values),
      };
    })(),
    (() => {
      const values: ComparisonCell[] = items.map((p) => ({
        text: p.colors.length > 0 ? p.colors.join(', ') : 'Default',
      }));
      return {
        key: 'sizing:colors',
        section: 'sizing',
        label: 'Colorways',
        values,
        hasDifference: computeRowDifference(values),
      };
    })(),
    (() => {
      const values: ComparisonCell[] = items.map((p) => ({
        text: p.weightDimensions,
      }));
      return {
        key: 'sizing:weight',
        section: 'sizing',
        label: 'Weight & Dimensions',
        values,
        hasDifference: computeRowDifference(values),
      };
    })(),
  ];

  const specLabelOrder: string[] = [];
  const specDisplayByNorm = new Map<string, string>();
  for (const product of items) {
    for (const spec of product.specifications) {
      const norm = normalizeComparableValue(spec.label);
      if (norm && !specDisplayByNorm.has(norm)) {
        specDisplayByNorm.set(norm, spec.label.trim());
        specLabelOrder.push(norm);
      }
    }
  }

  const specificationRows: ComparisonRow[] = specLabelOrder.map((normLabel) => {
    const displayLabel = specDisplayByNorm.get(normLabel) ?? normLabel;
    const values: ComparisonCell[] = items.map((p) => {
      const match = p.specifications.find(
        (s) => normalizeComparableValue(s.label) === normLabel
      );
      return match
        ? { text: match.value }
        : { text: '—', tone: 'muted' };
    });
    return {
      key: `spec:${normLabel}`,
      section: 'specifications',
      label: displayLabel,
      values,
      hasDifference: computeRowDifference(values),
    };
  });

  return [...overviewRows, ...availabilityRows, ...sizingRows, ...specificationRows];
}

export function groupComparisonRows(
  rows: ComparisonRow[],
  onlyDifferences = false
): ComparisonSectionGroup[] {
  const filtered = onlyDifferences ? rows.filter((row) => row.hasDifference) : rows;
  const sectionTitles: Record<ComparisonSectionKey, string> = {
    overview: 'Overview & Pricing',
    availability: 'Availability & Policies',
    sizing: 'Sizing & Build',
    specifications: 'Technical Specifications',
  };
  const order: ComparisonSectionKey[] = ['overview', 'availability', 'sizing', 'specifications'];

  return order
    .map((key) => ({
      key,
      title: sectionTitles[key],
      rows: filtered.filter((row) => row.section === key),
    }))
    .filter((group) => group.rows.length > 0);
}

export function getAvailableCompareCandidates(
  allProducts: Product[],
  currentItems: Product[]
): Product[] {
  const selectedIds = new Set(currentItems.map((p) => p.id));
  const primaryCategory = currentItems[0]?.category;

  return allProducts
    .filter((p) => !selectedIds.has(p.id))
    .sort((a, b) => {
      const aSameCat = primaryCategory && a.category === primaryCategory ? 1 : 0;
      const bSameCat = primaryCategory && b.category === primaryCategory ? 1 : 0;
      if (bSameCat !== aSameCat) return bSameCat - aSameCat;

      const aInStock = a.availabilityStatus === 'In Stock' ? 1 : 0;
      const bInStock = b.availabilityStatus === 'In Stock' ? 1 : 0;
      if (bInStock !== aInStock) return bInStock - aInStock;

      return a.name.localeCompare(b.name);
    });
}
