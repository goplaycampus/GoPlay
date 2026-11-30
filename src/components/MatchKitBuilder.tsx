import { useMemo, useState } from 'react';
import { Check, Compass, Layers, ShoppingBag } from 'lucide-react';
import type { Language, Product } from '../types';
import { formatBDT } from '../utils/commerce';
import {
  buildKitBundleSummary,
  KIT_BUNDLE_COUPON_CODE,
  KIT_BUNDLE_DISCOUNT_PCT,
  KIT_PRESETS,
  type KitPresetId,
} from '../utils/kitBuilder';
import { ProductImage } from './ProductImage';

interface MatchKitBuilderProps {
  products: Product[];
  lang: Language;
  onSelectProduct: (product: Product) => void;
  onAddKitToCart: (products: Product[], promoCode: string) => void;
  onOpenGearFinder: () => void;
}

export function MatchKitBuilder({
  products,
  lang,
  onSelectProduct,
  onAddKitToCart,
  onOpenGearFinder,
}: MatchKitBuilderProps) {
  const [activePreset, setActivePreset] = useState<KitPresetId>('cricket');
  const [slotSelections, setSlotSelections] = useState<
    Partial<Record<KitPresetId, Partial<Record<string, string>>>>
  >({});

  const summary = useMemo(
    () => buildKitBundleSummary(activePreset, products, slotSelections[activePreset] || {}),
    [activePreset, products, slotSelections]
  );

  const handleSelectOption = (slotKey: string, productId: string) => {
    setSlotSelections((prev) => ({
      ...prev,
      [activePreset]: {
        ...(prev[activePreset] || {}),
        [slotKey]: productId,
      },
    }));
  };

  return (
    <section
      aria-labelledby="match-kit-heading"
      data-testid="match-kit-builder"
      className="bg-[#111111] dark:bg-[#0B0B0B] text-white border-y border-[#262626] py-16"
    >
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono-num font-semibold uppercase tracking-wider text-[#B7F500]">
              <Layers className="w-4 h-4" aria-hidden="true" />
              <span>
                Bundle &amp; Save {KIT_BUNDLE_DISCOUNT_PCT}% · Code {KIT_BUNDLE_COUPON_CODE}
              </span>
            </div>
            <h2
              id="match-kit-heading"
              className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white"
            >
              Build Your Match-Day Kit
            </h2>
            <p className="text-sm text-white/75 leading-relaxed">
              {summary.preset.subtitle} Customize each slot below and add all three essentials in a single click.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenGearFinder}
            data-testid="open-gear-finder-btn"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-md border border-[#3A3A3A] bg-[#1C1C1C] text-white text-xs font-display font-bold hover:border-[#B7F500] hover:text-[#B7F500] whitespace-nowrap shrink-0 self-start lg:self-auto transition-colors"
          >
            <Compass className="w-4 h-4 text-[#B7F500]" aria-hidden="true" />
            <span>30-Second Gear Finder Quiz</span>
          </button>
        </div>

        {/* Sport Kit Preset Tabs */}
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Match kit sport presets"
        >
          {KIT_PRESETS.map((preset) => {
            const active = preset.id === activePreset;
            return (
              <button
                key={preset.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`kit-tab-${preset.id}`}
                onClick={() => setActivePreset(preset.id)}
                className={`px-4 py-2.5 min-h-[40px] rounded-md text-xs font-display font-bold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#B7F500] text-[#111111]'
                    : 'bg-[#1B1B1B] text-white/80 border border-[#2E2E2E] hover:border-white/50 hover:text-white'
                }`}
              >
                {preset.title}
              </button>
            );
          })}
        </div>

        {/* 3 Customizable Kit Slots */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {summary.slots.map((slot, index) => {
            const item = slot.selectedProduct;
            if (!item) return null;
            const itemName = lang === 'bn' && item.nameBn ? item.nameBn : item.name;
            const itemPrice = item.discountPrice ?? item.sellingPrice;

            return (
              <div
                key={slot.slotKey}
                data-testid={`kit-slot-${slot.slotKey}`}
                className="flex flex-col rounded-xl bg-[#181818] border border-[#2C2C2C] overflow-hidden"
              >
                <div className="px-4 py-2.5 border-b border-[#262626] flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono-num font-bold text-[#B7F500]">
                    0{index + 1} · {slot.slotLabel}
                  </span>
                  <span className="text-[11px] text-white/65">{item.availabilityStatus}</span>
                </div>

                <div className="p-4 flex gap-3.5 items-start">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(item)}
                    className="w-24 h-20 rounded-md overflow-hidden bg-[#242424] shrink-0 focus-visible:outline-2 focus-visible:outline-[#B7F500]"
                    aria-label={`Inspect ${itemName}`}
                  >
                    <ProductImage src={item.images[0]} alt={itemName} aspectClass="aspect-[4/3]" />
                  </button>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[11px] text-white/60 font-mono-num truncate">
                      {item.brand} · {item.sku}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(item)}
                      className="text-left text-sm font-display font-bold text-white hover:underline decoration-[#B7F500] decoration-2 underline-offset-4 line-clamp-2"
                    >
                      {itemName}
                    </button>
                    <p className="font-mono-num text-sm font-bold text-[#B7F500]">
                      {formatBDT(itemPrice)}
                    </p>
                  </div>
                </div>

                {slot.options.length > 1 && (
                  <div className="mt-auto px-4 pb-4 pt-2 border-t border-[#242424] space-y-1.5">
                    <span className="block text-[11px] font-semibold text-white/60">
                      Swap option:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {slot.options.map((opt) => {
                        const isSelected = opt.id === item.id;
                        const shortLabel = opt.name.split(' ').slice(0, 3).join(' ');
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSelectOption(slot.slotKey, opt.id)}
                            aria-pressed={isSelected}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-[11px] font-semibold border transition-colors ${
                              isSelected
                                ? 'bg-[#B7F500]/15 border-[#B7F500] text-[#B7F500]'
                                : 'bg-[#121212] border-[#303030] text-white/75 hover:border-white/50 hover:text-white'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                            <span className="truncate max-w-[165px]">{shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Kit Pricing & 1-Click Add to Bag */}
        <div className="p-5 sm:p-6 rounded-xl bg-[#181818] border border-[#2E2E2E] flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-white/60">Individual Total</p>
              <p className="font-mono-num text-base font-semibold text-white/80 line-through">
                {formatBDT(summary.regularSubtotal)}
              </p>
            </div>
            {summary.bundleEligible && (
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#B7F500]">
                  Kit Savings ({KIT_BUNDLE_COUPON_CODE})
                </p>
                <p className="font-mono-num text-base font-bold text-[#B7F500]">
                  −{formatBDT(summary.discountAmount)} ({KIT_BUNDLE_DISCOUNT_PCT}% off)
                </p>
              </div>
            )}
            <div>
              <p className="text-[11px] uppercase tracking-wider text-white/60">Bundle Price</p>
              <p
                data-testid="kit-bundle-total"
                className="font-mono-num text-2xl font-extrabold text-white"
              >
                {formatBDT(summary.bundleTotal)}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!summary.allOrderable || summary.selectedProducts.length === 0}
            data-testid="add-kit-to-bag-btn"
            onClick={() =>
              onAddKitToCart(
                summary.selectedProducts,
                summary.bundleEligible ? KIT_BUNDLE_COUPON_CODE : ''
              )
            }
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[46px] rounded-md bg-[#B7F500] text-[#111111] font-display font-bold text-sm hover:bg-[#a6df00] disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>Add {summary.itemCount}-Piece Kit to Bag</span>
          </button>
        </div>
      </div>
    </section>
  );
}
