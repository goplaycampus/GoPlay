import { ArrowLeftRight, Check, Heart, ShoppingBag } from 'lucide-react';
import type { Language, Product } from '../types';
import { calculateDiscountPct, formatBDT } from '../utils/commerce';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  lang: Language;
  wishlisted: boolean;
  compared?: boolean;
  recommendationReason?: string;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare?: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({
  product,
  lang,
  wishlisted,
  compared = false,
  recommendationReason,
  onToggleWishlist,
  onToggleCompare,
  onSelectProduct,
  onQuickAdd,
}: ProductCardProps) {
  const displayName = lang === 'bn' && product.nameBn ? product.nameBn : product.name;
  const activePrice = product.discountPrice ?? product.sellingPrice;
  const discountPct = calculateDiscountPct(product.sellingPrice, product.discountPrice);
  const canOrder =
    product.availabilityStatus === 'In Stock' || product.availabilityStatus === 'Pre-order';

  const statusColor =
    product.availabilityStatus === 'In Stock'
      ? 'text-[#166534] dark:text-[#4ADE80]'
      : product.availabilityStatus === 'Pre-order'
      ? 'text-[#92400E] dark:text-[#FBBF24]'
      : 'text-[#525252] dark:text-[#A3A3A3]';

  return (
    <article className="group flex flex-col bg-[var(--gp-bg-elevated)] dark:bg-[#151515] border border-[var(--gp-border-subtle)] dark:border-[#2A2A2A] rounded-lg overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:hover:border-[#3E3E3E]">
      <div className="relative">
        <button
          type="button"
          onClick={() => onSelectProduct(product)}
          className="block w-full text-left focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#B7F500]"
          aria-label={`View ${displayName}`}
        >
          <ProductImage src={product.images[0]} alt={displayName} aspectClass="aspect-[4/3]" />
        </button>

        {product.isNewArrival && (
          <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-[#111111] text-[#B7F500] dark:bg-[#B7F500] dark:text-[#111111] text-[10px] font-bold uppercase tracking-wider pointer-events-none">
            New Arrival
          </span>
        )}

        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={wishlisted ? `Remove ${displayName} from wishlist` : `Save ${displayName} to wishlist`}
          className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/95 dark:bg-[#1A1A1A]/90 border border-[#E5E5E5] dark:border-[#333333] flex items-center justify-center text-[#111111] dark:text-[#F5F5F5] hover:bg-[#111111] hover:text-white dark:hover:bg-[#B7F500] dark:hover:text-[#111111] transition-colors"
        >
          <Heart className="w-4 h-4" fill={wishlisted ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="flex flex-col flex-1 p-4 gap-2">
        {recommendationReason && (
          <p className="text-[11px] font-semibold text-[#3F6212] dark:text-[#B7F500] truncate">
            {recommendationReason}
          </p>
        )}
        <div className="flex items-center justify-between gap-2 text-xs text-[#525252] dark:text-[#A3A3A3]">
          <div className="flex items-center gap-1.5 truncate">
            <span className="font-medium text-[#292929] dark:text-[#D4D4D4]">{product.categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${statusColor}`}>{product.availabilityStatus}</span>
          </div>
          {onToggleCompare && (
            <button
              type="button"
              onClick={() => onToggleCompare(product)}
              aria-pressed={compared}
              aria-label={compared ? `Remove ${displayName} from compare` : `Compare ${displayName}`}
              data-testid={`product-compare-btn-${product.id}`}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                compared
                  ? 'bg-[#111111] text-[#B7F500] dark:bg-[#B7F500] dark:text-[#111111]'
                  : 'text-[#525252] dark:text-[#A3A3A3] hover:text-[#111111] dark:hover:text-white hover:bg-[#F4F4F4] dark:hover:bg-[#222222]'
              }`}
            >
              {compared ? (
                <Check className="w-3 h-3" aria-hidden="true" />
              ) : (
                <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
              )}
              <span>{compared ? 'Comparing' : 'Compare'}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelectProduct(product)}
          className="text-left focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#B7F500]"
        >
          <h3 className="font-display text-base font-semibold text-[#111111] dark:text-[#F5F5F5] leading-snug line-clamp-2 group-hover:underline decoration-[#B7F500] decoration-2 underline-offset-4">
            {displayName}
          </h3>
        </button>

        <p className="text-xs text-[#525252] dark:text-[#A3A3A3] font-mono-num truncate">
          {product.brand} · {product.sizes.length} {product.sizes.length === 1 ? 'spec' : 'specs'} · {product.sku}
        </p>

        <div className="mt-auto pt-3 border-t border-[#F4F4F4] dark:border-[#242424] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="font-mono-num text-base font-bold text-[#111111] dark:text-white">
              {formatBDT(activePrice)}
            </span>
            {discountPct > 0 && (
              <>
                <span className="font-mono-num text-xs text-[#737373] dark:text-[#8A8A8A] line-through">
                  {formatBDT(product.sellingPrice)}
                </span>
                <span className="font-mono-num text-[11px] font-semibold text-[#166534] dark:text-[#4ADE80]">
                  -{discountPct}%
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={!canOrder}
            onClick={() => onQuickAdd(product)}
            aria-label={
              product.availabilityStatus === 'Pre-order'
                ? `Pre-order ${displayName}`
                : `Add ${displayName} to cart`
            }
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              canOrder
                ? product.availabilityStatus === 'Pre-order'
                  ? 'bg-[#292929] dark:bg-[#2A2A2A] text-white hover:bg-[#111111] dark:hover:bg-[#383838]'
                  : 'bg-[#B7F500] text-[#111111] hover:bg-[#a6df00]'
                : 'bg-[#F4F4F4] dark:bg-[#222222] text-[#737373] dark:text-[#7A7A7A] cursor-not-allowed'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>
              {product.availabilityStatus === 'Pre-order'
                ? lang === 'bn'
                  ? 'প্রি-অর্ডার'
                  : 'Pre-order'
                : canOrder
                ? lang === 'bn'
                  ? 'যোগ করুন'
                  : 'Add'
                : lang === 'bn'
                ? 'স্টক শেষ'
                : 'Unavailable'}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}

