import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_PRODUCTS } from '../data/catalog.ts';
import { findRecommendedGearForQuiz } from './gearFinder.ts';

test('findRecommendedGearForQuiz prioritizes matching sport and budget range', () => {
  const results = findRecommendedGearForQuiz(
    SEED_PRODUCTS,
    { sport: 'cricket', level: 'competitive', budget: '1500-3500' },
    3
  );

  assert.equal(results.length, 3);
  assert.ok(results.every((r) => r.product.category === 'cricket'));
  assert.equal(results[0].product.id, 'prod-01');
});

test('findRecommendedGearForQuiz adapts to budget under-1500 for fitness conditioning', () => {
  const results = findRecommendedGearForQuiz(
    SEED_PRODUCTS,
    { sport: 'gym-fitness', level: 'conditioning', budget: 'under-1500' },
    3
  );

  assert.equal(results.length, 3);
  assert.ok(
    results.every((r) => (r.product.discountPrice ?? r.product.sellingPrice) <= 1500)
  );
  assert.ok(results.every((r) => r.product.category === 'gym-fitness'));
});

test('findRecommendedGearForQuiz handles any-sport and any-budget cleanly', () => {
  const results = findRecommendedGearForQuiz(
    SEED_PRODUCTS,
    { sport: 'any', level: 'casual', budget: 'any' },
    3
  );
  assert.equal(results.length, 3);
  assert.ok(results.every((r) => r.reason.length > 0));
});
