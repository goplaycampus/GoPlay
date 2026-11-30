import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Globe2, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { TRANSLATIONS } from '../data/i18n';
import type { Language, Product } from '../types';
import { getRecommendedProductsForHistory, type ShopQuickPreset } from '../utils/commerce';
import { DynamicHeroBanner } from './DynamicHeroBanner';
import type { AppPage } from './Header';
import { MatchKitBuilder } from './MatchKitBuilder';
import { ProductCard } from './ProductCard';
import { ProductImage } from './ProductImage';

interface HomePageProps {
  products: Product[];
  recentlyViewedProducts?: Product[];
  lang: Language;
  wishlistIds: string[];
  comparedIds?: string[];
  onToggleWishlist: (id: string) => void;
  onToggleCompare?: (p: Product) => void;
  onSelectProduct: (p: Product) => void;
  onQuickAdd: (p: Product) => void;
  onAddKitToCart: (products: Product[], promoCode: string) => void;
  onOpenGearFinder: () => void;
  onClearRecentlyViewed?: () => void;
  onNavigate: (page: AppPage, opts?: { category?: string; preset?: ShopQuickPreset }) => void;
}

type DiscoveryTab = 'ready' | 'preorder' | 'bestsellers' | 'new';

export function HomePage({
  products,
  recentlyViewedProducts = [],
  lang,
  wishlistIds,
  comparedIds = [],
  onToggleWishlist,
  onToggleCompare,
  onSelectProduct,
  onQuickAdd,
  onAddKitToCart,
  onOpenGearFinder,
  onClearRecentlyViewed,
  onNavigate,
}: HomePageProps) {
  const [activeTab, setActiveTab] = useState<DiscoveryTab>('ready');
  const t = (key: string) => TRANSLATIONS[lang][key] || key;

  const filteredDiscovery = products
    .filter((p) => {
      if (activeTab === 'ready') return p.availabilityStatus === 'In Stock';
      if (activeTab === 'preorder') return p.availabilityStatus === 'Pre-order';
      if (activeTab === 'bestsellers') return Boolean(p.isBestSeller || p.featured);
      if (activeTab === 'new') return Boolean(p.isNewArrival);
      return true;
    })
    .slice(0, 6);

  const recommendations = useMemo(
    () => getRecommendedProductsForHistory(products, recentlyViewedProducts, 4),
    [products, recentlyViewedProducts]
  );

  return (
    <div className="bg-[var(--gp-bg-canvas)] dark:bg-[#0E0E0E] transition-colors duration-200">
      {/* 1. Dynamic Campaign Hero Banner */}
      <DynamicHeroBanner
        products={products}
        lang={lang}
        onNavigateTarget={(target) =>
          onNavigate(target.page, {
            category: target.category,
            preset: target.preset,
          })
        }
        onSelectProduct={onSelectProduct}
      />

      {/* 2. Featured Sports Categories */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] dark:text-[#F5F5F5] tracking-tight">
              {t('home.categoriesTitle')}
            </h2>
            <p className="mt-1.5 text-sm text-[#525252] dark:text-[#A3A3A3]">{t('home.categoriesSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5] hover:underline decoration-[#B7F500] decoration-2 underline-offset-4 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            View All Categories →
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => onNavigate('shop', { category: cat.slug })}
              className="group text-left bg-[#F4F4F4] dark:bg-[#171717] border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#111111] dark:hover:border-[#B7F500]"
            >
              <ProductImage src={cat.image} alt={cat.name} aspectClass="aspect-[4/3]" />
              <div className="p-4 bg-white dark:bg-[#151515]">
                <h3 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5] group-hover:underline decoration-[#B7F500] decoration-2 underline-offset-4">
                  {lang === 'bn' ? cat.nameBn : cat.name}
                </h3>
                <p className="mt-1 text-xs text-[#525252] dark:text-[#A3A3A3] line-clamp-1">{cat.itemFocus}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Curated Product Discovery */}
      <section className="bg-[var(--gp-bg-surface)] dark:bg-[#121212] border-y border-[var(--gp-border-subtle)] dark:border-[#242424] py-16">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] dark:text-[#F5F5F5] tracking-tight">
                {t('home.discoveryTitle')}
              </h2>
              <p className="mt-1 text-sm text-[#525252] dark:text-[#A3A3A3]">
                Sample launch catalogue · Every listing states real-time stock or pre-order status.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-white dark:bg-[#1C1C1C] border border-[#E5E5E5] dark:border-[#2E2E2E] rounded-lg self-start">
              {(
                [
                  { id: 'ready', label: 'Ready Stock' },
                  { id: 'preorder', label: 'Pre-order' },
                  { id: 'bestsellers', label: 'Featured' },
                  { id: 'new', label: 'New Arrivals' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    activeTab === tab.id
                      ? 'bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111]'
                      : 'text-[#525252] dark:text-[#A3A3A3] hover:text-[#111111] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDiscovery.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                lang={lang}
                wishlisted={wishlistIds.includes(product.id)}
                compared={comparedIds.includes(product.id)}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
                onSelectProduct={onSelectProduct}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>

          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#111111] dark:bg-[#1F1F1F] text-white border border-transparent dark:border-[#353535] text-sm font-semibold hover:bg-[#292929] dark:hover:bg-[#2A2A2A] transition-colors"
            >
              <span>Browse Full {products.length}-Item Catalogue</span>
              <ArrowRight className="w-4 h-4 text-[#B7F500]" />
            </button>
          </div>
        </div>
      </section>

      {/* 3a. Interactive Match-Day Kit Builder & Gear Finder */}
      <MatchKitBuilder
        products={products}
        lang={lang}
        onSelectProduct={onSelectProduct}
        onAddKitToCart={onAddKitToCart}
        onOpenGearFinder={onOpenGearFinder}
      />

      {/* 3b. Recently Viewed Products (up to 5, persisted in localStorage) */}
      {recentlyViewedProducts.length > 0 && (
        <section
          aria-label="Recently Viewed"
          data-testid="recently-viewed-section"
          className="border-b border-[#E5E5E5] dark:border-[#242424] bg-white dark:bg-[#0E0E0E] py-14"
        >
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#525252] dark:text-[#A3A3A3] mb-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#111111] dark:text-[#B7F500]" />
                  <span>History · {recentlyViewedProducts.length} of 5</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] dark:text-[#F5F5F5] tracking-tight">
                  {t('home.recentlyViewedTitle')}
                </h2>
                <p className="mt-1 text-sm text-[#525252] dark:text-[#A3A3A3]">{t('home.recentlyViewedSubtitle')}</p>
              </div>

              <div className="flex items-center gap-4 self-start sm:self-auto">
                {onClearRecentlyViewed && (
                  <button
                    type="button"
                    onClick={onClearRecentlyViewed}
                    className="text-xs font-semibold text-[#525252] dark:text-[#A3A3A3] hover:text-[#111111] dark:hover:text-white underline underline-offset-4 whitespace-nowrap"
                  >
                    {t('home.clearHistory')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('shop')}
                  className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5] hover:underline decoration-[#B7F500] decoration-2 underline-offset-4 whitespace-nowrap"
                >
                  Shop All →
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {recentlyViewedProducts.slice(0, 5).map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  lang={lang}
                  wishlisted={wishlistIds.includes(product.id)}
                  compared={comparedIds.includes(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onToggleCompare={onToggleCompare}
                  onSelectProduct={onSelectProduct}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3c. Recommended for You (based on tags & categories from recently viewed items) */}
      {recommendations.items.length > 0 && (
        <section
          aria-label="Recommended for You"
          data-testid="recommended-for-you-section"
          data-personalized={recommendations.isPersonalized ? 'true' : 'false'}
          className="border-b border-[#E5E5E5] dark:border-[#242424] bg-[var(--gp-bg-surface)] dark:bg-[#121212] py-14"
        >
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#525252] dark:text-[#A3A3A3] mb-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#111111] dark:text-[#B7F500]" />
                  {recommendations.isPersonalized ? (
                    <span data-testid="recommended-context-label">
                      Based on recent views · {recommendations.contextSignals.join(' · ')}
                    </span>
                  ) : (
                    <span data-testid="recommended-context-label">
                      Starter Picks · View any item to personalize
                    </span>
                  )}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] dark:text-[#F5F5F5] tracking-tight">
                  {t('home.recommendedTitle')}
                </h2>
                <p className="mt-1 text-sm text-[#525252] dark:text-[#A3A3A3]">
                  {recommendations.isPersonalized
                    ? t('home.recommendedSubtitle')
                    : 'Popular ready-stock essentials to get started — click any product to tailor suggestions by sport and gear tags.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    'shop',
                    recommendations.primaryCategory
                      ? { category: recommendations.primaryCategory }
                      : undefined
                  )
                }
                className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5] hover:underline decoration-[#B7F500] decoration-2 underline-offset-4 whitespace-nowrap self-start sm:self-auto"
              >
                {recommendations.primaryCategoryLabel
                  ? `Explore ${recommendations.primaryCategoryLabel} →`
                  : 'Explore Catalogue →'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recommendations.items.map(({ product, reason }) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  lang={lang}
                  wishlisted={wishlistIds.includes(product.id)}
                  compared={comparedIds.includes(product.id)}
                  recommendationReason={reason}
                  onToggleWishlist={onToggleWishlist}
                  onToggleCompare={onToggleCompare}
                  onSelectProduct={onSelectProduct}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. Special Product Sourcing Callout */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-6 py-16">
        <div className="bg-[#111111] dark:bg-[#171717] border border-transparent dark:border-[#2C2C2C] text-white rounded-xl p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8">
            <p className="text-xs font-semibold text-[#B7F500] mb-2">
              GoPlay Special Product Sourcing
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight [text-wrap:balance]">
              {t('home.sourcingHeadline')}
            </h2>
            <p className="mt-3 text-base text-white/80 max-w-2xl leading-relaxed">
              {t('home.sourcingSubtitle')} Submit a product name, photo, or URL along with your BDT budget. Our team checks supplier authenticity and sends an itemized written quotation before you commit.
            </p>
          </div>
          <div className="lg:col-span-4 flex lg:justify-end">
            <button
              type="button"
              onClick={() => onNavigate('request')}
              className="inline-flex items-center gap-2 px-6 py-4 rounded-md bg-[#B7F500] text-[#111111] font-display font-bold text-sm hover:bg-[#a6df00] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{t('home.sourcingCta')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 5. Trust Pillars & Buying Guidance */}
      <section className="border-t border-[#E5E5E5] dark:border-[#242424] py-16">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] dark:text-[#F5F5F5]">
              {t('home.trustTitle')}
            </h2>
            <p className="mt-2 text-sm text-[#525252] dark:text-[#A3A3A3]">
              Designed for athletes, students, coaches, and sports academies across Bangladesh.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-6 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515]">
              <CheckCircle2 className="w-6 h-6 text-[#111111] dark:text-[#B7F500] mb-4" />
              <h3 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5]">{t('trust.1.title')}</h3>
              <p className="mt-2 text-sm text-[#525252] dark:text-[#A3A3A3] leading-relaxed">{t('trust.1.desc')}</p>
            </div>
            <div className="p-6 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515]">
              <Globe2 className="w-6 h-6 text-[#111111] dark:text-[#B7F500] mb-4" />
              <h3 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5]">{t('trust.2.title')}</h3>
              <p className="mt-2 text-sm text-[#525252] dark:text-[#A3A3A3] leading-relaxed">{t('trust.2.desc')}</p>
            </div>
            <div className="p-6 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515]">
              <Truck className="w-6 h-6 text-[#111111] dark:text-[#B7F500] mb-4" />
              <h3 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5]">{t('trust.3.title')}</h3>
              <p className="mt-2 text-sm text-[#525252] dark:text-[#A3A3A3] leading-relaxed">{t('trust.3.desc')}</p>
            </div>
            <div className="p-6 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515]">
              <ShieldCheck className="w-6 h-6 text-[#111111] dark:text-[#B7F500] mb-4" />
              <h3 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5]">{t('trust.4.title')}</h3>
              <p className="mt-2 text-sm text-[#525252] dark:text-[#A3A3A3] leading-relaxed">{t('trust.4.desc')}</p>
            </div>
          </div>

          <div className="mt-10 pt-8 border-t border-[#E5E5E5] dark:border-[#242424] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5]">
                Supplying a Club, Academy, School, or University?
              </h3>
              <p className="text-sm text-[#525252] dark:text-[#A3A3A3]">
                Submit bulk equipment lists and receive structured institutional BDT quotations.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('help')}
                className="px-4 py-2.5 rounded-md border border-[#D4D4D4] dark:border-[#383838] text-sm font-semibold text-[#111111] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#1F1F1F] whitespace-nowrap"
              >
                Read Buying Guides
              </button>
              <button
                type="button"
                onClick={() => onNavigate('b2b')}
                className="px-4 py-2.5 rounded-md bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] text-sm font-semibold hover:bg-[#292929] dark:hover:bg-[#a6df00] whitespace-nowrap"
              >
                B2B &amp; Club Supply
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
