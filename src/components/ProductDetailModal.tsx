import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Check, CheckCircle2, Copy, Heart, MapPin, Ruler, Share2, ShieldCheck, ShoppingBag, Star, Truck, X } from 'lucide-react';
import { api } from '../services/api';
import type { Language, Product, Review, StoreSettings } from '../types';
import {
  calculateDeliveryCharge,
  calculateDiscountPct,
  computeProductReviewSummary,
  formatBDT,
  getComplementaryProducts,
  validateReviewInput,
} from '../utils/commerce';
import { buildProductShareUrl } from '../utils/productShare';
import { getModalRecommendations } from '../utils/pdpRecommendations';
import {
  isProductAvailableForPurchase,
  isProductOutOfStockForNotify,
  isValidNotifyEmail,
  parseStoredRestockAlerts,
  removeLocalRestockAlert,
  RESTOCK_ALERTS_STORAGE_KEY,
  upsertLocalRestockAlert,
  type LocalRestockAlert,
} from '../utils/restockNotifications';
import { hasProductSizeGuide } from '../utils/sizeGuide';
import { getLowStockAlertLabel } from '../utils/storefrontEnhancements';
import { PriceAlertPanel } from './PriceAlertPanel';
import { ProductImage } from './ProductImage';
import { SizeGuideModal } from './SizeGuideModal';
import { ZoomableProductImage } from './ZoomableProductImage';

interface ProductDetailModalProps {
  product: Product;
  allProducts?: Product[];
  settings?: StoreSettings;
  lang: Language;
  wishlisted: boolean;
  reviews: Review[];
  userName?: string;
  userEmail?: string;
  onClose: () => void;
  onToggleWishlist: (id: string) => void;
  onAddToCart: (product: Product, size: string, color: string, quantity: number) => void;
  onSelectProduct?: (product: Product) => void;
  onReviewAdded: (review: Review) => void;
  onNotifyToast?: (message: string) => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

export function ProductDetailModal({
  product,
  allProducts = [],
  settings,
  lang,
  wishlisted,
  reviews,
  userName,
  userEmail,
  onClose,
  onToggleWishlist,
  onAddToCart,
  onSelectProduct,
  onReviewAdded,
  onNotifyToast,
}: ProductDetailModalProps) {
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || 'Standard');
  const [selectedColor, setSelectedColor] = useState(product.colors[0] || 'Default');
  const [quantity, setQuantity] = useState(1);
  const [deliveryZone, setDeliveryZone] = useState<'dhakaMetro' | 'dhakaSuburb' | 'nationwide'>('dhakaMetro');

