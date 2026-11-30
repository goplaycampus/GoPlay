import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_PRODUCTS } from '../data/catalog';
import {
  buildHeroCampaignSlides,
  formatCampaignWindowLabel,
  resolveSeasonalSportContext,
} from './heroCampaigns';

test('resolveSeasonalSportContext maps Bangladesh sports seasons across calendar months', () => {
  const novWinter = resolveSeasonalSportContext(new Date('2026-11-26T12:00:00Z'));
  assert.equal(novWinter.category, 'badminton-tennis');

  const janWinter = resolveSeasonalSportContext(new Date('2026-01-15T12:00:00Z'));
  assert.equal(janWinter.category, 'badminton-tennis');

  const aprCricket = resolveSeasonalSportContext(new Date('2026-04-10T12:00:00Z'));
  assert.equal(aprCricket.category, 'cricket');

  const augFootball = resolveSeasonalSportContext(new Date('2026-08-20T12:00:00Z'));
  assert.equal(augFootball.category, 'football');
});

test('formatCampaignWindowLabel renders deterministic remaining windows in EN and BN', () => {
  const ref = new Date('2026-11-26T12:00:00Z');
  assert.equal(
    formatCampaignWindowLabel('2026-11-30T23:59:59Z', 'en', ref),
    'Ends in 4d 11h'
  );
  assert.equal(
    formatCampaignWindowLabel('2026-11-26T18:00:00Z', 'en', ref),
    'Ends in 6h'
  );
  assert.equal(
    formatCampaignWindowLabel('2026-11-20T00:00:00Z', 'en', ref),
    'Active Season Offer'
  );
  assert.match(formatCampaignWindowLabel('2026-11-30T23:59:59Z', 'bn', ref), /বাকি 4 দিন/);
});

test('buildHeroCampaignSlides derives season, sale, preorder, and all-sports campaigns from catalog', () => {
  const ref = new Date('2026-11-26T12:00:00Z');
  const slidesEn = buildHeroCampaignSlides(SEED_PRODUCTS, 'en', ref);
  assert.equal(slidesEn.length, 4);

  const [seasonSlide, saleSlide, preOrderSlide, allSportsSlide] = slidesEn;

  // 1. Seasonal winter court campaign targets badminton-tennis
  assert.equal(seasonSlide.kind, 'season');
  assert.equal(seasonSlide.primaryTarget.page, 'shop');
  assert.equal(seasonSlide.primaryTarget.category, 'badminton-tennis');
  assert.equal(seasonSlide.spotlightProduct?.category, 'badminton-tennis');

  // 2. Seasonal sale campaign routes to shop 'sale' preset and finds discounted item
  assert.equal(saleSlide.kind, 'sale');
  assert.equal(saleSlide.primaryTarget.page, 'shop');
  assert.equal(saleSlide.primaryTarget.preset, 'sale');
  assert.ok(saleSlide.spotlightProduct);
  assert.ok(
    saleSlide.spotlightProduct.discountPrice !== undefined &&
      saleSlide.spotlightProduct.discountPrice < saleSlide.spotlightProduct.sellingPrice
  );
  assert.match(saleSlide.metricsLine, /Marked-Down Items/);

  // 3. Pre-order campaign routes to 'preorder' and spotlights an active Pre-order item
  assert.equal(preOrderSlide.kind, 'preorder');
  assert.equal(preOrderSlide.primaryTarget.page, 'preorder');
  assert.equal(preOrderSlide.spotlightProduct?.availabilityStatus, 'Pre-order');
  assert.match(preOrderSlide.windowLabel, /Ends in 4d 11h/);

  // 4. All-sports overview preserves main GoPlay headline and Request CTA
  assert.equal(allSportsSlide.kind, 'all-sports');
  assert.equal(allSportsSlide.primaryTarget.page, 'shop');
  assert.equal(allSportsSlide.secondaryTarget.page, 'request');

  // Bangla localization switches all labels and headlines cleanly
  const slidesBn = buildHeroCampaignSlides(SEED_PRODUCTS, 'bn', ref);
  assert.equal(slidesBn.length, 4);
  assert.notEqual(slidesBn[0].headline, slidesEn[0].headline);
  assert.notEqual(slidesBn[1].primaryCtaLabel, slidesEn[1].primaryCtaLabel);
});
