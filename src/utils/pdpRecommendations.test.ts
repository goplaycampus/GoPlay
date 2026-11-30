import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_PRODUCTS } from '../data/catalog.ts';
import type { Product } from '../types.ts';
import {
  computeTargetPriceRange,
  getEffectiveProductPrice,
  getModalRecommendations,
} from './pdpRecommendations.ts';

function makeProduct(overrides: Partial<Product> & Pick<Product, 'id' | 'name' | 'category' | 'categoryLabel' | 'sellingPrice'>): Product {
  return {
    sku: `SKU-${overrides.id}`,
    nameBn: overrides.name,
    brand: 'GoPlay',
    model: 'M-1',
    description: 'Test product',
    descriptionBn: 'Test product',
    specifications: [],
    images: [],
    sizes: ['Standard'],
    colors: ['Black'],
    stockQuantity: 5,
    reorderPoint: 2,
    availabilityStatus: 'In Stock',
    deliveryEstimate: '2-3 days',
    warrantyInfo: '1 year',
    returnEligibility: '7 days',
    countryOfOrigin: 'Bangladesh',
    weightDimensions: '0.5 kg · 20 × 10 × 5 cm',
    inventoryClass: 'A',
    featured: false,
    isBestSeller: false,
    isNewArrival: false,
    updatedAt: '2026-11-01T00:00:00Z',
    ...overrides,
  };
}

test('computeTargetPriceRange honors discountPrice and enforces minimum spread floor', () => {
  const discounted = computeTargetPriceRange({ sellingPrice: 3650, discountPrice: 3390 });
  assert.equal(discounted.targetPrice, 3390);
  assert.equal(discounted.min, 2034);
  assert.equal(discounted.max, 4746);

  const budget = computeTargetPriceRange({ sellingPrice: 500 });
  assert.equal(budget.targetPrice, 500);
  assert.equal(budget.min, 100);
  assert.equal(budget.max, 900);
});

test('getEffectiveProductPrice uses discountPrice when present', () => {
  assert.equal(getEffectiveProductPrice({ sellingPrice: 2000, discountPrice: 1500 }), 1500);
  assert.equal(getEffectiveProductPrice({ sellingPrice: 2000 }), 2000);
});

test('getModalRecommendations ranks same-category within price range first, then same-category, then similar-price cross-category', () => {
  const target = makeProduct({
    id: 'target',
    name: 'Match Cricket Bat',
    category: 'cricket',
    categoryLabel: 'Cricket',
    sellingPrice: 3000,
  });

  const pool: Product[] = [
    target,
    makeProduct({
      id: 'same-cat-far-price',
      name: 'Budget Grip',
      category: 'cricket',
      categoryLabel: 'Cricket',
      sellingPrice: 350,
    }),
    makeProduct({
      id: 'other-cat-same-price',
      name: 'Match Football',
      category: 'football',
      categoryLabel: 'Football',
      sellingPrice: 3050,
    }),
    makeProduct({
      id: 'same-cat-near-price',
      name: 'Batting Leg Guards',
      category: 'cricket',
      categoryLabel: 'Cricket',
      sellingPrice: 2750,
    }),
    makeProduct({
      id: 'same-cat-exact-price',
      name: 'Wicketkeeping Gloves',
      category: 'cricket',
      categoryLabel: 'Cricket',
      sellingPrice: 3100,
    }),
    makeProduct({
      id: 'other-cat-far-price',
      name: 'Swim Cap',
      category: 'swimming-outdoor',
      categoryLabel: 'Swimming & Outdoor',
      sellingPrice: 400,
    }),
  ];

  const result = getModalRecommendations(target, pool, 4);
  assert.equal(result.items.length, 4);
  assert.ok(!result.items.some((item) => item.product.id === 'target'));

  assert.deepEqual(
    result.items.map((item) => item.product.id),
    ['same-cat-exact-price', 'same-cat-near-price', 'same-cat-far-price', 'other-cat-same-price']
  );
  assert.equal(result.items[0].matchType, 'category-and-price');
  assert.equal(result.items[1].matchType, 'category-and-price');
  assert.equal(result.items[2].matchType, 'category');
  assert.equal(result.items[3].matchType, 'price-range');
});

test('getModalRecommendations skips out-of-stock items when enough purchasable candidates exist and works on sparse catalog categories', () => {
  const techTarget = SEED_PRODUCTS.find((p) => p.category === 'tech-recovery');
  assert.ok(techTarget);

  const result = getModalRecommendations(techTarget, SEED_PRODUCTS, 4);
  assert.equal(result.items.length, 4);
  assert.ok(result.items.every((item) => item.product.id !== techTarget.id));
  assert.ok(
    result.items.every(
      (item) =>
        item.product.availabilityStatus === 'In Stock' ||
        item.product.availabilityStatus === 'Pre-order'
    )
  );
});
