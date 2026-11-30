import { useEffect, useMemo } from 'react';
import { AlertTriangle, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem, Product } from '../types';
import { formatBDT, getCartUpsellSuggestions } from '../utils/commerce';
import { syncCartWithLiveCatalog } from '../utils/storefrontEnhancements';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products?: Product[];
  freeShippingThreshold: number;
  onClose: () => void;
  onUpdateQty: (index: number, delta: number) => void;
  onRemoveItem: (index: number) => void;
  onClearCart?: () => void;
  onInspectProduct?: (productId: string) => void;
  onQuickAddProduct?: (product: Product) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  products = [],
  freeShippingThreshold,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onInspectProduct,
  onQuickAddProduct,
  onCheckout,
}: CartDrawerProps) {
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

  const { syncedItems, issues, hasBlockingStockIssue } = useMemo(
    () => syncCartWithLiveCatalog(items, products),
    [items, products]
  );

  const liveById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const totalByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of syncedItems) {
      map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantity);
    }
    return map;
  }, [syncedItems]);

  if (!open) return null;

  const subtotal = syncedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const remainingForFree = Math.max(0, freeShippingThreshold - subtotal);
  const progressPct =
    freeShippingThreshold > 0
      ? Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100))
      : 100;

  const hasReady = syncedItems.some((i) => i.availabilityStatus === 'In Stock');
  const hasPreOrder = syncedItems.some((i) => i.availabilityStatus === 'Pre-order');
  const upsells = getCartUpsellSuggestions(syncedItems, products, 2);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 dark:bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md bg-white dark:bg-[#141414] h-full flex flex-col shadow-2xl border-l border-[#E5E5E5] dark:border-[#2A2A2A]">
        <div className="px-6 py-4 border-b border-[#E5E5E5] dark:border-[#2A2A2A] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#111111] dark:text-[#B7F500]" />
            <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5]">
              Your Bag ({syncedItems.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {syncedItems.length > 0 && onClearCart && (
              <button
                type="button"
                onClick={onClearCart}
                data-testid="cart-clear-btn"
                className="text-xs font-semibold text-[#525252] dark:text-[#A3A3A3] hover:text-[#991B1B] dark:hover:text-[#FCA5A5] px-2 py-1 rounded"
              >
                Clear bag
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bag"
              className="p-2 rounded-md hover:bg-[#F4F4F4] dark:hover:bg-[#222222] text-[#111111] dark:text-[#F5F5F5]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-6 py-3 bg-[#F4F4F4] dark:bg-[#1A1A1A] border-b border-[#E5E5E5] dark:border-[#2A2A2A] space-y-2 text-xs text-[#292929] dark:text-[#D4D4D4]">
          <div className="flex items-center justify-between gap-2">
            {remainingForFree === 0 ? (
              <span className="font-semibold text-[#166534] dark:text-[#4ADE80]">
                Free ready-stock shipping unlocked across Bangladesh
              </span>
            ) : (
              <span>
                Add <strong className="font-mono-num text-[#111111] dark:text-white">{formatBDT(remainingForFree)}</strong> more for free ready-stock shipping
              </span>
            )}
            <span className="font-mono-num font-bold text-[#111111] dark:text-[#B7F500]">{progressPct}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#E5E5E5] dark:bg-[#2E2E2E] overflow-hidden">
            <div
              className="h-full bg-[#B7F500] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {syncedItems.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-[#A3A3A3] dark:text-[#737373] mx-auto" />
              <p className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5]">Your GoPlay bag is empty</p>
              <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                Add ready-stock gear or pre-order items to begin checkout.
              </p>
            </div>
          ) : (
            <>
              {issues.length > 0 && (
                <div
                  role="alert"
                  data-testid="cart-inventory-warnings"
                  className="p-3 rounded-md bg-[#FEF2F2] dark:bg-[#281010] border border-[#FECACA] dark:border-[#7F1D1D] text-xs text-[#991B1B] dark:text-[#FCA5A5] space-y-1"
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Live Inventory Update</span>
                  </div>
                  {issues.map((issue) => (
                    <p key={`${issue.kind}-${issue.productId}`}>{issue.message}</p>
                  ))}
                </div>
              )}

              {hasReady && hasPreOrder && (
                <div className="p-3 rounded-md bg-[#FFFBEB] dark:bg-[#2A200B] border border-[#FDE68A] dark:border-[#78350F] text-xs text-[#92400E] dark:text-[#FCD34D] leading-relaxed">
                  <strong>Mixed Order Notice:</strong> Your bag contains both Ready Stock and Pre-order items. Pre-order items follow supplier lead times.
                </div>
              )}

              {syncedItems.map((item, idx) => {
                const live = liveById.get(item.productId);
                const totalForProd = totalByProductId.get(item.productId) ?? item.quantity;
                const atStockLimit =
                  Boolean(live) &&
                  live!.availabilityStatus === 'In Stock' &&
                  totalForProd >= live!.stockQuantity;

                return (
                  <div
                    key={`${item.productId}-${item.selectedSize}-${item.selectedColor}`}
                    className="flex gap-3 pb-4 border-b border-[#F4F4F4] dark:border-[#242424]"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectProduct?.(item.productId)}
                      aria-label={`View details for ${item.name}`}
                      className="shrink-0 rounded-md overflow-hidden focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#B7F500]"
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 object-cover bg-[#F4F4F4] dark:bg-[#1E1E1E]"
                      />
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3] truncate">
                        {item.brand} · {item.availabilityStatus}
                      </p>
                      <button
                        type="button"
                        onClick={() => onInspectProduct?.(item.productId)}
                        className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5] truncate block max-w-full text-left hover:underline decoration-[#B7F500] decoration-2 underline-offset-4"
                      >
                        {item.name}
                      </button>
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3] mt-0.5">
                        {item.selectedSize} · {item.selectedColor}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#D4D4D4] dark:border-[#3A3A3A] rounded text-[#111111] dark:text-[#F5F5F5]">
                          <button
                            type="button"
                            aria-label={`Decrease quantity for ${item.name}`}
                            onClick={() => onUpdateQty(idx, -1)}
                            className="px-2 py-0.5 text-xs font-bold hover:bg-[#F4F4F4] dark:hover:bg-[#242424]"
                          >
                            −
                          </button>
                          <span className="px-2.5 text-xs font-mono-num">{item.quantity}</span>
                          <button
                            type="button"
                            aria-label={`Increase quantity for ${item.name}`}
                            disabled={atStockLimit}
                            onClick={() => onUpdateQty(idx, 1)}
                            className="px-2 py-0.5 text-xs font-bold hover:bg-[#F4F4F4] dark:hover:bg-[#242424] disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            +
                          </button>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono-num text-sm font-bold text-[#111111] dark:text-white">
                            {formatBDT(item.unitPrice * item.quantity)}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${item.name}`}
                            onClick={() => onRemoveItem(idx)}
                            className="text-[#737373] dark:text-[#A3A3A3] hover:text-[#991B1B] dark:hover:text-[#FCA5A5]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {upsells.length > 0 && onQuickAddProduct && (
            <div className="pt-2 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#525252] dark:text-[#A3A3A3]">
                Quick Ready-Stock Add-Ons
              </p>
              <div className="space-y-2">
                {upsells.map((prod) => {
                  const price = prod.discountPrice ?? prod.sellingPrice;
                  return (
                    <div
                      key={prod.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-md border border-[#E5E5E5] dark:border-[#2A2A2A] bg-[#FAFAFA] dark:bg-[#1B1B1B]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={prod.images[0]}
                          alt={prod.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded object-cover shrink-0 bg-[#E5E5E5] dark:bg-[#262626]"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] truncate">{prod.name}</p>
                          <p className="font-mono-num text-xs text-[#525252] dark:text-[#A3A3A3]">{formatBDT(price)}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onQuickAddProduct(prod)}
                        aria-label={`Add ${prod.name} to bag`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#111111] dark:bg-[#262626] text-white text-xs font-semibold hover:bg-[#292929] dark:hover:bg-[#333333] shrink-0"
                      >
                        <Plus className="w-3 h-3 text-[#B7F500]" />
                        <span>Add</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {syncedItems.length > 0 && (
          <div className="p-6 border-t border-[#E5E5E5] dark:border-[#2A2A2A] bg-[#FAFAFA] dark:bg-[#191919] space-y-3">
            <div className="flex items-center justify-between text-xs text-[#525252] dark:text-[#A3A3A3]">
              <span>Available Promo Codes</span>
              <span className="font-mono-num font-semibold text-[#111111] dark:text-[#F5F5F5]">
                GOPLAY100 · TEAM5 · GPKIT8
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#525252] dark:text-[#A3A3A3]">Subtotal</span>
              <span className="font-mono-num text-lg font-bold text-[#111111] dark:text-white">
                {formatBDT(subtotal)}
              </span>
            </div>
            <button
              type="button"
              disabled={hasBlockingStockIssue}
              onClick={onCheckout}
              className="w-full py-3.5 rounded-md bg-[#B7F500] text-[#111111] font-display font-bold text-sm hover:bg-[#a6df00] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {hasBlockingStockIssue ? 'Resolve Bag Availability First' : 'Proceed to Checkout'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}


