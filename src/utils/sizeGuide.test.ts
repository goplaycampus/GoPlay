import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_PRODUCTS } from '../data/catalog';
import type { SportCategorySlug } from '../types';
import {
  formatGuideValue,
  getSizeGuideChartsForCategory,
  hasProductSizeGuide,
  hasSelectableSizes,
  matchProductSizeToRow,
  resolveDefaultSizeGuideChart,
  resolveProductSizeGuide,
  SPORT_SIZE_GUIDE_CHARTS,
} from './sizeGuide';

test('hasSelectableSizes distinguishes multi-size products from single-specification items', () => {
  const willowBat = SEED_PRODUCTS.find((p) => p.id === 'prod-01')!;
  const cricketBall = SEED_PRODUCTS.find((p) => p.id === 'prod-03')!;
  const footballBoots = SEED_PRODUCTS.find((p) => p.id === 'prod-08')!;
  const waterFlask = SEED_PRODUCTS.find((p) => p.id === 'prod-29')!;

  assert.equal(hasSelectableSizes(willowBat), true);
  assert.equal(hasSelectableSizes(footballBoots), true);
  assert.equal(hasSelectableSizes(cricketBall), false);
  assert.equal(hasSelectableSizes(waterFlask), false);
  assert.equal(hasSelectableSizes({ sizes: [] }), false);
  assert.equal(hasSelectableSizes({ sizes: ['  ', 'M'] }), false);
  assert.equal(hasSelectableSizes({ sizes: ['M', 'L'] }), true);
});

test('hasProductSizeGuide triggers for multi-size items and single-size items with configured sizeGuide', () => {
  const badmintonRacket = SEED_PRODUCTS.find((p) => p.id === 'prod-12')!;
  const cricketBall = SEED_PRODUCTS.find((p) => p.id === 'prod-03')!;

  assert.equal(hasSelectableSizes(badmintonRacket), false);
  assert.equal(hasProductSizeGuide(badmintonRacket), true);
  assert.equal(hasProductSizeGuide(cricketBall), false);
  assert.equal(
    hasProductSizeGuide({
      sizes: ['Standard'],
      sizeGuide: { imageUrl: '/src/assets/images/size_chart_cricket_bat_1795709293605.jpg' },
    }),
    true
  );
  assert.equal(hasProductSizeGuide({ sizes: ['Standard'], sizeGuide: {} }), false);
});

test('every sport category has at least one size guide chart', () => {
  const categories: SportCategorySlug[] = [
    'cricket',
    'football',
    'badminton-tennis',
    'gym-fitness',
    'running',
    'sportswear',
    'swimming-outdoor',
    'tech-recovery',
  ];

  for (const cat of categories) {
    const charts = getSizeGuideChartsForCategory(cat);
    assert.ok(charts.length >= 1, `Expected at least one chart for ${cat}`);
    assert.equal(charts[0].category, cat);
  }
  assert.ok(SPORT_SIZE_GUIDE_CHARTS.length >= 8);
});

test('resolveDefaultSizeGuideChart picks the right sport sub-chart dynamically', () => {
  const willowBat = SEED_PRODUCTS.find((p) => p.id === 'prod-01')!;
  const battingGloves = SEED_PRODUCTS.find((p) => p.id === 'prod-02')!;
  const legPads = SEED_PRODUCTS.find((p) => p.id === 'prod-06')!;
  const footballBoots = SEED_PRODUCTS.find((p) => p.id === 'prod-08')!;
  const shinGuards = SEED_PRODUCTS.find((p) => p.id === 'prod-09')!;
  const tennisRacket = SEED_PRODUCTS.find((p) => p.id === 'prod-15')!;
  const liftingGloves = SEED_PRODUCTS.find((p) => p.id === 'prod-18')!;
  const powerBelt = SEED_PRODUCTS.find((p) => p.id === 'prod-20')!;
  const runningSocks = SEED_PRODUCTS.find((p) => p.id === 'prod-22')!;
  const jersey = SEED_PRODUCTS.find((p) => p.id === 'prod-24')!;
  const shorts = SEED_PRODUCTS.find((p) => p.id === 'prod-25')!;

  assert.equal(resolveDefaultSizeGuideChart(willowBat).id, 'cricket-bats');
  assert.equal(resolveDefaultSizeGuideChart(battingGloves).id, 'cricket-protective');
  assert.equal(resolveDefaultSizeGuideChart(legPads).id, 'cricket-protective');
  assert.equal(resolveDefaultSizeGuideChart(footballBoots).id, 'football-boots');
  assert.equal(resolveDefaultSizeGuideChart(shinGuards).id, 'football-shinguards');
  assert.equal(resolveDefaultSizeGuideChart(tennisRacket).id, 'badminton-tennis-grips');
  assert.equal(resolveDefaultSizeGuideChart(liftingGloves).id, 'gym-gloves');
  assert.equal(resolveDefaultSizeGuideChart(powerBelt).id, 'gym-belts');
  assert.equal(resolveDefaultSizeGuideChart(runningSocks).id, 'running-footwear-socks');
  assert.equal(resolveDefaultSizeGuideChart(jersey).id, 'sportswear-tops');
  assert.equal(resolveDefaultSizeGuideChart(shorts).id, 'sportswear-shorts');
});

