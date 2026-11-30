import { useEffect, useMemo, useState } from 'react';
import { Check, Image as ImageIcon, Info, Ruler, Table2, X } from 'lucide-react';
import type { Product } from '../types';
import {
  formatGuideValue,
  matchProductSizeToRow,
  resolveProductSizeGuide,
  SPORT_SIZE_GUIDE_CHARTS,
  type MeasurementUnit,
} from '../utils/sizeGuide';

interface SizeGuideModalProps {
  product: Product;
  selectedSize: string;
  onSelectSize?: (size: string) => void;
  onClose: () => void;
}

export function SizeGuideModal({
  product,
  selectedSize,
  onSelectSize,
  onClose,
}: SizeGuideModalProps) {
  const resolved = useMemo(() => resolveProductSizeGuide(product), [product]);
  const defaultChartId = resolved.customChart?.id ?? resolved.categoryFallbackChart.id;

  const [activeChartId, setActiveChartId] = useState<string>(defaultChartId);
  const [unit, setUnit] = useState<MeasurementUnit>('cm');
  const [viewMode, setViewMode] = useState<'table' | 'image'>(resolved.defaultView);
  const [diagramBroken, setDiagramBroken] = useState(false);

  useEffect(() => {
    setActiveChartId(defaultChartId);
    setViewMode(resolved.defaultView);
    setDiagramBroken(false);
  }, [defaultChartId, resolved.defaultView, product.id]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const availableCategoryCharts = useMemo(
    () =>
      resolved.customChart
        ? [resolved.customChart, ...resolved.categoryCharts]
        : resolved.categoryCharts,
    [resolved.categoryCharts, resolved.customChart]
  );

  const activeChart = useMemo(() => {
    if (resolved.customChart && activeChartId === resolved.customChart.id) {
      return resolved.customChart;
    }
    return (
      SPORT_SIZE_GUIDE_CHARTS.find((c) => c.id === activeChartId) ??
      resolved.customChart ??
      resolved.categoryFallbackChart
    );
  }, [activeChartId, resolved.categoryFallbackChart, resolved.customChart]);

  const isViewingProductCategory = activeChart.category === product.category;
  const hasDiagramAsset = Boolean(resolved.imageAsset);
  const showingDiagram = viewMode === 'image' && Boolean(resolved.imageAsset);

  const headerTitle = showingDiagram
    ? resolved.customChart?.title || product.sizeGuide?.title || `${product.name} Sizing Chart`
    : activeChart.title;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/70 dark:bg-black/80 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-guide-title"
      data-testid="size-guide-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#141414] rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E5E5E5] dark:border-[#2A2A2A]">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white dark:bg-[#141414] border-b border-[#E5E5E5] dark:border-[#2A2A2A] px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="p-2 rounded-md bg-[#F4F4F4] dark:bg-[#222222] text-[#111111] dark:text-[#B7F500] shrink-0">
              <Ruler className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#525252] dark:text-[#A3A3A3] truncate">
                {product.categoryLabel} Size Guide · {product.brand}
              </p>
              <h2
                id="size-guide-title"
                className="font-display text-base sm:text-lg font-extrabold text-[#111111] dark:text-[#F5F5F5] truncate"
              >
                {headerTitle}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close size guide"
            data-testid="close-size-guide-btn"
            className="p-2 rounded-md hover:bg-[#F4F4F4] dark:hover:bg-[#222222] text-[#111111] dark:text-[#F5F5F5] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Controls bar: Product/Sport tabs + Table/Diagram toggle + cm/in toggle */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex flex-wrap items-center gap-1.5 min-w-0"
                role="tablist"
                aria-label="Category measurement charts"
              >
                {availableCategoryCharts.map((chart) => {
                  const active = !showingDiagram && chart.id === activeChart.id;
                  const tabLabel =
                    chart.id === 'product-configured'
                      ? 'This Product'
                      : chart.title.replace(/\s*\(.*\)$/, '');
                  return (
                    <button
                      key={chart.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setActiveChartId(chart.id);
                        setViewMode('table');
                      }}
                      className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors max-w-full text-left ${
                        active
                          ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#B7F500] dark:text-[#111111] dark:border-[#B7F500]'
                          : 'bg-[#FAFAFA] dark:bg-[#1E1E1E] text-[#292929] dark:text-[#D4D4D4] border-[#E5E5E5] dark:border-[#333333] hover:border-[#111111] dark:hover:border-[#F5F5F5]'
                      }`}
                    >
                      {tabLabel}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {hasDiagramAsset && (
                  <div
                    className="inline-flex rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] bg-[#F4F4F4] dark:bg-[#1C1C1C] p-0.5 text-xs"
                    role="group"
                    aria-label="Size chart view"
                  >
                    <button
                      type="button"
                      onClick={() => setViewMode('table')}
                      aria-pressed={!showingDiagram}
                      data-testid="size-guide-view-table"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-semibold transition-colors ${
                        !showingDiagram
                          ? 'bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111]'
                          : 'text-[#525252] dark:text-[#A3A3A3] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Table</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('image')}
                      aria-pressed={showingDiagram}
                      data-testid="size-guide-view-diagram"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-semibold transition-colors ${
                        showingDiagram
                          ? 'bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111]'
                          : 'text-[#525252] dark:text-[#A3A3A3] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                      }`}
                    >
                      <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Diagram</span>
                    </button>
                  </div>
                )}

                {!showingDiagram && activeChart.supportsUnitToggle && (
                  <div
                    className="inline-flex rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] bg-[#F4F4F4] dark:bg-[#1C1C1C] p-0.5 text-xs"
                    role="group"
                    aria-label="Measurement unit"
                  >
                    {(['cm', 'in'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setUnit(u)}
                        aria-pressed={unit === u}
                        data-testid={`size-guide-unit-${u}`}
                        className={`px-2.5 py-1 rounded font-mono-num font-bold uppercase transition-colors ${
                          unit === u
                            ? 'bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111]'
                            : 'text-[#525252] dark:text-[#A3A3A3] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                {showingDiagram
                  ? product.sizeGuide?.subtitle || activeChart.subtitle
                  : activeChart.subtitle}
              </p>

              <div className="shrink-0">
                <label htmlFor="size-guide-sport-select" className="sr-only">
                  Browse other sport size guides
                </label>
                <select
                  id="size-guide-sport-select"
                  aria-label="Browse all sport size guides"
                  value={activeChart.id === 'product-configured' ? resolved.categoryFallbackChart.id : activeChart.id}
                  onChange={(e) => {
                    setActiveChartId(e.target.value);
                    setViewMode('table');
                  }}
                  className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded-md px-2.5 py-1 text-xs font-medium max-w-full"
                >
                  {SPORT_SIZE_GUIDE_CHARTS.map((chart) => (
                    <option key={chart.id} value={chart.id}>
                      {chart.categoryLabel}: {chart.title.replace(/\s*\(.*\)$/, '')}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Visual Sizing Diagram View (if configured on product) */}
          {showingDiagram && resolved.imageAsset ? (
            <div
              className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg overflow-hidden bg-[#FAFAFA] dark:bg-[#181818]"
              data-testid="size-guide-diagram"
            >
              {diagramBroken ? (
                <div className="aspect-[4/3] flex flex-col items-center justify-center p-6 text-center gap-2 text-[#525252] dark:text-[#A3A3A3]">
                  <Ruler className="w-8 h-8 text-[#111111] dark:text-[#B7F500]" />
                  <p className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5]">
                    {resolved.imageAsset.alt}
                  </p>
                  <p className="text-xs max-w-md">
                    Switch to the Measurement Table tab for itemized sizing figures.
                  </p>
                </div>
              ) : (
                <div className="bg-[#FAFAFA] dark:bg-[#1C1C1C]">
                  <img
                    src={resolved.imageAsset.url}
                    alt={resolved.imageAsset.alt}
                    referrerPolicy="no-referrer"
                    onError={() => setDiagramBroken(true)}
                    className="w-full max-h-[420px] object-contain mx-auto"
                  />
                </div>
              )}

              {(resolved.imageAsset.caption || (onSelectSize && product.sizes.length > 1)) && (
                <div className="p-4 border-t border-[#E5E5E5] dark:border-[#2A2A2A] bg-white dark:bg-[#141414] flex flex-wrap items-center justify-between gap-3">
                  {resolved.imageAsset.caption && (
                    <p className="text-xs text-[#525252] dark:text-[#A3A3A3] flex-1 min-w-[200px]">
                      {resolved.imageAsset.caption}
                    </p>
                  )}
                  {onSelectSize && product.sizes.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {product.sizes.map((size) => {
                        const active = size === selectedSize;
                        return (
                          <button
                            key={size}
                            type="button"
                            onClick={() => {
                              onSelectSize(size);
                              onClose();
                            }}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors ${
                              active
                                ? 'bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] border-[#111111] dark:border-[#B7F500]'
                                : 'bg-white dark:bg-[#222222] text-[#111111] dark:text-[#F5F5F5] border-[#D4D4D4] dark:border-[#3A3A3A] hover:border-[#111111] dark:hover:border-[#B7F500]'
                            }`}
                          >
                            {active ? `Selected: ${size}` : `Select ${size}`}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* Measurement Table */
            <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg overflow-x-auto bg-white dark:bg-[#181818]">
              <table className="w-full text-left text-xs border-collapse" data-testid="size-guide-table">
                <thead>
                  <tr className="bg-[#FAFAFA] dark:bg-[#1F1F1F] border-b border-[#E5E5E5] dark:border-[#2A2A2A] text-[#525252] dark:text-[#A3A3A3]">
                    {activeChart.columns.map((col) => (
                      <th
                        key={col.key}
                        className="px-3 py-3 font-bold uppercase tracking-wider text-[11px] whitespace-nowrap"
                      >
                        {col.label}
                      </th>
                    ))}
                    {isViewingProductCategory && onSelectSize && (
                      <th className="px-3 py-3 font-bold uppercase tracking-wider text-[11px] text-right whitespace-nowrap">
                        Action
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F4F4] dark:divide-[#262626]">
                  {activeChart.rows.map((row) => {
                    const matchedProductSize = isViewingProductCategory
                      ? matchProductSizeToRow(product.sizes, row.size)
                      : null;
                    const isCurrentlySelected =
                      Boolean(matchedProductSize) && matchedProductSize === selectedSize;

                    return (
                      <tr
                        key={row.size}
                        className={
                          isCurrentlySelected
                            ? 'bg-[#B7F500]/20 dark:bg-[#B7F500]/10'
                            : matchedProductSize
                            ? 'bg-white dark:bg-[#181818]'
                            : 'bg-[#FAFAFA]/60 dark:bg-[#141414]/60 text-[#737373] dark:text-[#8E8E8E]'
                        }
                      >
                        {activeChart.columns.map((col, idx) => {
                          const cellContent =
                            col.key === 'size'
                              ? row.size
                              : formatGuideValue(row.values[col.key], unit);
                          return (
                            <td
                              key={col.key}
                              className={`px-3 py-3 whitespace-nowrap ${
                                idx === 0
                                  ? 'font-bold text-[#111111] dark:text-[#F5F5F5]'
                                  : 'font-mono-num text-[#292929] dark:text-[#D4D4D4]'
                              }`}
                            >
                              {cellContent}
                            </td>
                          );
                        })}

                        {isViewingProductCategory && onSelectSize && (
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            {matchedProductSize ? (
                              isCurrentlySelected ? (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] text-[11px] font-bold">
                                  <Check className="w-3 h-3" />
                                  Selected
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectSize(matchedProductSize);
                                    onClose();
                                  }}
                                  className="px-2.5 py-1 rounded border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#222222] text-[#111111] dark:text-[#F5F5F5] text-[11px] font-semibold hover:border-[#111111] dark:hover:border-[#B7F500]"
                                >
                                  Select {matchedProductSize}
                                </button>
                              )
                            ) : (
                              <span className="text-[11px] text-[#737373] dark:text-[#737373]">
                                Reference only
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* How to Measure */}
          <div className="p-4 rounded-lg bg-[#FAFAFA] dark:bg-[#1B1B1B] border border-[#E5E5E5] dark:border-[#2A2A2A] space-y-2.5">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#111111] dark:text-[#F5F5F5] flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#111111] dark:text-[#B7F500]" />
              How to Measure
            </h3>
            <ul className="space-y-1.5 text-xs text-[#292929] dark:text-[#D4D4D4] list-disc pl-4">
              {activeChart.howToMeasure.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
            <p className="pt-2 border-t border-[#E5E5E5] dark:border-[#2A2A2A] text-[11px] text-[#525252] dark:text-[#A3A3A3]">
              <strong>Fit Note:</strong> {activeChart.fitNote}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