  const [revName, setRevName] = useState(userName || '');
  const [revRating, setRevRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [revComment, setRevComment] = useState('');
  const [revBusy, setRevBusy] = useState(false);
  const [revError, setRevError] = useState<string | null>(null);
  const [revSuccess, setRevSuccess] = useState<string | null>(null);
  const [ratingFilter, setRatingFilter] = useState<number | 'all'>('all');
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [skuCopied, setSkuCopied] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const shareTimerRef = useRef<number | null>(null);
  const modalScrollRef = useRef<HTMLDivElement | null>(null);

  const [localAlerts, setLocalAlerts] = useState<LocalRestockAlert[]>(() => {
    try {
      return parseStoredRestockAlerts(window.localStorage.getItem(RESTOCK_ALERTS_STORAGE_KEY));
    } catch {
      return [];
    }
  });
  const [notifyEmail, setNotifyEmail] = useState(userEmail || '');
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [notifyError, setNotifyError] = useState<string | null>(null);
  const [notifySuccess, setNotifySuccess] = useState<string | null>(null);
  const [showNotifyFormOverride, setShowNotifyFormOverride] = useState(false);
  const [backInStockNotice, setBackInStockNotice] = useState<string | null>(null);

  const showNotifyPanel = isProductOutOfStockForNotify(product);
  const activeLocalAlert = useMemo(
    () => localAlerts.find((a) => a.productId === product.id) || null,
    [localAlerts, product.id]
  );

  useEffect(() => {
    modalScrollRef.current?.scrollTo({ top: 0 });
    setSelectedSize(product.sizes[0] || 'Standard');
    setSelectedColor(product.colors[0] || 'Default');
    setQuantity(1);
    setRevError(null);
    setRevSuccess(null);
    setRatingFilter('all');
    setSizeGuideOpen(false);
    setSkuCopied(false);
    setShareCopied(false);
    setNotifyBusy(false);
    setNotifyError(null);
    setShowNotifyFormOverride(false);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    if (shareTimerRef.current !== null) {
      window.clearTimeout(shareTimerRef.current);
      shareTimerRef.current = null;
    }
    if (userName) {
      setRevName((prev) => prev || userName);
    }
    if (userEmail) {
      setNotifyEmail((prev) => prev || userEmail);
    }

    if (isProductOutOfStockForNotify(product)) {
      setBackInStockNotice(null);
      const existingAlert = localAlerts.find((a) => a.productId === product.id);
      setNotifySuccess(
        existingAlert
          ? `Alert active for ${existingAlert.email}. We will notify you automatically when ${product.sku} becomes available.`
          : null
      );
    } else {
      setNotifySuccess(null);
      const hadAlert = localAlerts.find((a) => a.productId === product.id);
      if (hadAlert) {
        setBackInStockNotice(
          `Good news — ${product.name} (${product.sku}) is now available to order (alert registered for ${hadAlert.email}).`
        );
        const nextAlerts = removeLocalRestockAlert(localAlerts, product.id);
        setLocalAlerts(nextAlerts);
        try {
          window.localStorage.setItem(RESTOCK_ALERTS_STORAGE_KEY, JSON.stringify(nextAlerts));
        } catch {
          // Ignore storage quota errors
        }
      } else {
        setBackInStockNotice(null);
      }
    }
  }, [product, userName, userEmail]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sizeGuideOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, sizeGuideOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
    };
  }, []);

  const handleCopySku = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(product.sku);
      }
    } catch {
      // Clipboard writes may be restricted in non-HTTPS contexts; still show confirmation state.
    }
    setSkuCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setSkuCopied(false);
      copyTimerRef.current = null;
    }, 2000);
  };

  const handleShareProduct = async () => {
    const shareUrl = buildProductShareUrl(window.location.href, product);
    let copied = false;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    setShareCopied(true);
    if (shareTimerRef.current !== null) {
      window.clearTimeout(shareTimerRef.current);
    }
    shareTimerRef.current = window.setTimeout(() => {
      setShareCopied(false);
      shareTimerRef.current = null;
    }, 2200);

    onNotifyToast?.(
      copied
        ? 'Product link copied to clipboard!'
        : 'Product link ready — copy URL from your browser address bar.'
    );
  };

  const handleNotifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotifyError(null);
    setNotifySuccess(null);

    const trimmedEmail = notifyEmail.trim().toLowerCase();
    if (!trimmedEmail) {
      setNotifyError('Please enter your email address.');
      return;
    }
    if (!isValidNotifyEmail(trimmedEmail)) {
      setNotifyError('Please enter a valid email address (e.g., name@example.com).');
      return;
    }

    setNotifyBusy(true);
    try {
      const res = await api.subscribeRestockNotification(product.id, {
        email: trimmedEmail,
        selectedSize,
        selectedColor,
      });
      const nextAlerts = upsertLocalRestockAlert(localAlerts, {
        productId: product.id,
        sku: product.sku,
        email: trimmedEmail,
        createdAt: res.subscription.createdAt || new Date().toISOString(),
      });
      setLocalAlerts(nextAlerts);
      try {
        window.localStorage.setItem(RESTOCK_ALERTS_STORAGE_KEY, JSON.stringify(nextAlerts));
      } catch {
        // Ignore storage errors
      }
      setNotifyEmail(trimmedEmail);
      setShowNotifyFormOverride(false);
      setNotifySuccess(
        res.alreadySubscribed
          ? `Alert already active for ${trimmedEmail}. We will notify you automatically when ${product.sku} is restocked.`
          : `Alert confirmed for ${trimmedEmail}. You will receive an automated notification when ${product.sku} becomes available.`
      );
    } catch (err) {
      setNotifyError(err instanceof Error ? err.message : 'Unable to register restock alert.');
    } finally {
      setNotifyBusy(false);
    }
  };

  const showSizeGuide = useMemo(() => hasProductSizeGuide(product), [product]);
  const displayName = lang === 'bn' && product.nameBn ? product.nameBn : product.name;
  const displayDesc = lang === 'bn' && product.descriptionBn ? product.descriptionBn : product.description;
  const activePrice = product.discountPrice ?? product.sellingPrice;
  const discountPct = calculateDiscountPct(product.sellingPrice, product.discountPrice);
  const canOrder = isProductAvailableForPurchase(product);
  const lowStockLabel = getLowStockAlertLabel(product);
  const atMaxStock =
    product.availabilityStatus === 'In Stock' && quantity >= Math.max(1, product.stockQuantity);

  const reviewSummary = useMemo(
    () => computeProductReviewSummary(reviews, product.id, ratingFilter),
    [reviews, product.id, ratingFilter]
  );

  const estimatedDeliveryFee = useMemo(() => {
    const rates = settings
      ? {
          dhakaMetro: settings.dhakaMetroShipping,
          dhakaSuburb: settings.dhakaSuburbShipping,
          nationwide: settings.nationwideShipping,
          freeThreshold: settings.freeShippingThreshold,
        }
      : { dhakaMetro: 70, dhakaSuburb: 100, nationwide: 130, freeThreshold: 3500 };

    const div = deliveryZone === 'nationwide' ? 'Sylhet' : 'Dhaka';
    const dist = deliveryZone === 'dhakaMetro' ? 'Dhaka Metro' : deliveryZone === 'dhakaSuburb' ? 'Savar' : 'Sylhet';
    return calculateDeliveryCharge(
      div,
      dist,
      activePrice * quantity,
      product.availabilityStatus === 'Pre-order',
      rates
    );
  }, [activePrice, deliveryZone, product.availabilityStatus, quantity, settings]);

  const complementary = useMemo(
    () => getComplementaryProducts(product, allProducts, 3),
    [allProducts, product]
  );

  const recommendedForYou = useMemo(
    () => getModalRecommendations(product, allProducts, 4),
    [allProducts, product]
  );

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevError(null);
    setRevSuccess(null);

    const validation = validateReviewInput({
      customerName: revName,
      rating: revRating,
      comment: revComment,
    });
    if (!validation.valid) {
      setRevError(validation.error || 'Please complete your rating and review.');
      return;
    }

    setRevBusy(true);
    try {
      const res = await api.submitReview({
        productId: product.id,
        customerName: revName.trim(),
        rating: revRating,
        comment: revComment.trim(),
      });
      onReviewAdded(res.review);
      setRevName(userName || '');
      setRevRating(5);
      setRevComment('');
      setRatingFilter('all');
      setRevSuccess('Thank you — your genuine review has been published.');
    } catch (err) {
      setRevError(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setRevBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 dark:bg-black/75 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !sizeGuideOpen) {
          onClose();
        }
      }}
    >
      <div
        ref={modalScrollRef}
        className="bg-white dark:bg-[#141414] rounded-xl max-w-5xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-[#E5E5E5] dark:border-[#2A2A2A]"
      >
        <div className="sticky top-0 z-10 bg-white dark:bg-[#141414] border-b border-[#E5E5E5] dark:border-[#2A2A2A] px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3">
          <div className="text-xs text-[#525252] dark:text-[#A3A3A3] font-mono-num truncate min-w-0">
            {product.categoryLabel} · {product.brand} · {product.sku}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleShareProduct}
              data-testid="pdp-share-btn"
              aria-label={shareCopied ? `Link copied for ${displayName}` : `Share ${displayName}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] bg-[#FAFAFA] dark:bg-[#1E1E1E] text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] hover:border-[#111111] dark:hover:border-[#B7F500] focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#B7F500] transition-colors whitespace-nowrap shrink-0"
            >
              {shareCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#166534] dark:text-[#4ADE80]" aria-hidden="true" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Share</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="p-2 rounded-md hover:bg-[#F4F4F4] dark:hover:bg-[#222222] text-[#111111] dark:text-[#F5F5F5]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Sticky Media & Specs */}
          <div className="lg:col-span-6 space-y-6">
            <ZoomableProductImage
              key={product.id}
              src={product.images[0]}
              alt={displayName}
              aspectClass="aspect-[4/3]"
              priority
            />

            <div>
              <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5] mb-3">
                Technical Specifications
              </h3>
              <dl className="divide-y divide-[#E5E5E5] dark:divide-[#2A2A2A] border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg text-sm">
                <div className="px-4 py-2.5 flex justify-between gap-4">
                  <dt className="text-[#525252] dark:text-[#A3A3A3]">Model</dt>
                  <dd className="font-medium text-[#111111] dark:text-[#F5F5F5] text-right">{product.model}</dd>
                </div>
                <div className="px-4 py-2.5 flex justify-between gap-4">
                  <dt className="text-[#525252] dark:text-[#A3A3A3]">Weight &amp; Dimensions</dt>
                  <dd className="font-medium text-[#111111] dark:text-[#F5F5F5] text-right">{product.weightDimensions}</dd>
                </div>
                <div className="px-4 py-2.5 flex justify-between gap-4">
                  <dt className="text-[#525252] dark:text-[#A3A3A3]">Country of Origin</dt>
                  <dd className="font-medium text-[#111111] dark:text-[#F5F5F5] text-right">{product.countryOfOrigin}</dd>
                </div>
                {product.specifications.map((spec) => (
                  <div key={spec.label} className="px-4 py-2.5 flex justify-between gap-4">
                    <dt className="text-[#525252] dark:text-[#A3A3A3]">{spec.label}</dt>
                    <dd className="font-medium text-[#111111] dark:text-[#F5F5F5] text-right">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold mb-2">
                <span className="text-[#292929] dark:text-[#D4D4D4]">{product.brand}</span>
                <span aria-hidden="true" className="text-[#737373]">·</span>
                <span
                  className={
                    product.availabilityStatus === 'In Stock'
                      ? 'text-[#166534] dark:text-[#4ADE80]'
                      : product.availabilityStatus === 'Pre-order'
                      ? 'text-[#92400E] dark:text-[#FBBF24]'
                      : 'text-[#525252] dark:text-[#A3A3A3]'
                  }
                >
                  {product.availabilityStatus}
                  {product.availabilityStatus === 'In Stock' ? ` (${product.stockQuantity} units available)` : ''}
                </span>
              </div>
              {lowStockLabel && (
                <p
                  data-testid="pdp-low-stock-alert"
                  className="text-xs font-semibold text-[#B45309] dark:text-[#FBBF24] mb-1.5"
                >
                  {lowStockLabel}
                </p>
              )}

              <h2 id="pdp-title" className="font-display text-2xl sm:text-3xl font-extrabold text-[#111111] dark:text-[#F5F5F5]">
                {displayName}
              </h2>

              <div className="mt-2 flex items-center gap-2 text-xs">
                <a
                  href="#pdp-reviews"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#111111] dark:text-[#F5F5F5] hover:underline decoration-[#B7F500] decoration-2 underline-offset-4"
                  data-testid="pdp-header-rating"
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      reviewSummary.totalCount > 0
                        ? 'fill-[#111111] text-[#111111] dark:fill-[#B7F500] dark:text-[#B7F500]'
                        : 'text-[#A3A3A3] dark:text-[#666666]'
                    }`}
                  />
                  {reviewSummary.totalCount > 0 ? (
                    <span className="font-mono-num">
                      {reviewSummary.averageRating.toFixed(1)} · {reviewSummary.totalCount}{' '}
                      {reviewSummary.totalCount === 1 ? 'review' : 'reviews'}
                    </span>
                  ) : (
                    <span className="text-[#525252] dark:text-[#A3A3A3] font-normal">
                      No reviews yet · Write the first
                    </span>
                  )}
                </a>
              </div>

              <div className="mt-3 flex flex-wrap items-baseline gap-3">
                <span className="font-mono-num text-2xl font-bold text-[#111111] dark:text-[#F5F5F5]">
                  {formatBDT(activePrice)}
                </span>
                {discountPct > 0 && (
                  <>
                    <span className="font-mono-num text-base text-[#737373] dark:text-[#8E8E8E] line-through">
                      {formatBDT(product.sellingPrice)}
                    </span>
                    <span className="font-mono-num text-xs font-bold text-[#166534] dark:text-[#4ADE80]">
                      Save {discountPct}%
                    </span>
                  </>
                )}
              </div>

              <div
                className="mt-2.5 flex flex-wrap items-center gap-2.5 text-xs"
                data-testid="pdp-sku-row"
              >
                <span className="font-semibold text-[#525252] dark:text-[#A3A3A3]">
                  Support SKU:
                </span>
                <span
                  className="font-mono-num text-sm font-bold text-[#111111] dark:text-[#F5F5F5] tracking-tight select-all"
                  data-testid="pdp-sku-value"
                >
                  {product.sku}
                </span>
                <button
                  type="button"
                  onClick={handleCopySku}
                  aria-label={skuCopied ? `Copied SKU ${product.sku}` : `Copy SKU ${product.sku}`}
                  data-testid="pdp-copy-sku-btn"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] bg-[#FAFAFA] dark:bg-[#1E1E1E] text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] hover:border-[#111111] dark:hover:border-[#B7F500] focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#B7F500] transition-colors whitespace-nowrap shrink-0"
                >
                  {skuCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#166534] dark:text-[#4ADE80]" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <p className="mt-4 text-sm text-[#292929] dark:text-[#D4D4D4] leading-relaxed">{displayDesc}</p>
            </div>

            {product.availabilityStatus === 'Pre-order' && (
              <div className="p-4 rounded-lg bg-[#FFFBEB] dark:bg-[#231A09] border border-[#FDE68A] dark:border-[#78350F] text-xs text-[#92400E] dark:text-[#FCD34D] leading-relaxed">
                <strong>Pre-order Notice:</strong> This item is sourced from our supplier network after order confirmation. Delivery dates ({product.deliveryEstimate}) are supplier-dependent estimates, not guaranteed dates until dispatched.
              </div>
            )}

            {/* Variations */}
            <div className="space-y-4 pt-2 border-t border-[#E5E5E5] dark:border-[#2A2A2A]">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5]">
                    Size / Specification
                  </span>
                  {showSizeGuide && (
                    <button
                      type="button"
                      onClick={() => setSizeGuideOpen(true)}
                      data-testid="open-size-guide-btn"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-[#B7F500] hover:underline decoration-[#B7F500] decoration-2 underline-offset-4"
                    >
                      <Ruler className="w-3.5 h-3.5" />
                      <span>Size Guide</span>
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`px-3 py-2 rounded-md text-xs font-semibold border transition-colors ${
                        selectedSize === size
                          ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#B7F500] dark:text-[#111111] dark:border-[#B7F500]'
                          : 'bg-white dark:bg-[#1E1E1E] text-[#111111] dark:text-[#F5F5F5] border-[#D4D4D4] dark:border-[#3A3A3A] hover:border-[#111111] dark:hover:border-[#F5F5F5]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-2">
                  Colourway
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`px-3 py-2 rounded-md text-xs font-semibold border transition-colors ${
                        selectedColor === color
                          ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#B7F500] dark:text-[#111111] dark:border-[#B7F500]'
                          : 'bg-white dark:bg-[#1E1E1E] text-[#111111] dark:text-[#F5F5F5] border-[#D4D4D4] dark:border-[#3A3A3A] hover:border-[#111111] dark:hover:border-[#F5F5F5]'
                      }`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <div className="flex items-center border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md bg-white dark:bg-[#1C1C1C]">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3 py-2.5 text-sm font-bold text-[#111111] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#262626]"
                  >
                    −
                  </button>
                  <span className="px-3 py-2.5 text-sm font-mono-num font-semibold text-[#111111] dark:text-[#F5F5F5]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={atMaxStock}
                    onClick={() =>
                      setQuantity((q) =>
                        product.availabilityStatus === 'In Stock'
                          ? Math.min(Math.max(1, product.stockQuantity), q + 1)
                          : q + 1
                      )
                    }
                    className="px-3 py-2.5 text-sm font-bold text-[#111111] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#262626] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!canOrder}
                  onClick={() => {
                    onAddToCart(product, selectedSize, selectedColor, quantity);
                    onClose();
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-md font-display font-bold text-sm transition-colors ${
                    canOrder
                      ? product.availabilityStatus === 'Pre-order'
                        ? 'bg-[#111111] text-white hover:bg-[#292929] dark:bg-[#262626] dark:border dark:border-[#B7F500] dark:text-[#B7F500] dark:hover:bg-[#303030]'
                        : 'bg-[#B7F500] text-[#111111] hover:bg-[#a6df00]'
                      : 'bg-[#E5E5E5] dark:bg-[#262626] text-[#737373] dark:text-[#8E8E8E] cursor-not-allowed'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {product.availabilityStatus === 'Pre-order'
                      ? 'Add Pre-order to Bag'
                      : canOrder
                      ? 'Add to Bag'
                      : product.availabilityStatus}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label="Toggle wishlist"
                  className="p-3 rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] text-[#111111] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#222222]"
                >
                  <Heart className="w-5 h-5" fill={wishlisted ? 'currentColor' : 'none'} />
                </button>
              </div>

              {backInStockNotice && !showNotifyPanel && (
                <div
                  role="status"
                  data-testid="back-in-stock-notice"
                  className="p-3.5 rounded-lg bg-[#F0FDF4] dark:bg-[#0B2214] border border-[#BBF7D0] dark:border-[#166534] text-xs font-medium text-[#166534] dark:text-[#86EFAC]"
                >
                  {backInStockNotice}
                </div>
              )}

              {showNotifyPanel && (
                <div
                  data-testid="notify-me-panel"
                  className="p-4 rounded-lg bg-[#FAFAFA] dark:bg-[#1B1B1B] border border-[#D4D4D4] dark:border-[#3A3A3A] space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <Bell
                      className="w-4 h-4 text-[#111111] dark:text-[#B7F500] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="space-y-0.5">
                      <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">
                        {product.availabilityStatus === 'Coming Soon'
                          ? 'Notify Me at Launch'
                          : 'Notify Me When Back in Stock'}
                      </h3>
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3] leading-relaxed">
                        Enter your email for an automated notification as soon as{' '}
                        <span className="font-mono-num font-semibold text-[#111111] dark:text-[#F5F5F5]">
                          {product.sku}
                        </span>{' '}
                        becomes available.
                      </p>
                    </div>
                  </div>

                  {notifySuccess && !showNotifyFormOverride ? (
                    <div
                      role="status"
                      data-testid="notify-me-confirmation"
                      className="p-3 rounded-md bg-[#F0FDF4] dark:bg-[#0B2214] border border-[#BBF7D0] dark:border-[#166534] text-xs text-[#166534] dark:text-[#86EFAC] space-y-2"
                    >
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span className="font-medium leading-relaxed">{notifySuccess}</span>
                      </div>
                      <div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowNotifyFormOverride(true);
                            setNotifyError(null);
                          }}
                          className="text-xs font-semibold text-[#111111] dark:text-[#B7F500] underline underline-offset-4"
                        >
                          Notify another email
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleNotifySubmit} noValidate className="space-y-2.5">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <label htmlFor="notify-me-email" className="sr-only">
                          Email address for restock alert
                        </label>
                        <input
                          id="notify-me-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={notifyEmail}
                          onChange={(e) => {
                            setNotifyEmail(e.target.value);
                            if (notifyError) setNotifyError(null);
                          }}
                          placeholder="you@example.com"
                          className="flex-1 min-h-[40px] border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md px-3 py-2 text-xs bg-white dark:bg-[#141414] text-[#111111] dark:text-[#F5F5F5] placeholder:text-[#737373] dark:placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#111111] dark:focus:border-[#B7F500]"
                        />
                        <button
                          type="submit"
                          disabled={notifyBusy}
                          data-testid="notify-me-submit-btn"
                          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] text-xs font-display font-bold hover:bg-[#292929] dark:hover:bg-[#a6df00] disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
                        >
                          <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{notifyBusy ? 'Saving...' : 'Notify Me'}</span>
                        </button>
                      </div>

                      {activeLocalAlert && showNotifyFormOverride && (
                        <p className="text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                          Currently registered for {activeLocalAlert.email}.{' '}
                          <button
                            type="button"
                            onClick={() => setShowNotifyFormOverride(false)}
                            className="font-semibold text-[#111111] dark:text-[#F5F5F5] underline underline-offset-4"
                          >
                            Cancel
                          </button>
                        </p>
                      )}

                      {notifyError && (
                        <p
                          role="alert"
                          data-testid="notify-me-error"
                          className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#281010] border border-[#FECACA] dark:border-[#7F1D1D] rounded-md px-3 py-2"
                        >
                          {notifyError}
                        </p>
                      )}
                    </form>
                  )}
                </div>
              )}

              <PriceAlertPanel
                product={product}
                userEmail={userEmail}
                onNotifyToast={onNotifyToast}
              />
            </div>

            {/* Delivery, Shipping Estimator, Warranty & Return Transparency */}
            <div className="space-y-3 pt-4 border-t border-[#E5E5E5] dark:border-[#2A2A2A] text-xs text-[#292929] dark:text-[#D4D4D4]">
              <div className="flex items-start gap-2.5">
                <Truck className="w-4 h-4 text-[#111111] dark:text-[#B7F500] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#111111] dark:text-[#F5F5F5]">Estimated Delivery:</strong>{' '}
                  {product.deliveryEstimate}
                </div>
              </div>

              <div className="p-3 rounded-md bg-[#FAFAFA] dark:bg-[#1B1B1B] border border-[#E5E5E5] dark:border-[#2A2A2A] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#111111] dark:text-[#B7F500] shrink-0" />
                  <label htmlFor="pdp-delivery-zone" className="font-semibold text-[#111111] dark:text-[#F5F5F5]">
                    Shipping Estimator:
                  </label>
                  <select
                    id="pdp-delivery-zone"
                    value={deliveryZone}
                    onChange={(e) =>
                      setDeliveryZone(e.target.value as 'dhakaMetro' | 'dhakaSuburb' | 'nationwide')
                    }
                    className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2 py-1 text-xs font-medium"
                  >
                    <option value="dhakaMetro">Dhaka Metro</option>
                    <option value="dhakaSuburb">Dhaka Suburbs</option>
                    <option value="nationwide">Outside Dhaka (64 Districts)</option>
                  </select>
                </div>
                <span className="font-mono-num font-bold text-[#111111] dark:text-[#F5F5F5]">
                  {estimatedDeliveryFee === 0
                    ? 'Free Shipping Unlocked (৳0)'
                    : `${formatBDT(estimatedDeliveryFee)} delivery`}
                </span>
              </div>

              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#111111] dark:text-[#B7F500] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#111111] dark:text-[#F5F5F5]">Warranty &amp; QC:</strong>{' '}
                  {product.warrantyInfo} ·{' '}
                  <strong className="text-[#111111] dark:text-[#F5F5F5]">Returns:</strong>{' '}
                  {product.returnEligibility}
                </div>
              </div>
            </div>

            {/* Genuine Reviews Section */}
            <div id="pdp-reviews" className="pt-6 border-t border-[#E5E5E5] dark:border-[#2A2A2A] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5]">
                  Customer Reviews ({reviewSummary.totalCount})
                </h3>
                {ratingFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setRatingFilter('all')}
                    className="text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] underline underline-offset-4"
                  >
                    Show all ratings
                  </button>
                )}
              </div>

              {reviewSummary.totalCount > 0 && (
                <div
                  className="p-4 rounded-lg bg-[#FAFAFA] dark:bg-[#1B1B1B] border border-[#E5E5E5] dark:border-[#2A2A2A] grid grid-cols-1 sm:grid-cols-12 gap-4 items-center"
                  data-testid="pdp-review-summary"
                >
                  <div className="sm:col-span-4">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono-num text-3xl font-extrabold text-[#111111] dark:text-[#F5F5F5]">
                        {reviewSummary.averageRating.toFixed(1)}
                      </span>
                      <span className="text-xs font-mono-num text-[#525252] dark:text-[#A3A3A3]">/ 5</span>
                    </div>
                    <div className="mt-1 flex items-center gap-0.5" aria-hidden="true">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= Math.round(reviewSummary.averageRating)
                              ? 'fill-[#111111] text-[#111111] dark:fill-[#B7F500] dark:text-[#B7F500]'
                              : 'text-[#D4D4D4] dark:text-[#444444]'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-1 text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                      Based on {reviewSummary.totalCount}{' '}
                      {reviewSummary.totalCount === 1 ? 'review' : 'reviews'}
                    </p>
                  </div>

                  <div className="sm:col-span-8 space-y-1.5">
                    {reviewSummary.breakdown.map((row) => {
                      const active = ratingFilter === row.stars;
                      return (
                        <button
                          key={row.stars}
                          type="button"
                          onClick={() =>
                            setRatingFilter((prev) => (prev === row.stars ? 'all' : row.stars))
                          }
                          aria-pressed={active}
                          className={`w-full flex items-center gap-2 text-xs rounded px-1.5 py-0.5 transition-colors ${
                            active
                              ? 'bg-[#B7F500]/40 dark:bg-[#B7F500]/25 font-bold'
                              : 'hover:bg-white dark:hover:bg-[#242424]'
                          }`}
                        >
                          <span className="w-8 text-left font-mono-num font-semibold text-[#111111] dark:text-[#F5F5F5]">
                            {row.stars}★
                          </span>
                          <div className="flex-1 h-2 bg-[#E5E5E5] dark:bg-[#2E2E2E] rounded overflow-hidden">
                            <div
                              className="h-full bg-[#111111] dark:bg-[#B7F500] transition-all"
                              style={{ width: `${row.percentage}%` }}
                            />
                          </div>
                          <span className="w-6 text-right font-mono-num text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                            {row.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {reviewSummary.totalCount === 0 ? (
                <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                  No customer reviews recorded yet for this listing. Share honest feedback below to help fellow athletes.
                </p>
              ) : reviewSummary.filteredReviews.length === 0 ? (
                <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                  No {ratingFilter}-star reviews yet.{' '}
                  <button
                    type="button"
                    onClick={() => setRatingFilter('all')}
                    className="font-semibold text-[#111111] dark:text-[#F5F5F5] underline"
                  >
                    View all {reviewSummary.totalCount} reviews
                  </button>
                  .
                </p>
              ) : (
                <div className="space-y-3" data-testid="pdp-review-list">
                  {reviewSummary.filteredReviews.map((rev) => {
                    const formattedDate = rev.createdAt
                      ? new Date(rev.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : '';
                    return (
                      <article
                        key={rev.id}
                        className="p-3.5 rounded-lg bg-[#F4F4F4] dark:bg-[#1B1B1B] border border-[#E5E5E5] dark:border-[#2A2A2A] text-xs space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#111111] dark:text-[#F5F5F5]">
                              {rev.customerName}
                            </span>
                            {rev.verifiedPurchase && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white dark:bg-[#111111] border border-[#D4D4D4] dark:border-[#3A3A3A] text-[10px] font-semibold text-[#166534] dark:text-[#4ADE80]">
                                <CheckCircle2 className="w-3 h-3" />
                                Verified
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <div
                              className="flex items-center gap-0.5"
                              aria-label={`Rated ${rev.rating} out of 5 stars`}
                            >
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-3 h-3 ${
                                    s <= rev.rating
                                      ? 'fill-[#111111] text-[#111111] dark:fill-[#B7F500] dark:text-[#B7F500]'
                                      : 'text-[#D4D4D4] dark:text-[#444444]'
                                  }`}
                                />
                              ))}
                            </div>
                            {formattedDate && (
                              <span className="text-[11px] font-mono-num text-[#737373] dark:text-[#8E8E8E]">
                                {formattedDate}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-[#292929] dark:text-[#D4D4D4] leading-relaxed">{rev.comment}</p>
                      </article>
                    );
                  })}
                </div>
              )}

              <form
                onSubmit={handleReviewSubmit}
                noValidate
                className="space-y-3 pt-3 border-t border-[#F4F4F4] dark:border-[#242424]"
                aria-label="Write a product review"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#111111] dark:text-[#F5F5F5]">Write a Review</span>
                  <div className="flex items-center gap-1.5" role="group" aria-label="Star rating">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = (hoverRating ?? revRating) >= star;
                      return (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRevRating(star)}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(null)}
                          aria-label={`Rate ${star} ${star === 1 ? 'star' : 'stars'}`}
                          aria-pressed={revRating === star}
                          className="p-1 rounded hover:bg-[#F4F4F4] dark:hover:bg-[#242424] focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#B7F500]"
                        >
                          <Star
                            className={`w-4 h-4 transition-colors ${
                              active
                                ? 'fill-[#111111] text-[#111111] dark:fill-[#B7F500] dark:text-[#B7F500]'
                                : 'text-[#D4D4D4] dark:text-[#444444]'
                            }`}
                          />
                        </button>
                      );
                    })}
                    <span className="ml-1 text-[11px] font-mono-num font-semibold text-[#525252] dark:text-[#A3A3A3]">
                      {revRating}/5 · {RATING_LABELS[revRating]}
                    </span>
                  </div>
                </div>

                <div>
                  <label htmlFor="review-author-name" className="sr-only">
                    Your name
                  </label>
                  <input
                    id="review-author-name"
                    type="text"
                    required
                    value={revName}
                    onChange={(e) => setRevName(e.target.value)}
                    placeholder="Your name"
                    className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md px-3 py-2 text-xs bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] placeholder:text-[#737373] dark:placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#111111] dark:focus:border-[#B7F500]"
                  />
                </div>

                <div>
                  <label htmlFor="review-comment" className="sr-only">
                    Review comment
                  </label>
                  <textarea
                    id="review-comment"
                    required
                    rows={3}
                    value={revComment}
                    onChange={(e) => setRevComment(e.target.value)}
                    placeholder="Share honest feedback on build, sizing, or match performance..."
                    className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md px-3 py-2 text-xs bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] placeholder:text-[#737373] dark:placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#111111] dark:focus:border-[#B7F500]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="submit"
                    disabled={revBusy}
                    className="px-4 py-2 rounded-md bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] text-xs font-semibold hover:bg-[#292929] dark:hover:bg-[#a6df00] disabled:opacity-60"
                  >
                    {revBusy ? 'Posting...' : 'Post Review'}
                  </button>
                  <span className="text-[11px] text-[#737373] dark:text-[#8E8E8E]">
                    Appears immediately under Customer Reviews.
                  </span>
                </div>

                {revError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#281010] border border-[#FECACA] dark:border-[#7F1D1D] rounded-md px-3 py-2"
                  >
                    {revError}
                  </p>
                )}
                {revSuccess && (
                  <p
                    role="status"
                    className="text-xs font-medium text-[#166534] dark:text-[#86EFAC] bg-[#F0FDF4] dark:bg-[#0B2214] border border-[#BBF7D0] dark:border-[#166534] rounded-md px-3 py-2"
                  >
                    {revSuccess}
                  </p>
                )}
              </form>
            </div>
          </div>
        </div>

        {complementary.length > 0 && onSelectProduct && (
          <div className="px-6 sm:px-8 pb-6 pt-6 border-t border-[#E5E5E5] dark:border-[#2A2A2A] bg-[#FAFAFA] dark:bg-[#181818]">
            <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5] mb-3">
              Complete Your Kit
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {complementary.map((item) => {
                const itemName = lang === 'bn' && item.nameBn ? item.nameBn : item.name;
                const itemPrice = item.discountPrice ?? item.sellingPrice;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectProduct(item)}
                    className="flex items-center gap-3 p-3 rounded-lg border border-[#E5E5E5] dark:border-[#2A2A2A] bg-white dark:bg-[#1E1E1E] text-left hover:border-[#111111] dark:hover:border-[#B7F500] transition-colors"
                  >
                    <div className="w-16 h-12 rounded overflow-hidden shrink-0 bg-[#F4F4F4] dark:bg-[#262626]">
                      <ProductImage src={item.images[0]} alt={itemName} aspectClass="aspect-[4/3]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] truncate">
                        {itemName}
                      </p>
                      <p className="font-mono-num text-xs font-bold text-[#292929] dark:text-[#D4D4D4] mt-0.5">
                        {formatBDT(itemPrice)} · {item.availabilityStatus}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {recommendedForYou.items.length > 0 && onSelectProduct && (
          <section
            aria-labelledby="pdp-recommended-heading"
            data-testid="pdp-recommended-section"
            className="px-6 sm:px-8 pb-8 pt-6 border-t border-[#E5E5E5] dark:border-[#2A2A2A] bg-[#F4F4F4]/60 dark:bg-[#141414]"
          >
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-4">
              <h3
                id="pdp-recommended-heading"
                className="font-display text-base font-extrabold text-[#111111] dark:text-[#F5F5F5]"
              >
                Recommended for You
              </h3>
              <p
                data-testid="pdp-recommended-subtitle"
                className="text-xs text-[#525252] dark:text-[#A3A3A3]"
              >
                Based on {product.categoryLabel} &amp; price range (
                <span className="font-mono-num">
                  {formatBDT(recommendedForYou.priceBand.min)} –{' '}
                  {formatBDT(recommendedForYou.priceBand.max)}
                </span>
                )
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {recommendedForYou.items.map(({ product: rec, reasonLabel }) => {
                const recName = lang === 'bn' && rec.nameBn ? rec.nameBn : rec.name;
                const recPrice = rec.discountPrice ?? rec.sellingPrice;
                const recHasDiscount =
                  typeof rec.discountPrice === 'number' && rec.discountPrice < rec.sellingPrice;

                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => onSelectProduct(rec)}
                    data-testid={`pdp-recommended-card-${rec.id}`}
                    className="group flex flex-col rounded-lg border border-[#E5E5E5] dark:border-[#2A2A2A] bg-white dark:bg-[#1C1C1C] overflow-hidden text-left hover:border-[#111111] dark:hover:border-[#B7F500] focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#B7F500] transition-colors"
                  >
                    <div className="w-full bg-[#F4F4F4] dark:bg-[#262626] overflow-hidden">
                      <ProductImage
                        src={rec.images[0]}
                        alt={recName}
                        aspectClass="aspect-[4/3]"
                        className="group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-[#525252] dark:text-[#B7F500] truncate">
                          {reasonLabel}
                        </p>
                        <p className="text-xs font-bold text-[#111111] dark:text-[#F5F5F5] line-clamp-2 leading-snug">
                          {recName}
                        </p>
                      </div>

                      <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-[#F4F4F4] dark:border-[#2A2A2A]">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono-num text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">
                            {formatBDT(recPrice)}
                          </span>
                          {recHasDiscount && (
                            <span className="font-mono-num text-[11px] text-[#737373] dark:text-[#8E8E8E] line-through">
                              {formatBDT(rec.sellingPrice)}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-medium text-[#525252] dark:text-[#A3A3A3] whitespace-nowrap">
                          {rec.availabilityStatus}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {sizeGuideOpen && showSizeGuide && (
        <SizeGuideModal
          product={product}
          selectedSize={selectedSize}
          onSelectSize={setSelectedSize}
          onClose={() => setSizeGuideOpen(false)}
        />
      )}
    </div>
  );
}