test('resolveProductSizeGuide prioritizes product table/image assets and supports image-only configs', () => {
  const willowBat = SEED_PRODUCTS.find((p) => p.id === 'prod-01')!;
  const batResolved = resolveProductSizeGuide(willowBat);
  assert.equal(batResolved.source, 'product');
  assert.equal(batResolved.defaultView, 'table');
  assert.ok(batResolved.customChart);
  assert.equal(batResolved.customChart?.id, 'product-configured');
  assert.ok(batResolved.imageAsset?.url.includes('size_chart_cricket_bat'));

  const badmintonRacket = SEED_PRODUCTS.find((p) => p.id === 'prod-12')!;
  const racketResolved = resolveProductSizeGuide(badmintonRacket);
  assert.equal(racketResolved.source, 'product');
  assert.equal(racketResolved.defaultView, 'table');
  assert.equal(racketResolved.imageAsset, null);
  assert.equal(racketResolved.customChart?.rows[0].size, '4U G5 (Pre-strung 24 lbs)');

  const battingGloves = SEED_PRODUCTS.find((p) => p.id === 'prod-02')!;
  const glovesResolved = resolveProductSizeGuide(battingGloves);
  assert.equal(glovesResolved.source, 'category-default');
  assert.equal(glovesResolved.customChart, null);
  assert.equal(glovesResolved.categoryFallbackChart.id, 'cricket-protective');

  const imageOnlyResolved = resolveProductSizeGuide({
    category: 'sportswear',
    categoryLabel: 'Sportswear',
    name: 'Team Tracksuit',
    sku: 'GPL-SPT-TS-1',
    sizes: ['M', 'L'],
    sizeGuide: {
      imageUrl: '/src/assets/images/size_chart_sportswear_fit_1795709294399.jpg',
      imageCaption: 'Visual garment blueprint',
    },
  });
  assert.equal(imageOnlyResolved.source, 'product');
  assert.equal(imageOnlyResolved.customChart, null);
  assert.equal(imageOnlyResolved.defaultView, 'image');
  assert.equal(imageOnlyResolved.imageAsset?.caption, 'Visual garment blueprint');
});

test('matchProductSizeToRow and formatGuideValue map available product sizes and cm/in units cleanly', () => {
  assert.equal(matchProductSizeToRow(['Short Handle (SH)', 'Long Handle (LH)'], 'Short Handle (SH)'), 'Short Handle (SH)');
  assert.equal(matchProductSizeToRow(['EU 40', 'EU 41', 'EU 42'], 'EU 41'), 'EU 41');
  assert.equal(matchProductSizeToRow(['M', 'L', 'XL'], 'S'), null);
  assert.equal(matchProductSizeToRow(['S', 'M', 'L', 'XL', 'XXL'], 'L'), 'L');
  assert.equal(matchProductSizeToRow(['S', 'M', 'L', 'XL', 'XXL'], 'XL'), 'XL');
  assert.equal(matchProductSizeToRow(['S', 'M', 'L', 'XL', 'XXL'], 'XXL'), 'XXL');
  assert.equal(matchProductSizeToRow(['Adult', 'Youth'], 'Youth / Junior'), 'Youth');
  assert.equal(matchProductSizeToRow(['S (26–31")', 'M (30–35")'], 'M (30–35")'), 'M (30–35")');

  assert.equal(formatGuideValue({ cm: '85.1 cm', in: '33.5 in' }, 'cm'), '85.1 cm');
  assert.equal(formatGuideValue({ cm: '85.1 cm', in: '33.5 in' }, 'in'), '33.5 in');
  assert.equal(formatGuideValue('UK 7', 'in'), 'UK 7');
  assert.equal(formatGuideValue(undefined, 'cm'), '—');
});
