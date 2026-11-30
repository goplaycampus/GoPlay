import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Plus,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type { Language, Product, Review } from '../types';
import { calculateDiscountPct, formatBDT } from '../utils/commerce';
import {
  buildComparisonRows,
  getAvailableCompareCandidates,
  getBestPriceProductIds,
  getEffectivePrice,
  groupComparisonRows,
  MAX_COMPARE_PRODUCTS,
  MIN_COMPARE_PRODUCTS,
} from '../utils/productCompare';
import { ProductImage } from './ProductImage';

interface CompareBarProps {
  items: Product[];
  onOpenCompare: () => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
}

export function CompareBar({
  items,
  onOpenCompare,
  onRemoveItem,
  onClearAll,
}: CompareBarProps) {
  if (items.length === 0) return null;

  const canCompare = items.length >= MIN_COMPARE_PRODUCTS;

  return (
    <div
      role="region"
      aria-label="Product comparison tray"
      data-testid="compare-floating-bar"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-4xl bg-[#111111] dark:bg-[#191919] text-white rounded-lg border border-[#292929] dark:border-[#3A3A3A] shadow-2xl px-3.5 py-2.5 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <ArrowLeftRight className="w-4 h-4 text-[#B7F500] shrink-0" aria-hidden="true" />
        <span className="sm:hidden text-xs font-semibold truncate">
          {canCompare
            ? `${items.length} products ready to compare`
            : `${items.length} selected · pick 1 more`}
        </span>
        <div className="hidden sm:flex items-center gap-2 overflow-x-auto">
          {items.map((item) => (
            <div
              key={item.id}
              className="inline-flex items-center gap-1.5 bg-[#262626] rounded px-2.5 py-1 text-xs shrink-0"
            >
              <span className="max-w-[140px] truncate font-medium">{item.name}</span>
              <button
                type="button"
                onClick={() => onRemoveItem(item.id)}
                aria-label={`Remove ${item.name} from compare`}
                className="text-white/70 hover:text-white p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onClearAll}
          data-testid="compare-bar-clear-btn"
          className="px-2.5 py-1.5 rounded text-xs font-semibold text-white/80 hover:text-white whitespace-nowrap"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={onOpenCompare}
          disabled={!canCompare}
          data-testid="compare-bar-open-btn"
          className="px-3.5 py-1.5 rounded-md bg-[#B7F500] text-[#111111] text-xs font-bold hover:bg-[#a6df00] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
        >
          Compare ({items.length}/{MAX_COMPARE_PRODUCTS})
        </button>
      </div>
    </div>
  );
}

interface CompareModalProps {
  open: boolean;
  items: Product[];
  allProducts?: Product[];
  reviews?: Review[];
  lang: Language;
  onClose: () => void;
  onAddItem?: (productId: string) => void;
  onRemoveItem: (id: string) => void;
  onClearAll?: () => void;
  onQuickAdd: (p: Product) => void;
  onSelectProduct: (p: Product) => void;
}

export function CompareModal({
  open,
  items,
  allProducts = [],
  reviews = [],
  lang,
  onClose,
  onAddItem,
  onRemoveItem,
  onClearAll,
  onQuickAdd,
  onSelectProduct,
}: CompareModalProps) {
  const [onlyDifferences, setOnlyDifferences] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const bestPriceIds = useMemo(() => new Set(getBestPriceProductIds(items)), [items]);
  const allRows = useMemo(() => buildComparisonRows(items, reviews), [items, reviews]);
  const sections = useMemo(
    () => groupComparisonRows(allRows, onlyDifferences && items.length >= MIN_COMPARE_PRODUCTS),
    [allRows, onlyDifferences, items.length]
  );
  const differingCount = useMemo(
    () => allRows.filter((row) => row.hasDifference).length,
    [allRows]
  );
  const candidates = useMemo(
    () => getAvailableCompareCandidates(allProducts, items),
    [allProducts, items]
  );

  if (!open || items.length === 0) return null;

  const canAddMore = Boolean(onAddItem) && items.length < MAX_COMPARE_PRODUCTS && candidates.length > 0;
  const primaryCategory = items[0]?.category;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 dark:bg-black/80 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      data-testid="compare-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#141414] rounded-xl max-w-6xl w-full max-h-[92vh] flex flex-col border border-[#E5E5E5] dark:border-[#2A2A2A] shadow-2xl overflow-hidden">
        {/* Sticky Modal Header */}
        <div className="bg-white dark:bg-[#141414] border-b border-[#E5E5E5] dark:border-[#2A2A2A] px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#525252] dark:text-[#A3A3A3]">
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#111111] dark:text-[#B7F500]" aria-hidden="true" />
              <span>
                Comparing {items.length} of {MAX_COMPARE_PRODUCTS} products
              </span>
              {items.length >= MIN_COMPARE_PRODUCTS && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">
                    {differingCount} differing {differingCount === 1 ? 'spec' : 'specs'}
                  </span>
                </>
              )}
            </div>
            <h2
              id="compare-modal-title"
              className="font-display text-lg sm:text-xl font-extrabold text-[#111111] dark:text-[#F5F5F5] mt-0.5"
            >
              Side-by-Side Specification Comparison
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {items.length >= MIN_COMPARE_PRODUCTS && (
              <button
                type="button"
                onClick={() => setOnlyDifferences((v) => !v)}
                aria-pressed={onlyDifferences}
                data-testid="compare-differences-toggle"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap ${
                  onlyDifferences
                    ? 'bg-[#111111] text-[#B7F500] border-[#111111] dark:bg-[#B7F500] dark:text-[#111111] dark:border-[#B7F500]'
                    : 'bg-white dark:bg-[#1E1E1E] text-[#111111] dark:text-[#F5F5F5] border-[#D4D4D4] dark:border-[#3A3A3A] hover:border-[#111111] dark:hover:border-[#B7F500]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{onlyDifferences ? 'Showing Differences' : 'Differences Only'}</span>
              </button>
            )}

            {canAddMore && onAddItem && (
              <div className="inline-flex items-center gap-1.5 bg-[#FAFAFA] dark:bg-[#1E1E1E] border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md px-2.5 py-1">
                <Plus className="w-3.5 h-3.5 text-[#525252] dark:text-[#B7F500] shrink-0" aria-hidden="true" />
                <label htmlFor="compare-add-product" className="sr-only">
                  Add another product to comparison
                </label>
                <select
                  id="compare-add-product"
                  data-testid="compare-add-select"
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      onAddItem(e.target.value);
                    }
                  }}
                  className="bg-transparent text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] focus:outline-none max-w-[180px] cursor-pointer"
                >
                  <option value="" className="bg-white dark:bg-[#1C1C1C]">
                    Add product ({items.length}/{MAX_COMPARE_PRODUCTS})...
                  </option>
                  {candidates.map((candidate) => (
                    <option
                      key={candidate.id}
                      value={candidate.id}
                      className="bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5]"
                    >
                      {candidate.category === primaryCategory ? '★ ' : ''}
                      {candidate.name} ({formatBDT(getEffectivePrice(candidate))})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {onClearAll && items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  onClose();
                }}
                data-testid="compare-modal-clear-btn"
                className="px-2.5 py-1.5 rounded-md text-xs font-semibold text-[#525252] dark:text-[#A3A3A3] hover:text-[#111111] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#222222] whitespace-nowrap"
              >
                Clear All
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison"
              data-testid="compare-modal-close-btn"
              className="p-2 rounded-md hover:bg-[#F4F4F4] dark:hover:bg-[#222222] text-[#111111] dark:text-[#F5F5F5]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Helper prompt if only 1 item remains */}
        {items.length < MIN_COMPARE_PRODUCTS && (
          <div
            className="px-4 sm:px-6 py-2.5 bg-[#FAFAFA] dark:bg-[#1B1B1B] border-b border-[#E5E5E5] dark:border-[#2A2A2A] text-xs text-[#292929] dark:text-[#D4D4D4] flex flex-wrap items-center justify-between gap-2 shrink-0"
            data-testid="compare-need-more-notice"
          >
            <span>
              Add at least 1 more product using the dropdown above (or select from the Shop page) to compare specifications side-by-side.
            </span>
          </div>
        )}

        {/* Comparison Table Scroll Area */}
        <div className="flex-1 overflow-auto p-3 sm:p-6">
          {items.length >= MIN_COMPARE_PRODUCTS && (
            <p className="sm:hidden text-[11px] font-medium text-[#525252] dark:text-[#A3A3A3] mb-2">
              Swipe horizontally across columns to inspect all {items.length} products side-by-side.
            </p>
          )}
          {sections.length === 0 ? (
            <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-8 text-center bg-[#FAFAFA] dark:bg-[#191919]">
              <Check className="w-7 h-7 text-[#166534] dark:text-[#4ADE80] mx-auto mb-2" />
              <p className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5]">
                All compared specifications match
              </p>
              <p className="mt-1 text-xs text-[#525252] dark:text-[#A3A3A3]">
                Switch off &ldquo;Showing Differences&rdquo; to inspect every specification row.
              </p>
              <button
                type="button"
                onClick={() => setOnlyDifferences(false)}
                className="mt-4 px-4 py-2 rounded-md bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] text-xs font-bold"
              >
                Show All Specifications
              </button>
            </div>
          ) : (
            <table
              className="w-full text-left text-xs border-collapse"
              data-testid="compare-specs-table"
            >
              <thead>
                <tr className="border-b-2 border-[#E5E5E5] dark:border-[#2E2E2E] align-top">
                  <th className="sticky left-0 z-20 bg-white dark:bg-[#141414] py-3 pr-2.5 sm:pr-4 w-[108px] min-w-[108px] sm:w-44 sm:min-w-[180px] font-bold uppercase tracking-wider text-[10px] sm:text-[11px] text-[#525252] dark:text-[#A3A3A3] border-r border-[#F0F0F0] dark:border-[#242424] align-bottom">
                    <div className="space-y-2 pb-1">
                      <span className="block text-[#111111] dark:text-[#F5F5F5]">
                        Product &amp; Specs
                      </span>
                      {items.length >= MIN_COMPARE_PRODUCTS && (
                        <span className="block font-sans normal-case font-normal text-[11px] leading-snug text-[#525252] dark:text-[#A3A3A3]">
                          Tinted rows differ across selected items.
                        </span>
                      )}
                    </div>
                  </th>
                  {items.map((p) => {
                    const title = lang === 'bn' && p.nameBn ? p.nameBn : p.name;
                    const price = getEffectivePrice(p);
                    const savePct = calculateDiscountPct(p.sellingPrice, p.discountPrice);
                    const isBestPrice = bestPriceIds.has(p.id);
                    const canOrder =
                      p.availabilityStatus === 'In Stock' || p.availabilityStatus === 'Pre-order';

                    return (
                      <th
                        key={p.id}
                        data-testid={`compare-col-${p.id}`}
                        className="py-3 px-2.5 sm:px-4 min-w-[140px] w-[144px] sm:min-w-[205px] sm:w-[220px] font-normal align-top bg-white dark:bg-[#141414]"
                      >
                        <div className="space-y-2 sm:space-y-2.5 flex flex-col h-full">
                          <div className="rounded-md overflow-hidden border border-[#E5E5E5] dark:border-[#2A2A2A] bg-[#FAFAFA] dark:bg-[#1C1C1C]">
                            <ProductImage src={p.images[0]} alt={title} aspectClass="aspect-[4/3]" />
                          </div>

                          <div className="text-[10px] sm:text-[11px] text-[#525252] dark:text-[#A3A3A3] font-mono-num truncate">
                            {p.categoryLabel} · {p.sku}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectProduct(p);
                            }}
                            className="text-left font-display text-xs sm:text-sm font-bold text-[#111111] dark:text-[#F5F5F5] hover:underline decoration-[#B7F500] decoration-2 leading-snug line-clamp-2 min-h-[2rem] sm:min-h-[2.5rem]"
                          >
                            {title}
                          </button>

                          <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2">
                            <span className="font-mono-num text-sm sm:text-base font-extrabold text-[#111111] dark:text-[#F5F5F5]">
                              {formatBDT(price)}
                            </span>
                            {savePct > 0 && (
                              <span className="font-mono-num text-[10px] sm:text-[11px] font-semibold text-[#166534] dark:text-[#4ADE80]">
                                -{savePct}%
                              </span>
                            )}
                            {isBestPrice && (
                              <span className="text-[10px] sm:text-[11px] font-bold text-[#166534] dark:text-[#B7F500]">
                                · Best Price
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 sm:gap-2 pt-1 mt-auto">
                            <button
                              type="button"
                              disabled={!canOrder}
                              onClick={() => onQuickAdd(p)}
                              data-testid={`compare-add-to-cart-${p.id}`}
                              className="flex-1 inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 rounded-md bg-[#B7F500] text-[#111111] text-[11px] sm:text-xs font-bold hover:bg-[#a6df00] disabled:bg-[#F4F4F4] dark:disabled:bg-[#222222] disabled:text-[#737373] disabled:cursor-not-allowed whitespace-nowrap"
                            >
                              <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                {p.availabilityStatus === 'Pre-order'
                                  ? 'Pre-order'
                                  : canOrder
                                  ? 'Add'
                                  : 'Out'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(p.id)}
                              aria-label={`Remove ${p.name} from comparison`}
                              data-testid={`compare-remove-${p.id}`}
                              className="p-1.5 sm:p-2 rounded-md border border-[#E5E5E5] dark:border-[#3A3A3A] text-[#525252] dark:text-[#A3A3A3] hover:text-[#991B1B] dark:hover:text-[#FCA5A5] hover:border-[#FCA5A5] shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody>
                {sections.map((section) => (
                  <FragmentSection
                    key={section.key}
                    section={section}
                    itemsCount={items.length}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

function FragmentSection({
  section,
  itemsCount,
}: {
  section: ReturnType<typeof groupComparisonRows>[number];
  itemsCount: number;
}) {
  return (
    <>
      <tr className="bg-[#F4F4F4] dark:bg-[#1C1C1C] border-y border-[#E5E5E5] dark:border-[#2A2A2A]">
        <th
          colSpan={itemsCount + 1}
          scope="colgroup"
          className="sticky left-0 py-2 px-3 text-[11px] font-extrabold uppercase tracking-wider text-[#111111] dark:text-[#F5F5F5]"
        >
          {section.title}
        </th>
      </tr>
      {section.rows.map((row) => {
        const highlightDiff = itemsCount >= MIN_COMPARE_PRODUCTS && row.hasDifference;
        return (
          <tr
            key={row.key}
            data-testid={`compare-row-${row.key}`}
            data-has-difference={row.hasDifference ? 'true' : 'false'}
            className={`border-b border-[#F0F0F0] dark:border-[#242424] transition-colors ${
              highlightDiff
                ? 'bg-[#B7F500]/10 dark:bg-[#B7F500]/5'
                : 'bg-white dark:bg-[#141414]'
            }`}
          >
            <th
              scope="row"
              className={`sticky left-0 z-10 py-2.5 pr-2.5 pl-2.5 sm:pr-4 sm:pl-3 text-[11px] sm:text-xs font-semibold text-[#525252] dark:text-[#A3A3A3] border-r border-[#F0F0F0] dark:border-[#242424] align-top ${
                highlightDiff
                  ? 'bg-[#F8FCEB] dark:bg-[#1A1F10]'
                  : 'bg-white dark:bg-[#141414]'
              }`}
            >
              <span>{row.label}</span>
            </th>
            {row.values.map((cell, idx) => {
              const toneClass =
                cell.tone === 'best'
                  ? 'font-bold text-[#166534] dark:text-[#B7F500]'
                  : cell.tone === 'positive'
                  ? 'font-semibold text-[#166534] dark:text-[#4ADE80]'
                  : cell.tone === 'warning'
                  ? 'font-semibold text-[#991B1B] dark:text-[#FCA5A5]'
                  : cell.tone === 'muted'
                  ? 'text-[#737373] dark:text-[#7A7A7A]'
                  : 'text-[#111111] dark:text-[#F5F5F5]';
              return (
                <td
                  key={`${row.key}-${idx}`}
                  className={`py-2.5 px-2.5 sm:px-4 align-top text-[11px] sm:text-xs font-mono-num ${toneClass}`}
                >
                  <div>{cell.text}</div>
                  {cell.secondary && (
                    <div className="text-[11px] text-[#737373] dark:text-[#8A8A8A] line-through mt-0.5">
                      {cell.secondary}
                    </div>
                  )}
                </td>
              );
            })}
          </tr>
        );
      })}
    </>
  );
}
