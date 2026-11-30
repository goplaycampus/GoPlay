import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Sparkles } from 'lucide-react';
import type { Language, Product } from '../types';
import { calculateDiscountPct, formatBDT, getEffectiveProductPrice } from '../utils/commerce';
import {
  buildHeroCampaignSlides,
  type HeroCampaignActionTarget,
} from '../utils/heroCampaigns';

interface DynamicHeroBannerProps {
  products: Product[];
  lang: Language;
  onNavigateTarget: (target: HeroCampaignActionTarget) => void;
  onSelectProduct: (product: Product) => void;
  autoRotateMs?: number;
}

export function DynamicHeroBanner({
  products,
  lang,
  onNavigateTarget,
  onSelectProduct,
  autoRotateMs = 7000,
}: DynamicHeroBannerProps) {
  const slides = useMemo(() => buildHeroCampaignSlides(products, lang), [products, lang]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const [imageErrorIds, setImageErrorIds] = useState<Record<string, boolean>>({});
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (activeIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, slides.length]);

  useEffect(() => {
    if (isPaused || isHovered || isFocusWithin || prefersReducedMotion || slides.length <= 1) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, autoRotateMs);
    return () => window.clearInterval(timer);
  }, [isPaused, isHovered, isFocusWithin, prefersReducedMotion, slides.length, autoRotateMs]);

  const activeSlide = slides[activeIndex] || slides[0];
  if (!activeSlide) return null;

  const spotlight = activeSlide.spotlightProduct;
  const spotlightEffectivePrice = spotlight ? getEffectiveProductPrice(spotlight) : 0;
  const spotlightDiscountPct = spotlight
    ? calculateDiscountPct(spotlight.sellingPrice, spotlight.discountPrice)
    : 0;
  const hasImageError = Boolean(imageErrorIds[activeSlide.id]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={lang === 'bn' ? 'মৌসুমি ও প্রি-অর্ডার ক্যাম্পেইন ব্যানার' : 'Seasonal campaigns and featured deals'}
      data-testid="dynamic-hero-banner"
      data-active-campaign={activeSlide.id}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocusWithin(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocusWithin(false);
        }
      }}
      className="relative bg-[#111111] text-white overflow-hidden border-b border-transparent dark:border-[#242424]"
    >
      <div className="relative max-w-[1320px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[540px]">
        {/* Left: Campaign Copy, Metrics, Primary Actions & Slide Switcher */}
        <div className="lg:col-span-6 px-4 sm:px-6 py-10 lg:py-14 flex flex-col justify-between z-10">
          <div>
            {/* Kicker & Discrete Rotation Controls */}
            <div className="flex items-start sm:items-center justify-between gap-3 mb-5">
              <p
                data-testid="hero-campaign-kicker"
                className="text-xs font-semibold tracking-wider text-[#B7F500]"
              >
                {activeSlide.kicker}
              </p>

              <div className="flex items-center gap-1 shrink-0">
                <span
                  data-testid="hero-slide-counter"
                  className="text-[11px] font-mono-num text-white/65 mr-1.5 whitespace-nowrap"
                >
                  {activeSlide.indexLabel} / 0{slides.length}
                </span>
                <button
                  type="button"
                  data-testid="hero-prev-btn"
                  onClick={goPrev}
                  aria-label="Previous campaign"
                  className="w-8 h-8 rounded border border-white/20 text-white/80 hover:text-white hover:border-[#B7F500] inline-flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-testid="hero-pause-btn"
                  onClick={() => setIsPaused((p) => !p)}
                  aria-pressed={isPaused}
                  aria-label={isPaused ? 'Resume campaign rotation' : 'Pause campaign rotation'}
                  className="w-8 h-8 rounded border border-white/20 text-white/80 hover:text-white hover:border-[#B7F500] inline-flex items-center justify-center transition-colors"
                >
                  {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  data-testid="hero-next-btn"
                  onClick={goNext}
                  aria-label="Next campaign"
                  className="w-8 h-8 rounded border border-white/20 text-white/80 hover:text-white hover:border-[#B7F500] inline-flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active Slide Headline & Copy */}
            <div key={activeSlide.id} className="transition-opacity duration-200">
              <h1
                data-testid="hero-campaign-headline"
                className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-white max-w-xl [text-wrap:balance]"
              >
                {activeSlide.headline}
              </h1>
              <p className="mt-4 text-base sm:text-lg text-white/80 max-w-lg leading-relaxed">
                {activeSlide.subtitle}
              </p>

              {/* Clean unboxed campaign window & real catalog scope metrics */}
              <div
                data-testid="hero-campaign-meta"
                className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono-num text-white/75"
              >
                <span className="text-white/95 font-semibold">{activeSlide.windowLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{activeSlide.metricsLine}</span>
              </div>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="hero-primary-cta"
                onClick={() => onNavigateTarget(activeSlide.primaryTarget)}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-md bg-[#B7F500] text-[#111111] font-display font-bold text-sm hover:bg-[#a6df00] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{activeSlide.primaryCtaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="hero-secondary-cta"
                onClick={() => onNavigateTarget(activeSlide.secondaryTarget)}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-md border border-white/30 text-white font-display font-semibold text-sm hover:border-[#B7F500] hover:text-[#B7F500] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{activeSlide.secondaryCtaLabel}</span>
              </button>
            </div>
          </div>

          {/* Interactive Campaign Selector Tabs */}
          <div
            role="tablist"
            aria-label="Campaign highlights"
            className="mt-8 pt-2 grid grid-cols-2 sm:grid-cols-4 gap-2.5"
          >
            {slides.map((slide, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`hero-tab-${slide.kind}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`pt-2.5 pb-1.5 text-left border-t-2 transition-colors min-h-[44px] ${
                    isActive
                      ? 'border-[#B7F500] text-white'
                      : 'border-white/15 text-white/60 hover:text-white hover:border-white/40'
                  }`}
                >
                  <span className="block text-[10px] font-mono-num text-[#B7F500]/90">
                    {slide.indexLabel}
                  </span>
                  <span className="block text-xs font-semibold truncate whitespace-nowrap">
                    {slide.tabLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Campaign Photography + Scrim Product Spotlight */}
        <div className="lg:col-span-6 relative min-h-[320px] lg:min-h-full bg-[#181818]">
          {!hasImageError ? (
            <img
              key={activeSlide.image}
              src={activeSlide.image}
              alt={activeSlide.imageAlt}
              referrerPolicy="no-referrer"
              onError={() =>
                setImageErrorIds((prev) => ({
                  ...prev,
                  [activeSlide.id]: true,
                }))
              }
              className="w-full h-full object-cover object-center lg:absolute lg:inset-0 transition-opacity duration-300"
            />
          ) : (
            <div className="w-full h-full lg:absolute lg:inset-0 bg-gradient-to-br from-[#1C1C1C] via-[#141414] to-[#0B0B0B] flex items-center justify-center p-8 text-center">
              <div className="space-y-2">
                <Sparkles className="w-8 h-8 text-[#B7F500] mx-auto" />
                <p className="font-display text-lg font-bold text-white">{activeSlide.tabLabel}</p>
                <p className="text-xs text-white/65">{activeSlide.kicker}</p>
              </div>
            </div>
          )}

          {/* Horizontal merge scrim into left column */}
          <div className="hidden lg:block absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-[#111111] to-transparent pointer-events-none" />

          {/* Bottom measured scrim with Featured Gear Spotlight */}
          {spotlight && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent pt-16 pb-5 px-4 sm:px-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-wider text-[#B7F500] flex items-center gap-1.5">
                  <span>
                    {lang === 'bn' ? 'বাছাইকৃত পণ্য' : 'Featured Pick'} · {spotlight.brand} ·{' '}
                    {spotlightDiscountPct > 0
                      ? lang === 'bn'
                        ? `${spotlightDiscountPct}% ছাড়`
                        : `Save ${spotlightDiscountPct}%`
                      : spotlight.availabilityStatus}
                  </span>
                </p>
                <p className="mt-1 font-display text-base font-bold text-white truncate">
                  {lang === 'bn' ? spotlight.nameBn : spotlight.name}
                </p>
                <div className="mt-0.5 flex items-baseline gap-2 text-sm font-mono-num">
                  <span className="font-bold text-white">{formatBDT(spotlightEffectivePrice)}</span>
                  {spotlightDiscountPct > 0 && (
                    <span className="text-xs text-white/60 line-through">
                      {formatBDT(spotlight.sellingPrice)}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                data-testid="hero-spotlight-btn"
                onClick={() => onSelectProduct(spotlight)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-white/15 hover:bg-[#B7F500] text-white hover:text-[#111111] border border-white/25 hover:border-[#B7F500] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start sm:self-end min-h-[40px]"
              >
                <span>{lang === 'bn' ? 'পণ্য দেখুন' : 'Inspect Gear'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
