import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_PRODUCTS, SEED_REVIEWS } from '../data/catalog';
import {
  buildComparisonRows,
  getAvailableCompareCandidates,
  getBestPriceProductIds,
  groupComparisonRows,
  MAX_COMPARE_PRODUCTS,
  parseStoredCompareIds,
  resolveComparedProducts,
  toggleCompareProductId,
} from './productCompare';

test('parseStoredCompareIds sanitizes invalid payloads, removes duplicates, and enforces max limit', () => {
  assert.deepEqual(parseStoredCompareIds(null), []);
  assert.deepEqual(parseStoredCompareIds('not-json'), []);
  assert.deepEqual(
    parseStoredCompareIds(JSON.stringify(['prod-01', 'prod-02', 'prod-01', '', 42, 'prod-03', 'prod-04', 'prod-05'])),
    ['prod-01', 'prod-02', 'prod-03', 'prod-04']
  );
});

test('toggleCompareProductId adds, removes, and caps selections at MAX_COMPARE_PRODUCTS', () => {
  let ids: string[] = [];

  for (let i = 1; i <= MAX_COMPARE_PRODUCTS; i++) {
    const res = toggleCompareProductId(ids, `prod-0${i}`);
    assert.equal(res.action, 'added');
    ids = res.nextIds;
  }
  assert.equal(ids.length, MAX_COMPARE_PRODUCTS);

  const overflow = toggleCompareProductId(ids, 'prod-05');
  assert.equal(overflow.action, 'limit-reached');
  assert.deepEqual(overflow.nextIds, ids);

  const removed = toggleCompareProductId(ids, 'prod-02');
  assert.equal(removed.action, 'removed');
  assert.deepEqual(removed.nextIds, ['prod-01', 'prod-03', 'prod-04']);
});

test('getBestPriceProductIds identifies lowest effective price only when prices differ', () => {
  const [p1, p2, p3] = SEED_PRODUCTS;
  const bestIds = getBestPriceProductIds([p1, p2, p3]);
  assert.deepEqual(bestIds, [p3.id]);

  // Identical items yield no best-price highlight
  assert.deepEqual(getBestPriceProductIds([p1, p1]), []);
});

test('buildComparisonRows merges dynamic specifications and marks differing vs identical rows', () => {
  const cricketProducts = SEED_PRODUCTS.filter((p) => p.category === 'cricket').slice(0, 3);
  const rows = buildComparisonRows(cricketProducts, SEED_REVIEWS);

  const categoryRow = rows.find((r) => r.key === 'overview:category');
  assert.ok(categoryRow);
  assert.equal(categoryRow.hasDifference, false);

  const priceRow = rows.find((r) => r.key === 'overview:price');
  assert.ok(priceRow);
  assert.equal(priceRow.hasDifference, true);

  const specRows = rows.filter((r) => r.section === 'specifications');
  assert.ok(specRows.length > 0);
  assert.ok(specRows.every((r) => r.values.length === cricketProducts.length));

  const diffGroups = groupComparisonRows(rows, true);
  assert.ok(diffGroups.every((g) => g.rows.every((r) => r.hasDifference)));
  assert.equal(
    diffGroups.some((g) => g.rows.some((r) => r.key === 'overview:category')),
    false
  );
});

test('resolveComparedProducts preserves selection order and getAvailableCompareCandidates prioritizes same category', () => {
  const ordered = resolveComparedProducts(SEED_PRODUCTS, ['prod-03', 'prod-01']);
  assert.deepEqual(
    ordered.map((p) => p.id),
    ['prod-03', 'prod-01']
  );

  const candidates = getAvailableCompareCandidates(SEED_PRODUCTS, ordered);
  assert.equal(candidates.some((p) => p.id === 'prod-01' || p.id === 'prod-03'), false);
  assert.equal(candidates[0].category, 'cricket');
});
