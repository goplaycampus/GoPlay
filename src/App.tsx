import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, SEED_COUPONS, SEED_PRODUCTS } from './data/catalog';
import { api, getAuthToken, setAuthToken } from './services/api';
import type { CartItem, Coupon, Language, LoyaltySummary, Order, Product, Review, StoreSettings, UserAccount } from './types';
import {
  formatBDT,
  mergeUniqueReviews,
  NEWSLETTER_STORAGE_KEY,
  parseStoredNewsletterSubscribers,
  RECENTLY_VIEWED_LIMIT,
  parseStoredProductIds,
  recordRecentlyViewedProductId,
  resolveInitialTheme,
  resolveRecentlyViewedProducts,
  subscribeNewsletterEmail,
  THEME_STORAGE_KEY,
  toggleThemeMode,
  unsubscribeNewsletterEmail,
  type NewsletterSubscriber,
  type ShopQuickPreset,
  type ThemeMode,
} from './utils/commerce';
import {
  buildProductShareUrl,
  buildUrlWithoutSharedProduct,
  extractSharedProductKey,
  findProductByShareKey,
} from './utils/productShare';
import { AccountPage, WishlistPage } from './components/AccountWishlistPage';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutPage } from './components/CheckoutPage';
import { CompareBar, CompareModal } from './components/CompareModal';
import { Footer } from './components/Footer';
import { GearFinderModal } from './components/GearFinderModal';
import { Header, type AppPage } from './components/Header';
import { HomePage } from './components/HomePage';
import { InfoPages } from './components/InfoPages';
import { PreOrderB2BPage } from './components/PreOrderB2BPage';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductRequestPage } from './components/ProductRequestPage';
import { ShopPage } from './components/ShopPage';
import { TrackingPage } from './components/TrackingPage';
import { isProductOrderableForKit } from './utils/kitBuilder';
import {
  COMPARE_STORAGE_KEY,
  MAX_COMPARE_PRODUCTS,
  parseStoredCompareIds,
  resolveComparedProducts,
  toggleCompareProductId,
} from './utils/productCompare';
import {
  addProductToCartWithStockLimit,
  updateCartItemQuantityWithStockLimit,
} from './utils/storefrontEnhancements';

const CART_STORAGE_KEY = 'goplay_cart_v1';
const WISHLIST_STORAGE_KEY = 'goplay_wishlist_v1';
const RECENTLY_VIEWED_STORAGE_KEY = 'goplay_recently_viewed_v1';

