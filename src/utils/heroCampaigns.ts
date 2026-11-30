import { IMG_BADMINTON, IMG_CRICKET, IMG_FOOTBALL, IMG_HERO } from '../data/catalog';
import { TRANSLATIONS } from '../data/i18n';
import type { Language, Product, SportCategorySlug } from '../types';
import { calculateDiscountPct, formatBDT, getEffectiveProductPrice, type ShopQuickPreset } from './commerce';

export type HeroCampaignKind = 'season' | 'sale' | 'preorder' | 'all-sports';

export interface HeroCampaignActionTarget {
  page: 'shop' | 'preorder' | 'request';
  category?: SportCategorySlug;
  preset?: ShopQuickPreset;
}

export interface HeroCampaignSlide {
  id: string;
  indexLabel: string;
  kind: HeroCampaignKind;
  tabLabel: string;
  kicker: string;
  headline: string;
  subtitle: string;
  windowLabel: string;
  metricsLine: string;
  image: string;
  imageAlt: string;
  primaryCtaLabel: string;
  primaryTarget: HeroCampaignActionTarget;
  secondaryCtaLabel: string;
  secondaryTarget: HeroCampaignActionTarget;
  spotlightProduct: Product | null;
}

export interface SeasonalSportContext {
  category: SportCategorySlug;
  image: string;
  seasonEn: string;
  seasonBn: string;
  tabLabelEn: string;
  tabLabelBn: string;
  headlineEn: string;
  headlineBn: string;
  subtitleEn: string;
  subtitleBn: string;
  ctaEn: string;
  ctaBn: string;
  imageAlt: string;
}

export function resolveSeasonalSportContext(referenceDate: Date = new Date()): SeasonalSportContext {
  const month = referenceDate.getUTCMonth();

  // Nov - Feb: Winter Badminton & Court Season across Bangladesh
  if (month === 10 || month === 11 || month === 0 || month === 1) {
    return {
      category: 'badminton-tennis',
      image: IMG_BADMINTON,
      seasonEn: 'Winter Court Season · Nov – Feb',
      seasonBn: 'শীতকালীন কোর্ট মৌসুম · নভেম্বর – ফেব্রুয়ারি',
      tabLabelEn: 'Winter Court',
      tabLabelBn: 'উইন্টার কোর্ট',
      headlineEn: 'WINTER COURT & BADMINTON SEASON IS LIVE.',
      headlineBn: 'শীতকালীন ব্যাডমিন্টন ও কোর্ট মৌসুম শুরু।',
      subtitleEn:
        'Tournament-grade 4U carbon rackets, goose-feather shuttlecocks, and non-marking court essentials ready for evening floodlit play.',
      subtitleBn:
        'টুর্নামেন্ট মানের ৪ইউ কার্বন র‍্যাকেট, ফেদার শাটলকক ও নন-মার্কিং কোর্ট সরঞ্জাম এখন রেডি স্টকে।',
      ctaEn: 'Shop Winter Court',
      ctaBn: 'ব্যাডমিন্টন গিয়ার দেখুন',
      imageAlt: 'Badminton racket and shuttlecocks arranged on an indoor court under crisp arena lighting',
    };
  }

  // Mar - May: Summer League & Club Cricket Season
  if (month >= 2 && month <= 4) {
    return {
      category: 'cricket',
      image: IMG_CRICKET,
      seasonEn: 'Club Cricket Season · Mar – May',
      seasonBn: 'ক্লাব ক্রিকেট মৌসুম · মার্চ – মে',
      tabLabelEn: 'Cricket Season',
      tabLabelBn: 'ক্রিকেট মৌসুম',
      headlineEn: 'GEAR UP FOR LEAGUE & TAPE-TENNIS CRICKET.',
      headlineBn: 'লিগ ও টেপ-টেনিস ক্রিকেটের পূর্ণ প্রস্তুতি।',
      subtitleEn:
        'Seasoned Kashmir willow bats, alum-tanned match balls, and breathable protective pads built for Bangladesh match days.',
      subtitleBn:
        'সিজনড কাশ্মীর উইলো ব্যাট, ম্যাচ লেদার বল এবং সুরক্ষা সরঞ্জাম এখন সরাসরি ডেলিভারির জন্য প্রস্তুত।',
      ctaEn: 'Shop Cricket Gear',
      ctaBn: 'ক্রিকেট গিয়ার দেখুন',
      imageAlt: 'Seasoned willow cricket bat, leather ball, and batting gloves on training turf',
    };
  }

  // Jun - Oct: Monsoon Turf & Football Season
  return {
    category: 'football',
    image: IMG_FOOTBALL,
    seasonEn: 'Monsoon Pitch Season · Jun – Oct',
    seasonBn: 'বর্ষাকালীন টার্ফ ও ফুটবল মৌসুম',
    tabLabelEn: 'Turf Football',
    tabLabelBn: 'টার্ফ ফুটবল',
    headlineEn: 'BUILT FOR WET-PITCH & TURF MATCH NIGHTS.',
    headlineBn: 'টার্ফ ও বর্ষার মাঠের ম্যাচের জন্য তৈরি।',
    subtitleEn:
      'Thermo-bonded water-resistant match balls, high-grip turf boots, and breathable club training kits dispatched nationwide.',
    subtitleBn:
      'থার্মো-বন্ডেড ম্যাচ বল, টার্ফ বুট এবং ক্লাব ট্রেনিং জার্সি সারা দেশে ডেলিভারি।',
    ctaEn: 'Shop Football Gear',
    ctaBn: 'ফুটবল গিয়ার দেখুন',
    imageAlt: 'Thermo-bonded match football and turf boots on dark athletic pitch',
  };
}

