import { useEffect, useMemo, useState } from 'react';
import { Compass, RotateCcw, ShoppingBag, X } from 'lucide-react';
import type { Language, Product } from '../types';
import { formatBDT } from '../utils/commerce';
import {
  findRecommendedGearForQuiz,
  type GearFinderBudget,
  type GearFinderLevel,
  type GearFinderSport,
} from '../utils/gearFinder';
import { ProductImage } from './ProductImage';

interface GearFinderModalProps {
  open: boolean;
  products: Product[];
  lang: Language;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

const SPORT_OPTIONS: { id: GearFinderSport; label: string }[] = [
  { id: 'cricket', label: 'Cricket' },
  { id: 'football', label: 'Football' },
  { id: 'badminton-tennis', label: 'Badminton & Tennis' },
  { id: 'gym-fitness', label: 'Gym & Fitness' },
  { id: 'running', label: 'Running' },
  { id: 'any', label: 'All Sports' },
];

const LEVEL_OPTIONS: { id: GearFinderLevel; label: string }[] = [
  { id: 'casual', label: 'Casual / Beginner' },
  { id: 'competitive', label: 'Club / Tournament' },
  { id: 'conditioning', label: 'Training & Conditioning' },
];

const BUDGET_OPTIONS: { id: GearFinderBudget; label: string }[] = [
  { id: 'under-1500', label: 'Under ৳1,500' },
  { id: '1500-3500', label: '৳1,500 – ৳3,500' },
  { id: '3500-plus', label: '৳3,500+' },
  { id: 'any', label: 'Flexible Budget' },
];

export function GearFinderModal({
  open,
  products,
  lang,
  onClose,
  onSelectProduct,
  onQuickAdd,
}: GearFinderModalProps) {
  const [sport, setSport] = useState<GearFinderSport>('cricket');
  const [level, setLevel] = useState<GearFinderLevel>('competitive');
  const [budget, setBudget] = useState<GearFinderBudget>('1500-3500');

  const recommendations = useMemo(
    () => findRecommendedGearForQuiz(products, { sport, level, budget }, 3),
    [products, sport, level, budget]
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleReset = () => {
    setSport('cricket');
    setLevel('competitive');
    setBudget('1500-3500');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 dark:bg-black/80 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gear-finder-title"
      data-testid="gear-finder-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-white dark:bg-[#141414] rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E5E5E5] dark:border-[#2A2A2A]">
        <div className="sticky top-0 z-10 bg-white dark:bg-[#141414] border-b border-[#E5E5E5] dark:border-[#2A2A2A] px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Compass className="w-5 h-5 text-[#111111] dark:text-[#B7F500] shrink-0" aria-hidden="true" />
            <div>
              <h2
                id="gear-finder-title"
                className="font-display text-base sm:text-lg font-extrabold text-[#111111] dark:text-[#F5F5F5]"
              >
                30-Second Gear Finder
              </h2>
              <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                Pick your sport, playing level, and budget for curated catalog matches.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset quiz preferences"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] hover:border-[#111111] dark:hover:border-[#B7F500]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Gear Finder"
              className="p-2 rounded-md hover:bg-[#F4F4F4] dark:hover:bg-[#222222] text-[#111111] dark:text-[#F5F5F5]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {/* Step 1 */}
          <div className="space-y-2">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#525252] dark:text-[#A3A3A3]">
              1. Primary Sport
            </span>
            <div className="flex flex-wrap gap-2">
              {SPORT_OPTIONS.map((opt) => {
                const active = sport === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSport(opt.id)}
                    aria-pressed={active}
                    className={`px-3.5 py-2 min-h-[38px] rounded-md text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#B7F500] dark:text-[#111111] dark:border-[#B7F500]'
                        : 'bg-white dark:bg-[#1E1E1E] text-[#111111] dark:text-[#F5F5F5] border-[#D4D4D4] dark:border-[#3A3A3A] hover:border-[#111111] dark:hover:border-[#F5F5F5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2 */}
          <div className="space-y-2">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#525252] dark:text-[#A3A3A3]">
              2. Play Style &amp; Intensity
            </span>
            <div className="flex flex-wrap gap-2">
              {LEVEL_OPTIONS.map((opt) => {
                const active = level === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLevel(opt.id)}
                    aria-pressed={active}
                    className={`px-3.5 py-2 min-h-[38px] rounded-md text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#B7F500] dark:text-[#111111] dark:border-[#B7F500]'
                        : 'bg-white dark:bg-[#1E1E1E] text-[#111111] dark:text-[#F5F5F5] border-[#D4D4D4] dark:border-[#3A3A3A] hover:border-[#111111] dark:hover:border-[#F5F5F5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3 */}
          <div className="space-y-2">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#525252] dark:text-[#A3A3A3]">
              3. Target Budget (BDT)
            </span>
            <div className="flex flex-wrap gap-2">
              {BUDGET_OPTIONS.map((opt) => {
                const active = budget === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBudget(opt.id)}
                    aria-pressed={active}
                    className={`px-3.5 py-2 min-h-[38px] rounded-md text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#B7F500] dark:text-[#111111] dark:border-[#B7F500]'
                        : 'bg-white dark:bg-[#1E1E1E] text-[#111111] dark:text-[#F5F5F5] border-[#D4D4D4] dark:border-[#3A3A3A] hover:border-[#111111] dark:hover:border-[#F5F5F5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Results */}
          <div className="pt-5 border-t border-[#E5E5E5] dark:border-[#2A2A2A] space-y-3">
            <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">
              Top Matched Gear ({recommendations.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {recommendations.map(({ product, reason }) => {
                const displayName = lang === 'bn' && product.nameBn ? product.nameBn : product.name;
                const price = product.discountPrice ?? product.sellingPrice;
                const canOrder =
                  product.availabilityStatus === 'In Stock' ||
                  product.availabilityStatus === 'Pre-order';

                return (
                  <div
                    key={product.id}
                    data-testid={`gear-finder-result-${product.id}`}
                    className="flex flex-col rounded-lg border border-[#E5E5E5] dark:border-[#2A2A2A] bg-[#FAFAFA] dark:bg-[#1B1B1B] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectProduct(product);
                      }}
                      className="text-left focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#B7F500]"
                    >
                      <ProductImage src={product.images[0]} alt={displayName} aspectClass="aspect-[4/3]" />
                    </button>
                    <div className="p-3.5 flex-1 flex flex-col gap-2">
                      <p className="text-[11px] font-semibold text-[#3F6212] dark:text-[#B7F500] truncate">
                        {reason}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectProduct(product);
                        }}
                        className="text-left text-xs font-bold text-[#111111] dark:text-[#F5F5F5] line-clamp-2 hover:underline decoration-[#B7F500] decoration-2 underline-offset-4"
                      >
                        {displayName}
                      </button>
                      <div className="mt-auto pt-2 border-t border-[#E5E5E5] dark:border-[#2A2A2A] flex items-center justify-between gap-2">
                        <span className="font-mono-num text-sm font-bold text-[#111111] dark:text-white">
                          {formatBDT(price)}
                        </span>
                        <button
                          type="button"
                          disabled={!canOrder}
                          onClick={() => {
                            onQuickAdd(product);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#B7F500] text-[#111111] text-xs font-bold hover:bg-[#a6df00] disabled:opacity-50"
                        >
                          <ShoppingBag className="w-3 h-3" aria-hidden="true" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