export default function App() {
  const [page, setPage] = useState<AppPage>('home');
  const [shopCategory, setShopCategory] = useState<string>('');
  const [shopPreset, setShopPreset] = useState<ShopQuickPreset>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [trackCode, setTrackCode] = useState<string>('');
  const [lang, setLang] = useState<Language>('en');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      const prefersDark =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      return resolveInitialTheme(stored, prefersDark);
    } catch {
      return 'light';
    }
  });

  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [coupons, setCoupons] = useState<Coupon[]>(SEED_COUPONS);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(() => {
    if (typeof window === 'undefined') return null;
    const key = extractSharedProductKey(window.location.search);
    return findProductByShareKey(SEED_PRODUCTS, key) ?? null;
  });
  const pendingShareKeyRef = useRef<string | null>(
    typeof window !== 'undefined' ? extractSharedProductKey(window.location.search) : null
  );

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      return parseStoredProductIds(
        localStorage.getItem(RECENTLY_VIEWED_STORAGE_KEY),
        RECENTLY_VIEWED_LIMIT
      );
    } catch {
      return [];
    }
  });

  const [newsletterSubscribers, setNewsletterSubscribers] = useState<NewsletterSubscriber[]>(() => {
    try {
      return parseStoredNewsletterSubscribers(localStorage.getItem(NEWSLETTER_STORAGE_KEY));
    } catch {
      return [];
    }
  });

  const [user, setUser] = useState<UserAccount | null>(null);
  const [userLoyaltySummary, setUserLoyaltySummary] = useState<LoyaltySummary | null>(null);
  const [pendingLoyaltyPoints, setPendingLoyaltyPoints] = useState<number | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>(() => {
    try {
      return parseStoredCompareIds(
        localStorage.getItem(COMPARE_STORAGE_KEY),
        MAX_COMPARE_PRODUCTS
      );
    } catch {
      return [];
    }
  });
  const [compareOpen, setCompareOpen] = useState(false);
  const [scrolledPastBanner, setScrolledPastBanner] = useState(false);
  const [gearFinderOpen, setGearFinderOpen] = useState(false);
  const [suggestedPromoCode, setSuggestedPromoCode] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const loadCatalog = useCallback(async () => {
    try {
      const data = await api.getCatalog();
      setProducts(data.products);
      setSettings(data.settings);
      if (Array.isArray(data.coupons)) {
        setCoupons(data.coupons);
      }
      setReviews((prev) => mergeUniqueReviews(data.reviews, prev));
      const pendingKey = pendingShareKeyRef.current;
      if (pendingKey) {
        const matched = findProductByShareKey(data.products, pendingKey);
        if (matched) {
          setSelectedProduct(matched);
        }
        pendingShareKeyRef.current = null;
      } else {
        setSelectedProduct((prev) =>
          prev ? data.products.find((p) => p.id === prev.id) ?? prev : null
        );
      }
    } catch {
      // Fall back to deterministic seed catalog if backend is starting
    }
  }, []);

  useEffect(() => {
    loadCatalog();
    if (getAuthToken()) {
      api
        .getMe()
        .then((res) => {
          setUser(res.user);
          setUserLoyaltySummary(res.loyalty ?? null);
        })
        .catch(() => {
          setAuthToken(null);
        });
    }
  }, [loadCatalog]);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENTLY_VIEWED_STORAGE_KEY, JSON.stringify(recentlyViewedIds));
    } catch {
      // Ignore storage quota / privacy mode write errors
    }
  }, [recentlyViewedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(compareIds));
    } catch {
      // Ignore storage errors
    }
  }, [compareIds]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const onScroll = () => {
      setScrolledPastBanner(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => toggleThemeMode(prev));
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  const handleSelectProduct = useCallback((product: Product) => {
    pendingShareKeyRef.current = null;
    setSelectedProduct(product);
    setRecentlyViewedIds((prev) =>
      recordRecentlyViewedProductId(prev, product.id, RECENTLY_VIEWED_LIMIT)
    );
    try {
      const nextUrl = buildProductShareUrl(window.location.href, product);
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // Ignore history errors in restricted environments
    }
  }, []);

  const handleCloseProductModal = useCallback(() => {
    pendingShareKeyRef.current = null;
    setSelectedProduct(null);
    try {
      const nextUrl = buildUrlWithoutSharedProduct(window.location.href);
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // Ignore history errors
    }
  }, []);

  const handleClearRecentlyViewed = useCallback(() => {
    setRecentlyViewedIds([]);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(NEWSLETTER_STORAGE_KEY, JSON.stringify(newsletterSubscribers));
    } catch {
      // Ignore storage errors
    }
  }, [newsletterSubscribers]);

  const handleSubscribeNewsletter = useCallback(
    (rawEmail: string) => {
      const result = subscribeNewsletterEmail(newsletterSubscribers, rawEmail);
      if (!result.ok) {
        return result;
      }
      if (!result.alreadySubscribed) {
        setNewsletterSubscribers(result.subscribers);
        showToast(`Subscribed ${result.subscriber.email} to GoPlay updates`);
      } else {
        showToast(`${result.subscriber.email} is already subscribed`);
      }
      return {
        ok: true as const,
        alreadySubscribed: result.alreadySubscribed,
        subscriber: result.subscriber,
      };
    },
    [newsletterSubscribers, showToast]
  );

  const handleUnsubscribeNewsletter = useCallback(
    (rawEmail: string) => {
      setNewsletterSubscribers((prev) => unsubscribeNewsletterEmail(prev, rawEmail));
      showToast('Removed email from newsletter updates');
    },
    [showToast]
  );

  const handleReviewAdded = useCallback(
    (review: Review) => {
      setReviews((prev) => mergeUniqueReviews([review], prev));
      showToast('Review published — thank you for your feedback');
    },
    [showToast]
  );

  const handleNavigate = useCallback(
    (target: AppPage, opts?: { category?: string; preset?: ShopQuickPreset }) => {
      if (target === 'shop') {
        setShopCategory(opts?.category || '');
        setShopPreset(opts?.preset || 'all');
      } else {
        setShopCategory('');
        setShopPreset('all');
      }
      setPage(target);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    []
  );

  const handleRedeemLoyaltyAtCheckout = useCallback(
    (points: number) => {
      const cleanPts = Math.max(0, Math.floor(points));
      if (cleanPts <= 0) return;
      setPendingLoyaltyPoints(cleanPts);
      if (cart.length > 0) {
        handleNavigate('checkout');
        showToast(`Applying ${cleanPts} loyalty points (−${formatBDT(cleanPts)}) at checkout`);
      } else {
        showToast(`${cleanPts} loyalty points queued — add gear to your bag to redeem at checkout`);
      }
    },
    [cart.length, handleNavigate, showToast]
  );

  const handleUserChange = useCallback((nextUser: UserAccount | null) => {
    setUser(nextUser);
    if (!nextUser) {
      setUserLoyaltySummary(null);
      setPendingLoyaltyPoints(null);
    }
  }, []);

  const handleSearchSubmit = (q: string) => {
    setSearchQuery(q);
    setShopCategory('');
    setShopPreset('all');
    setPage('shop');
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist');
      return next;
    });
  };

  const handleToggleCompare = (product: Product) => {
    const result = toggleCompareProductId(compareIds, product.id, MAX_COMPARE_PRODUCTS);
    if (result.action === 'limit-reached') {
      showToast(`You can compare up to ${MAX_COMPARE_PRODUCTS} products at once`);
      return;
    }
    setCompareIds(result.nextIds);
    showToast(
      result.action === 'added'
        ? `Added ${product.name} to comparison (${result.nextIds.length}/${MAX_COMPARE_PRODUCTS})`
        : `Removed ${product.name} from comparison`
    );
  };

  const handleAddCompareById = (productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const result = toggleCompareProductId(compareIds, product.id, MAX_COMPARE_PRODUCTS);
    if (result.action === 'added') {
      setCompareIds(result.nextIds);
    } else if (result.action === 'limit-reached') {
      showToast(`You can compare up to ${MAX_COMPARE_PRODUCTS} products at once`);
    }
  };

  const handleAddToCart = (
    product: Product,
    size?: string,
    color?: string,
    quantity = 1
  ) => {
    const result = addProductToCartWithStockLimit(cart, product, size, color, quantity);
    if (result.unavailableReason) {
      showToast(result.unavailableReason);
      return;
    }
    setCart(result.nextCart);
    setCartOpen(true);
    if (result.capped && result.addedQty > 0) {
      showToast(`Added ${result.addedQty} unit(s) — reached ready-stock limit for ${product.name}`);
    } else {
      showToast(`Added ${product.name} to bag`);
    }
  };

  const handleAddKitToCart = (kitProducts: Product[], promoCode: string) => {
    const added = kitProducts.filter(isProductOrderableForKit);
    if (added.length === 0) {
      showToast('Selected kit items are currently unavailable');
      return;
    }

    let next = [...cart];
    let addedLines = 0;
    for (const product of added) {
      const res = addProductToCartWithStockLimit(next, product, undefined, undefined, 1);
      if (res.addedQty > 0) {
        next = res.nextCart;
        addedLines += 1;
      }
    }

    if (addedLines === 0) {
      showToast('All ready stock for the selected kit is already in your bag');
      return;
    }

    setCart(next);
    if (promoCode) {
      setSuggestedPromoCode(promoCode);
    }
    setCartOpen(true);
    showToast(
      promoCode
        ? `Added ${addedLines}-piece kit to bag · Promo ${promoCode} ready at checkout`
        : `Added ${addedLines}-piece kit to bag`
    );
  };

  const handleUpdateCartQty = (index: number, delta: number) => {
    const res = updateCartItemQuantityWithStockLimit(cart, index, delta, products);
    setCart(res.nextCart);
    if (res.capped && typeof res.maxAllowed === 'number') {
      showToast(`Maximum available quantity (${res.maxAllowed}) reached`);
    }
  };

  const handleRemoveCartItem = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const handleClearCart = () => {
    setCart([]);
    showToast('Cleared shopping bag');
  };

  const handleInspectProductById = (productId: string) => {
    const found = products.find((p) => p.id === productId);
    if (found) {
      setCartOpen(false);
      handleSelectProduct(found);
    }
  };

  const handleReorderOrder = (order: Order) => {
    let next = [...cart];
    let addedCount = 0;
    for (const line of order.items) {
      const live = products.find((p) => p.id === line.productId);
      if (!live) continue;
      const res = addProductToCartWithStockLimit(
        next,
        live,
        line.selectedSize,
        line.selectedColor,
        line.quantity
      );
      if (res.addedQty > 0) {
        next = res.nextCart;
        addedCount += res.addedQty;
      }
    }
    if (addedCount === 0) {
      showToast('Items from this order are currently out of stock');
      return;
    }
    setCart(next);
    setCartOpen(true);
    showToast(`Added ${addedCount} item(s) from ${order.orderNumber} to your bag`);
  };

  const handleTrackCode = (code: string) => {
    setTrackCode(code);
    handleNavigate('track');
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const compareProducts = resolveComparedProducts(products, compareIds);
  const recentlyViewedProducts = resolveRecentlyViewedProducts(
    products,
    recentlyViewedIds,
    RECENTLY_VIEWED_LIMIT
  );

  return (
    <div className="min-h-screen flex flex-col bg-[var(--gp-bg-canvas)] text-[var(--gp-text-primary)] dark:bg-[#0E0E0E] dark:text-[#F5F5F5] transition-colors duration-200">
      <Header
        currentPage={page}
        onNavigate={handleNavigate}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'en' ? 'bn' : 'en'))}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        cartCount={cartCount}
        wishlistCount={wishlistIds.length}
        onOpenCart={() => setCartOpen(true)}
        searchQuery={searchQuery}
        onSearchSubmit={handleSearchSubmit}
        announcementText={lang === 'bn' ? settings.announcementTextBn : settings.announcementText}
        user={user}
        products={products}
        onSelectProduct={handleSelectProduct}
      />

      <main className="flex-1">
        {page === 'home' && (
          <HomePage
            products={products}
            recentlyViewedProducts={recentlyViewedProducts}
            lang={lang}
            wishlistIds={wishlistIds}
            comparedIds={compareIds}
            onToggleWishlist={handleToggleWishlist}
            onToggleCompare={handleToggleCompare}
            onSelectProduct={handleSelectProduct}
            onQuickAdd={(p) => handleAddToCart(p)}
            onAddKitToCart={handleAddKitToCart}
            onOpenGearFinder={() => setGearFinderOpen(true)}
            onClearRecentlyViewed={handleClearRecentlyViewed}
            onNavigate={handleNavigate}
          />
        )}

        {page === 'shop' && (
          <ShopPage
            products={products}
            lang={lang}
            initialCategory={shopCategory}
            initialPreset={shopPreset}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            wishlistIds={wishlistIds}
            comparedIds={compareIds}
            onToggleWishlist={handleToggleWishlist}
            onToggleCompare={handleToggleCompare}
            onOpenCompare={() => setCompareOpen(true)}
            onClearCompare={() => setCompareIds([])}
            onSelectProduct={handleSelectProduct}
            onQuickAdd={(p) => handleAddToCart(p)}
            onOpenGearFinder={() => setGearFinderOpen(true)}
            onNavigate={handleNavigate}
          />
        )}

        {(page === 'preorder' || page === 'b2b') && (
          <PreOrderB2BPage
            mode={page}
            products={products}
            lang={lang}
            wishlistIds={wishlistIds}
            comparedIds={compareIds}
            onToggleWishlist={handleToggleWishlist}
            onToggleCompare={handleToggleCompare}
            onSelectProduct={handleSelectProduct}
            onQuickAdd={(p) => handleAddToCart(p)}
          />
        )}

        {page === 'request' && (
          <ProductRequestPage
            user={user}
            onNavigate={handleNavigate}
            onTrackCreatedRequest={handleTrackCode}
          />
        )}

        {page === 'track' && <TrackingPage initialCode={trackCode} />}

        {page === 'checkout' && (
          <CheckoutPage
            items={cart}
            products={products}
            coupons={coupons}
            settings={settings}
            user={user}
            initialCouponCode={suggestedPromoCode}
            initialLoyaltyPoints={pendingLoyaltyPoints}
            loyaltySummary={userLoyaltySummary}
            onOrderComplete={(_order, updatedLoyalty) => {
              setCart([]);
              setSuggestedPromoCode('');
              setPendingLoyaltyPoints(null);
              if (updatedLoyalty) {
                setUserLoyaltySummary(updatedLoyalty);
              }
              loadCatalog();
            }}
            onOpenCart={() => setCartOpen(true)}
            onNavigate={handleNavigate}
            onTrackOrder={handleTrackCode}
          />
        )}

        {page === 'account' && (
          <AccountPage
            user={user}
            products={products}
            onUserChange={handleUserChange}
            onNavigate={handleNavigate}
            onTrackCode={handleTrackCode}
            onReorderOrder={handleReorderOrder}
            onSelectProductById={handleInspectProductById}
            cartCount={cartCount}
            pendingLoyaltyPoints={pendingLoyaltyPoints}
            onRedeemLoyaltyAtCheckout={handleRedeemLoyaltyAtCheckout}
            onClearLoyaltyRedemption={() => setPendingLoyaltyPoints(null)}
          />
        )}

        {page === 'wishlist' && (
          <WishlistPage
            products={products}
            wishlistIds={wishlistIds}
            comparedIds={compareIds}
            lang={lang}
            onToggleWishlist={handleToggleWishlist}
            onToggleCompare={handleToggleCompare}
            onSelectProduct={handleSelectProduct}
            onQuickAdd={(p) => handleAddToCart(p)}
            onNavigate={handleNavigate}
          />
        )}

        {(page === 'about' || page === 'contact' || page === 'help' || page === 'policies') && (
          <InfoPages page={page} settings={settings} onNavigate={handleNavigate} />
        )}

        {page === 'admin' && (
          <AdminDashboard
            user={user}
            theme={theme}
            onNavigate={handleNavigate}
            onCatalogRefresh={loadCatalog}
          />
        )}
      </main>

      <Footer
        onNavigate={handleNavigate}
        settings={settings}
        newsletterSubscribers={newsletterSubscribers}
        onSubscribeNewsletter={handleSubscribeNewsletter}
        onUnsubscribeNewsletter={handleUnsubscribeNewsletter}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        products={products}
        freeShippingThreshold={settings.freeShippingThreshold}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={handleClearCart}
        onInspectProduct={handleInspectProductById}
        onQuickAddProduct={(p) => handleAddToCart(p)}
        onCheckout={() => {
          setCartOpen(false);
          handleNavigate('checkout');
        }}
      />

      {page !== 'admin' &&
        page !== 'checkout' &&
        (page !== 'shop' || scrolledPastBanner) &&
        !cartOpen &&
        !compareOpen &&
        !gearFinderOpen &&
        !selectedProduct && (
        <CompareBar
          items={compareProducts}
          onOpenCompare={() => setCompareOpen(true)}
          onRemoveItem={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
          onClearAll={() => setCompareIds([])}
        />
      )}

      <CompareModal
        open={compareOpen}
        items={compareProducts}
        allProducts={products}
        reviews={reviews}
        lang={lang}
        onClose={() => setCompareOpen(false)}
        onAddItem={handleAddCompareById}
        onRemoveItem={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
        onClearAll={() => setCompareIds([])}
        onQuickAdd={(p) => handleAddToCart(p)}
        onSelectProduct={handleSelectProduct}
      />

      <GearFinderModal
        open={gearFinderOpen}
        products={products}
        lang={lang}
        onClose={() => setGearFinderOpen(false)}
        onSelectProduct={handleSelectProduct}
        onQuickAdd={(p) => handleAddToCart(p)}
      />

      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          allProducts={products}
          settings={settings}
          lang={lang}
          wishlisted={wishlistIds.includes(selectedProduct.id)}
          reviews={reviews}
          userName={user?.name}
          userEmail={user?.email}
          onClose={handleCloseProductModal}
          onToggleWishlist={handleToggleWishlist}
          onAddToCart={handleAddToCart}
          onSelectProduct={handleSelectProduct}
          onReviewAdded={handleReviewAdded}
          onNotifyToast={showToast}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="app-toast"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-md bg-[#111111] dark:bg-[#1E1E1E] text-white text-xs font-semibold shadow-lg border border-[#292929] dark:border-[#3A3A3A] print:hidden"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