export function formatCampaignWindowLabel(
  endsAtIso: string,
  lang: Language,
  referenceDate: Date = new Date()
): string {
  const endMs = Date.parse(endsAtIso);
  if (!Number.isFinite(endMs)) {
    return lang === 'bn' ? 'সীমিত সময়ের অফার' : 'Seasonal Window';
  }
  const diffMs = endMs - referenceDate.getTime();
  if (diffMs <= 0) {
    return lang === 'bn' ? 'চলমান মৌসুমি অফার' : 'Active Season Offer';
  }
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;

  if (days >= 1) {
    return lang === 'bn' ? `বাকি ${days} দিন ${hours} ঘণ্টা` : `Ends in ${days}d ${hours}h`;
  }
  if (hours >= 1) {
    return lang === 'bn' ? `বাকি ${hours} ঘণ্টা` : `Ends in ${hours}h`;
  }
  return lang === 'bn' ? 'আজই শেষ হচ্ছে' : 'Ends today';
}

function getMonthWindowIsoEnd(referenceDate: Date): string {
  const year = referenceDate.getUTCFullYear();
  const month = referenceDate.getUTCMonth();
  // End of the current month UTC (23:59:59)
  const endOfMonth = new Date(Date.UTC(year, month + 1, 0, 23, 59, 59));
  return endOfMonth.toISOString();
}

