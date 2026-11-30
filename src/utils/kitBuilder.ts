import type { Product, SportCategorySlug } from '../types';

export const KIT_BUNDLE_COUPON_CODE = 'GPKIT8';
export const KIT_BUNDLE_DISCOUNT_PCT = 8;
export const KIT_BUNDLE_MIN_SUBTOTAL = 2000;

export type KitPresetId = 'cricket' | 'football' | 'badminton' | 'fitness';

export interface KitSlotDefinition {
  slotKey: string;
  slotLabel: string;
  candidateIds: string[];
}

export interface KitPresetDefinition {
  id: KitPresetId;
  title: string;
  subtitle: string;
  category: SportCategorySlug;
  slots: [KitSlotDefinition, KitSlotDefinition, KitSlotDefinition];
}

export const KIT_PRESETS: KitPresetDefinition[] = [
  {
    id: 'cricket',
    title: 'Cricket Match Kit',
    subtitle: 'Willow, protective gear & match-day essentials built for leather or tape-tennis play.',
    category: 'cricket',
    slots: [
      {
        slotKey: 'primary',
        slotLabel: 'Primary Willow',
        candidateIds: ['prod-01', 'prod-05'],
      },
      {
        slotKey: 'protection',
        slotLabel: 'Protection',
        candidateIds: ['prod-02', 'prod-06'],
      },
      {
        slotKey: 'essential',
        slotLabel: 'Match Essential',
        candidateIds: ['prod-03', 'prod-04', 'prod-24'],
      },
    ],
  },
  {
    id: 'football',
    title: 'Football Pitch Kit',
    subtitle: 'Match ball, shin protection & squad conditioning gear for turf and grass pitches.',
    category: 'football',
    slots: [
      {
        slotKey: 'primary',
        slotLabel: 'Match Ball / Boots',
        candidateIds: ['prod-07', 'prod-08'],
      },
      {
        slotKey: 'protection',
        slotLabel: 'Pitch Protection & Kit',
        candidateIds: ['prod-09', 'prod-24', 'prod-25'],
      },
      {
        slotKey: 'essential',
        slotLabel: 'Training & Care',
        candidateIds: ['prod-10', 'prod-11', 'prod-29'],
      },
    ],
  },
  {
    id: 'badminton',
    title: 'Badminton Court Kit',
    subtitle: '4U carbon frame, tournament shuttles & grip control for evening floodlit matches.',
    category: 'badminton-tennis',
    slots: [
      {
        slotKey: 'primary',
        slotLabel: 'Court Racket',
        candidateIds: ['prod-12', 'prod-15'],
      },
      {
        slotKey: 'shuttle',
        slotLabel: 'Shuttles & Apparel',
        candidateIds: ['prod-13', 'prod-24'],
      },
      {
        slotKey: 'essential',
        slotLabel: 'Grip & Hydration',
        candidateIds: ['prod-14', 'prod-29'],
      },
    ],
  },
  {
    id: 'fitness',
    title: 'Gym & Conditioning Kit',
    subtitle: 'Compact home and studio strength tools for warm-ups, mobility, and progressive sets.',
    category: 'gym-fitness',
    slots: [
      {
        slotKey: 'primary',
        slotLabel: 'Mat / Belt',
        candidateIds: ['prod-19', 'prod-20'],
      },
      {
        slotKey: 'strength',
        slotLabel: 'Resistance & Speed',
        candidateIds: ['prod-16', 'prod-17'],
      },
      {
        slotKey: 'support',
        slotLabel: 'Grip & Recovery',
        candidateIds: ['prod-18', 'prod-31', 'prod-29'],
      },
    ],
  },
];

export interface ResolvedKitSlot {
  slotKey: string;
  slotLabel: string;
  options: Product[];
  selectedProduct: Product | null;
}

export interface KitBundleSummary {
  preset: KitPresetDefinition;
  slots: ResolvedKitSlot[];
  selectedProducts: Product[];
  itemCount: number;
  regularSubtotal: number;
  bundleEligible: boolean;
  discountAmount: number;
  bundleTotal: number;
  allOrderable: boolean;
}

export function isProductOrderableForKit(product: Product): boolean {
  if (product.availabilityStatus === 'Pre-order') return true;
  if (product.availabilityStatus === 'In Stock' && product.stockQuantity > 0) return true;
  return false;
}

export function buildKitBundleSummary(
  presetId: KitPresetId,
  products: Product[],
  selections: Partial<Record<string, string>> = {}
): KitBundleSummary {
  const preset = KIT_PRESETS.find((k) => k.id === presetId) ?? KIT_PRESETS[0];
  const byId = new Map(products.map((p) => [p.id, p]));

  const slots: ResolvedKitSlot[] = preset.slots.map((slot) => {
    const options = slot.candidateIds
      .map((id) => byId.get(id))
      .filter((p): p is Product => p !== undefined && isProductOrderableForKit(p));

    const requestedId = selections[slot.slotKey];
    const selectedProduct =
      (requestedId ? options.find((p) => p.id === requestedId) : undefined) ??
      options[0] ??
      null;

    return {
      slotKey: slot.slotKey,
      slotLabel: slot.slotLabel,
      options,
      selectedProduct,
    };
  });

  const selectedProducts = slots
    .map((s) => s.selectedProduct)
    .filter((p): p is Product => Boolean(p));

  const regularSubtotal = selectedProducts.reduce(
    (sum, p) => sum + (p.discountPrice ?? p.sellingPrice),
    0
  );

  const allOrderable =
    selectedProducts.length === preset.slots.length &&
    selectedProducts.every((p) => isProductOrderableForKit(p));

  const bundleEligible =
    allOrderable && regularSubtotal >= KIT_BUNDLE_MIN_SUBTOTAL;

  const discountAmount = bundleEligible
    ? Math.round((regularSubtotal * KIT_BUNDLE_DISCOUNT_PCT) / 100)
    : 0;

  return {
    preset,
    slots,
    selectedProducts,
    itemCount: selectedProducts.length,
    regularSubtotal,
    bundleEligible,
    discountAmount,
    bundleTotal: Math.max(0, regularSubtotal - discountAmount),
    allOrderable,
  };
}