export function buildHeroCampaignSlides(
  products: Product[],
  lang: Language,
  referenceDate: Date = new Date()
): HeroCampaignSlide[] {
  const t = (key: string) => TRANSLATIONS[lang][key] || key;
  const season = resolveSeasonalSportContext(referenceDate);
  const monthEndIso = getMonthWindowIsoEnd(referenceDate);
  const windowStr = formatCampaignWindowLabel(monthEndIso, lang, referenceDate);

  // 1. Seasonal Sport Campaign
  const seasonProducts = products.filter(
    (p) =>
      p.category === season.category &&
      (p.availabilityStatus === 'In Stock' || p.availabilityStatus === 'Pre-order')
  );
  const seasonSpotlight =
    seasonProducts.find((p) => p.availabilityStatus === 'In Stock' && p.featured) ||
    seasonProducts.find((p) => p.availabilityStatus === 'In Stock') ||
    seasonProducts[0] ||
    null;
  const seasonMinPrice = seasonProducts.reduce((min, p) => {
    const eff = getEffectiveProductPrice(p);
    return eff < min ? eff : min;
  }, Number.POSITIVE_INFINITY);

  const seasonMetrics =
    seasonProducts.length > 0 && Number.isFinite(seasonMinPrice)
      ? lang === 'bn'
        ? `${seasonProducts.length}টি বাছাইকৃত পণ্য · শুরু ${formatBDT(seasonMinPrice)} থেকে`
        : `${seasonProducts.length} Curated Picks · Starting ${formatBDT(seasonMinPrice)}`
      : lang === 'bn'
      ? 'টুর্নামেন্ট ও অনুশীলনের সরঞ্জাম'
      : 'Match & Training Essentials';

  const seasonSlide: HeroCampaignSlide = {
    id: 'campaign-season',
    indexLabel: '01',
    kind: 'season',
    tabLabel: lang === 'bn' ? season.tabLabelBn : season.tabLabelEn,
    kicker: lang === 'bn' ? season.seasonBn : season.seasonEn,
    headline: lang === 'bn' ? season.headlineBn : season.headlineEn,
    subtitle: lang === 'bn' ? season.subtitleBn : season.subtitleEn,
    windowLabel: lang === 'bn' ? 'রেডি স্টক ডিসপ্যাচ · ২–৩ দিন' : 'Ready-Stock Dispatch · 2–3 Days',
    metricsLine: seasonMetrics,
    image: season.image,
    imageAlt: season.imageAlt,
    primaryCtaLabel: lang === 'bn' ? season.ctaBn : season.ctaEn,
    primaryTarget: { page: 'shop', category: season.category },
    secondaryCtaLabel: lang === 'bn' ? 'সব খেলা দেখুন' : 'Browse All Sports',
    secondaryTarget: { page: 'shop' },
    spotlightProduct: seasonSpotlight,
  };

  // 2. Seasonal Sales Campaign (computed strictly from real catalog discountPrice values)
  const saleProducts = products
    .filter((p) => calculateDiscountPct(p.sellingPrice, p.discountPrice) > 0)
    .sort(
      (a, b) =>
        calculateDiscountPct(b.sellingPrice, b.discountPrice) -
        calculateDiscountPct(a.sellingPrice, a.discountPrice)
    );
  const topSaleProduct = saleProducts[0] || null;
  const maxDiscountPct = topSaleProduct
    ? calculateDiscountPct(topSaleProduct.sellingPrice, topSaleProduct.discountPrice)
    : 0;

  const saleSlide: HeroCampaignSlide = {
    id: 'campaign-sale',
    indexLabel: '02',
    kind: 'sale',
    tabLabel: lang === 'bn' ? 'সিজনাল সেল' : 'Seasonal Sale',
    kicker:
      lang === 'bn'
        ? `সিজনাল গিয়ার সেল · সর্বোচ্চ ${maxDiscountPct || 10}% ছাড়`
        : `Seasonal Gear Sale · Up to ${maxDiscountPct || 10}% Off`,
    headline:
      lang === 'bn'
        ? `রেডি-স্টক গিয়ারে সরাসরি মূল্যছাড় — সর্বোচ্চ ${maxDiscountPct || 10}% সাশ্রয়।`
        : `SEASONAL SAVINGS ON READY-STOCK MATCH GEAR.`,
    subtitle:
      lang === 'bn'
        ? 'ব্যাট, ফুটবল, র‍্যাকেট ও পারফরম্যান্স জার্সিতে সীমিত সময়ের মূল্যছাড়। কোড GOPLAY100 ব্যবহারে অতিরিক্ত ৳১০০ ছাড়।'
        : 'Marked-down match equipment across cricket, football, badminton, and apparel — apply promo GOPLAY100 at checkout for ৳100 extra off.',
    windowLabel: windowStr,
    metricsLine:
      saleProducts.length > 0
        ? lang === 'bn'
          ? `${saleProducts.length}টি ডিসকাউন্ট পণ্য · রেডি-স্টক`
          : `${saleProducts.length} Marked-Down Items · Up to ${maxDiscountPct}% Off`
        : lang === 'bn'
        ? 'বাছাইকৃত ক্রীড়া সরঞ্জামে ছাড়'
        : 'Verified BDT Price Drops',
    image: topSaleProduct?.images[0] || IMG_CRICKET,
    imageAlt: topSaleProduct
      ? `${topSaleProduct.name} featured in GoPlay seasonal sale`
      : 'Sports equipment featured in GoPlay seasonal sale',
    primaryCtaLabel: lang === 'bn' ? 'সেল অফার দেখুন' : 'Shop Seasonal Sale',
    primaryTarget: { page: 'shop', preset: 'sale' },
    secondaryCtaLabel: lang === 'bn' ? 'গিফট কার্ড ব্যবহার' : 'Request Custom Gear',
    secondaryTarget: { page: 'request' },
    spotlightProduct: topSaleProduct,
  };

  // 3. Limited-Time Pre-Order Deals Campaign
  const preOrderProducts = products.filter((p) => p.availabilityStatus === 'Pre-order');
  const preOrderSpotlight =
    preOrderProducts.find((p) => p.featured) || preOrderProducts[0] || null;
  const preOrderMinPrice = preOrderProducts.reduce((min, p) => {
    const eff = getEffectiveProductPrice(p);
    return eff < min ? eff : min;
  }, Number.POSITIVE_INFINITY);

  const preOrderSlide: HeroCampaignSlide = {
    id: 'campaign-preorder',
    indexLabel: '03',
    kind: 'preorder',
    tabLabel: lang === 'bn' ? 'প্রি-অর্ডার ব্যাচ' : 'Pre-Order Deals',
    kicker:
      lang === 'bn'
        ? 'সীমিত সময়ের প্রি-অর্ডার ব্যাচ · যাচাইকৃত সাপ্লায়ার'
        : 'Limited-Time Pre-Order Window · Direct Supplier Batch',
    headline:
      lang === 'bn'
        ? 'প্রো-গ্রেড ইংলিশ উইলো ও ইমপোর্ট বুট প্রি-অর্ডার করুন।'
        : 'RESERVE PRO ENGLISH WILLOW & IMPORTED MATCH BOOTS.',
    subtitle:
      lang === 'bn'
        ? 'স্বচ্ছ ডেলিভারি সময়সীমা ও লিখিত বিডিটি মূল্যে অর্ডার-ভিত্তিক সোর্সিং। ব্যাচ ক্লোজ হওয়ার আগেই বুক করুন।'
        : 'Lock verified BDT pricing on specialist imports with transparent delivery timelines and tracked sourcing milestones from confirmation to doorstep.',
    windowLabel:
      lang === 'bn' ? `ব্যাচ ক্লোজ · ${windowStr}` : `Batch Closing · ${windowStr}`,
    metricsLine:
      preOrderProducts.length > 0 && Number.isFinite(preOrderMinPrice)
        ? lang === 'bn'
          ? `${preOrderProducts.length}টি প্রো প্রি-অর্ডার আইটেম · শুরু ${formatBDT(preOrderMinPrice)}`
          : `${preOrderProducts.length} Pre-Order Exclusives · From ${formatBDT(preOrderMinPrice)}`
        : lang === 'bn'
        ? 'যাচাইকৃত আন্তর্জাতিক সাপ্লায়ার সোর্সিং'
        : 'Verified International Sourcing',
    image: preOrderSpotlight?.images[0] || IMG_FOOTBALL,
    imageAlt: preOrderSpotlight
      ? `${preOrderSpotlight.name} pre-order spotlight`
      : 'Pro-grade imported sports equipment batch',
    primaryCtaLabel: lang === 'bn' ? 'প্রি-অর্ডার ডিল দেখুন' : 'Explore Pre-Orders',
    primaryTarget: { page: 'preorder' },
    secondaryCtaLabel: lang === 'bn' ? 'কাস্টম গিয়ার অনুরোধ' : 'Request Any Gear',
    secondaryTarget: { page: 'request' },
    spotlightProduct: preOrderSpotlight,
  };

  // 4. All-Sport Bangladesh Overview Slide (preserves core hero brand statement & dual CTAs)
  const bestSeller =
    products.find((p) => p.isBestSeller && p.availabilityStatus === 'In Stock') ||
    products[0] ||
    null;

  const allSportsSlide: HeroCampaignSlide = {
    id: 'campaign-all-sports',
    indexLabel: '04',
    kind: 'all-sports',
    tabLabel: lang === 'bn' ? 'সকল ক্রীড়া' : 'All Sports',
    kicker: 'GoPlay Bangladesh · Gear Up. Get Out. Go Play.',
    headline: t('hero.headline'),
    subtitle: t('hero.subtitle'),
    windowLabel:
      lang === 'bn' ? '৮টি বিভাগ · দেশব্যাপী ডেলিভারি' : '8 Sports Categories · Nationwide Delivery',
    metricsLine:
      lang === 'bn'
        ? `${products.length}টি যাচাইকৃত পণ্য · ফ্রি শিপিং ৳৩,৫০০+`
        : `${products.length} Catalogue Listings · Free Shipping Over ৳3,500`,
    image: IMG_HERO,
    imageAlt: 'Athlete training with cricket bat and football inside a modern dark concrete training facility',
    primaryCtaLabel: t('hero.ctaPrimary'),
    primaryTarget: { page: 'shop' },
    secondaryCtaLabel: t('hero.ctaSecondary'),
    secondaryTarget: { page: 'request' },
    spotlightProduct: bestSeller,
  };

  return [seasonSlide, saleSlide, preOrderSlide, allSportsSlide];
}
