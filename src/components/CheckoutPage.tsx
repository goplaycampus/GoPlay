import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Award, CheckCircle2, Gift, MapPin, ShieldAlert, Tag, X } from 'lucide-react';
import { BANGLADESH_DIVISIONS } from '../data/bangladesh';
import { api } from '../services/api';
import type {
  CartItem,
  Coupon,
  GiftCard,
  LoyaltySummary,
  Order,
  PaymentMethod,
  Product,
  StoreSettings,
  UserAccount,
} from '../types';
import { calculateCartTotals, formatBDT, validateBangladeshPhone } from '../utils/commerce';
import { summarizeUserLoyalty } from '../utils/loyalty';
import {
  getEligiblePromoSuggestions,
  syncCartWithLiveCatalog,
} from '../utils/storefrontEnhancements';
import type { AppPage } from './Header';

interface CheckoutPageProps {
  items: CartItem[];
  products?: Product[];
  coupons?: Coupon[];
  settings: StoreSettings;
  user: UserAccount | null;
  initialCouponCode?: string;
  initialLoyaltyPoints?: number | null;
  loyaltySummary?: LoyaltySummary | null;
  onOrderComplete: (order: Order, updatedLoyalty?: LoyaltySummary) => void;
  onOpenCart?: () => void;
  onNavigate: (page: AppPage) => void;
  onTrackOrder: (orderNumber: string) => void;
}

export function CheckoutPage({
  items,
  products = [],
  coupons = [],
  settings,
  user,
  initialCouponCode,
  initialLoyaltyPoints,
  loyaltySummary: propLoyaltySummary,
  onOrderComplete,
  onOpenCart,
  onNavigate,
  onTrackOrder,
}: CheckoutPageProps) {
  const defaultAddr = user?.savedAddresses[0];
  const [selectedSavedIdx, setSelectedSavedIdx] = useState<number>(defaultAddr ? 0 : -1);
  const [fullName, setFullName] = useState(defaultAddr?.fullName || user?.name || '');
  const [phone, setPhone] = useState(defaultAddr?.phone || user?.phone || '');
  const [email, setEmail] = useState(defaultAddr?.email || user?.email || '');
  const [division, setDivision] = useState(defaultAddr?.division || 'Dhaka');
  const [district, setDistrict] = useState(defaultAddr?.district || 'Dhaka Metro');
  const [upazila, setUpazila] = useState(defaultAddr?.upazila || 'Dhanmondi');
  const [fullAddress, setFullAddress] = useState(defaultAddr?.fullAddress || '');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const addressEditedRef = useRef(false);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash on Delivery');
  const [paymentReference, setPaymentReference] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);

  const [giftCardInput, setGiftCardInput] = useState('');
  const [appliedGiftCard, setAppliedGiftCard] = useState<GiftCard | null>(null);
  const [giftCardError, setGiftCardError] = useState<string | null>(null);
  const [giftCardLoading, setGiftCardLoading] = useState(false);

  const [fetchedLoyalty, setFetchedLoyalty] = useState<LoyaltySummary | null>(propLoyaltySummary ?? null);
  const [loyaltyInput, setLoyaltyInput] = useState('');
  const [appliedLoyaltyPoints, setAppliedLoyaltyPoints] = useState(0);
  const [loyaltyError, setLoyaltyError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const effectiveLoyalty = propLoyaltySummary ?? fetchedLoyalty;
  const availableLoyaltyPoints = user ? effectiveLoyalty?.availablePoints ?? 0 : 0;

  const applySavedAddress = (addr: UserAccount['savedAddresses'][number], idx: number) => {
    setSelectedSavedIdx(idx);
    setFullName(addr.fullName || user?.name || '');
    setPhone(addr.phone || user?.phone || '');
    setEmail(addr.email || user?.email || '');
    const divObj = BANGLADESH_DIVISIONS.find((d) => d.name === addr.division) || BANGLADESH_DIVISIONS[0];
    const distObj = divObj.districts.find((d) => d.name === addr.district) || divObj.districts[0];
    const validUpazila = distObj.upazilas.includes(addr.upazila)
      ? addr.upazila
      : distObj.upazilas[0] || '';
    setDivision(divObj.name);
    setDistrict(distObj.name);
    setUpazila(validUpazila);
    setFullAddress(addr.fullAddress || '');
  };

  useEffect(() => {
    if (!user) {
      setFetchedLoyalty(null);
      setAppliedLoyaltyPoints(0);
      return;
    }
    if (!addressEditedRef.current) {
      const firstAddr = user.savedAddresses[0];
      if (firstAddr) {
        applySavedAddress(firstAddr, 0);
      } else {
        setFullName((prev) => prev || user.name);
        setPhone((prev) => prev || user.phone);
        setEmail((prev) => prev || user.email);
      }
    }
    let active = true;
    api
      .getMe()
      .then((res) => {
        if (!active) return;
        setFetchedLoyalty(res.loyalty ?? summarizeUserLoyalty(res.orders));
      })
      .catch(() => {
        // Retain prop fallback if request fails
      });
    return () => {
      active = false;
    };
  }, [user]);

  const currentDivisionObj = useMemo(
    () => BANGLADESH_DIVISIONS.find((d) => d.name === division) || BANGLADESH_DIVISIONS[0],
    [division]
  );

  const currentDistrictObj = useMemo(
    () =>
      currentDivisionObj.districts.find((dist) => dist.name === district) ||
      currentDivisionObj.districts[0],
    [currentDivisionObj, district]
  );

  const {
    syncedItems,
    issues: inventoryIssues,
    hasBlockingStockIssue,
  } = useMemo(() => syncCartWithLiveCatalog(items, products), [items, products]);

  const totals = useMemo(
    () =>
      calculateCartTotals(
        syncedItems,
        division,
        district,
        appliedCoupon,
        {
          dhakaMetro: settings.dhakaMetroShipping,
          dhakaSuburb: settings.dhakaSuburbShipping,
          nationwide: settings.nationwideShipping,
          freeThreshold: settings.freeShippingThreshold,
        },
        appliedGiftCard,
        Date.now(),
        user && appliedLoyaltyPoints > 0
          ? { requestedPoints: appliedLoyaltyPoints, availablePoints: availableLoyaltyPoints }
          : null
      ),
    [
      syncedItems,
      division,
      district,
      appliedCoupon,
      appliedGiftCard,
      settings,
      user,
      appliedLoyaltyPoints,
      availableLoyaltyPoints,
    ]
  );

  const promoSuggestions = useMemo(
    () => getEligiblePromoSuggestions(totals.subtotal, coupons),
    [totals.subtotal, coupons]
  );

  const autoAppliedCodeRef = useRef<string | null>(null);
  useEffect(() => {
    const code = initialCouponCode?.trim().toUpperCase();
    if (!code || appliedCoupon || totals.subtotal <= 0 || autoAppliedCodeRef.current === code) {
      return;
    }
    autoAppliedCodeRef.current = code;
    setCouponInput(code);
    api
      .validateCoupon(code, totals.subtotal)
      .then((res) => {
        setAppliedCoupon(res.coupon);
        setCouponMsg(`Applied ${res.coupon.code}: ${res.coupon.description}`);
      })
      .catch(() => {
        // Leave input pre-filled if threshold not yet met
      });
  }, [initialCouponCode, appliedCoupon, totals.subtotal]);

  const autoAppliedLoyaltyRef = useRef<number | null>(null);
  useEffect(() => {
    if (!user || availableLoyaltyPoints <= 0) return;
    if (
      initialLoyaltyPoints &&
      initialLoyaltyPoints > 0 &&
      autoAppliedLoyaltyRef.current !== initialLoyaltyPoints
    ) {
      const clamped = Math.min(initialLoyaltyPoints, availableLoyaltyPoints);
      autoAppliedLoyaltyRef.current = initialLoyaltyPoints;
      setAppliedLoyaltyPoints(clamped);
      setLoyaltyInput(String(clamped));
      setLoyaltyError(null);
    } else if (!loyaltyInput && availableLoyaltyPoints > 0) {
      setLoyaltyInput(String(availableLoyaltyPoints));
    }
  }, [user, availableLoyaltyPoints, initialLoyaltyPoints, loyaltyInput]);

  const handleDivisionChange = (newDiv: string) => {
    setDivision(newDiv);
    const divObj = BANGLADESH_DIVISIONS.find((d) => d.name === newDiv);
    if (divObj) {
      const firstDist = divObj.districts[0];
      setDistrict(firstDist.name);
      setUpazila(firstDist.upazilas[0] || '');
    }
  };

  const handleDistrictChange = (newDist: string) => {
    setDistrict(newDist);
    const distObj = currentDivisionObj.districts.find((d) => d.name === newDist);
    if (distObj) {
      setUpazila(distObj.upazilas[0] || '');
    }
  };

  const handleApplyCoupon = async (overrideCode?: string) => {
    setCouponMsg(null);
    const codeToTry = (overrideCode ?? couponInput).trim().toUpperCase();
    if (!codeToTry) return;
    if (overrideCode) {
      setCouponInput(codeToTry);
    }
    try {
      const res = await api.validateCoupon(codeToTry, totals.subtotal);
      setAppliedCoupon(res.coupon);
      setCouponMsg(`Applied ${res.coupon.code}: ${res.coupon.description}`);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponMsg(err instanceof Error ? err.message : 'Invalid coupon');
    }
  };

  const handleRedeemGiftCard = async () => {
    setGiftCardError(null);
    const trimmed = giftCardInput.trim();
    if (!trimmed) {
      setGiftCardError('Enter a gift card code to redeem.');
      return;
    }
    setGiftCardLoading(true);
    try {
      const res = await api.validateGiftCard(trimmed);
      setAppliedGiftCard(res.giftCard);
      setGiftCardInput('');
    } catch (err) {
      setAppliedGiftCard(null);
      setGiftCardError(err instanceof Error ? err.message : 'Invalid or inactive gift card code.');
    } finally {
      setGiftCardLoading(false);
    }
  };

  const handleRemoveGiftCard = () => {
    setAppliedGiftCard(null);
    setGiftCardError(null);
  };

  const handleApplyLoyaltyPoints = () => {
    setLoyaltyError(null);
    if (!user) {
      setLoyaltyError('Sign in to redeem your loyalty points.');
      return;
    }
    if (availableLoyaltyPoints <= 0) {
      setLoyaltyError('No loyalty points available yet.');
      return;
    }
    const parsed = Math.floor(Number(loyaltyInput));
    if (!Number.isFinite(parsed) || parsed < 1) {
      setLoyaltyError('Enter at least 1 point to apply.');
      return;
    }
    if (parsed > availableLoyaltyPoints) {
      setLoyaltyError(`You have ${availableLoyaltyPoints} loyalty points available.`);
      return;
    }
    setAppliedLoyaltyPoints(parsed);
  };

  const handleRemoveLoyaltyPoints = () => {
    setAppliedLoyaltyPoints(0);
    setLoyaltyError(null);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (hasBlockingStockIssue) {
      setError('Some items in your bag are out of stock or exceed available ready stock. Adjust your bag before confirming.');
      return;
    }
    if (!validateBangladeshPhone(phone)) {
      setError('Enter a valid 11-digit Bangladesh mobile number (e.g. 01711223344).');
      return;
    }
    if (paymentMethod === 'Manual Payment Verification' && !paymentReference.trim()) {
      setError('Enter your transaction reference ID for manual payment verification.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createOrder({
        shippingAddress: {
          fullName,
          phone,
          email,
          division,
          district,
          upazila,
          fullAddress,
          deliveryInstructions,
        },
        items: syncedItems.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          selectedSize: i.selectedSize,
          selectedColor: i.selectedColor,
        })),
        paymentMethod,
        paymentReference: paymentMethod === 'Manual Payment Verification' ? paymentReference : undefined,
        couponCode: appliedCoupon?.code,
        giftCardCode: appliedGiftCard?.code,
        loyaltyPointsToRedeem: totals.loyaltyPointsRedeemed > 0 ? totals.loyaltyPointsRedeemed : undefined,
      });
      setConfirmedOrder(res.order);
      onOrderComplete(res.order, res.loyalty);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-14">
        <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-8 bg-white dark:bg-[#151515] space-y-5">
          <div className="w-12 h-12 rounded-full bg-[#B7F500] flex items-center justify-center text-[#111111]">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#111111] dark:text-[#F5F5F5]">
            Order #{confirmedOrder.orderNumber} Confirmed
          </h1>
          <p className="text-sm text-[#525252] dark:text-[#A3A3A3]">
            {confirmedOrder.orderType === 'Ready Stock'
              ? 'Preparing shipment for courier handover.'
              : 'Logged in our order-wise ledger for supplier confirmation & verification.'}
          </p>

          <div className="p-4 rounded-lg bg-[#F4F4F4] dark:bg-[#1B1B1B] border border-[#E5E5E5] dark:border-[#2A2A2A] space-y-2 text-sm text-[#111111] dark:text-[#F5F5F5]">
            <div className="flex justify-between">
              <span className="text-[#525252] dark:text-[#A3A3A3]">Order ID</span>
              <span className="font-mono-num font-bold">{confirmedOrder.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#525252] dark:text-[#A3A3A3]">Order Type</span>
              <span className="font-semibold">{confirmedOrder.orderType}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#525252] dark:text-[#A3A3A3]">Payment Method</span>
              <span className="font-semibold">
                {confirmedOrder.paymentMethod} ({confirmedOrder.paymentStatus})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#525252] dark:text-[#A3A3A3]">Estimated Delivery</span>
              <span>{confirmedOrder.estimatedDeliveryPeriod}</span>
            </div>
            {confirmedOrder.loyaltyDiscountAmount && confirmedOrder.loyaltyDiscountAmount > 0 && (
              <div className="flex justify-between text-[#166534] dark:text-[#4ADE80]">
                <span>Loyalty Points ({confirmedOrder.loyaltyPointsRedeemed} pts)</span>
                <span className="font-mono-num">−{formatBDT(confirmedOrder.loyaltyDiscountAmount)}</span>
              </div>
            )}
            {confirmedOrder.giftCardDiscountAmount && confirmedOrder.giftCardDiscountAmount > 0 && (
              <div className="flex justify-between text-[#166534] dark:text-[#4ADE80]">
                <span>Gift Card ({confirmedOrder.giftCardCode})</span>
                <span className="font-mono-num">−{formatBDT(confirmedOrder.giftCardDiscountAmount)}</span>
              </div>
            )}
            {typeof confirmedOrder.loyaltyPointsEarned === 'number' && (
              <div className="flex justify-between text-[#166534] dark:text-[#4ADE80]">
                <span>Loyalty Points Earned</span>
                <span className="font-mono-num font-semibold">+{confirmedOrder.loyaltyPointsEarned} pts</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-[#D4D4D4] dark:border-[#3A3A3A] font-bold">
              <span>Total Payable / Recorded</span>
              <span className="font-mono-num">{formatBDT(confirmedOrder.totalAmount)}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onTrackOrder(confirmedOrder.orderNumber)}
              className="px-5 py-2.5 rounded-md bg-[#B7F500] text-[#111111] font-bold text-sm hover:bg-[#a6df00]"
            >
              Track Order Status
            </button>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="px-5 py-2.5 rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] text-sm font-semibold text-[#111111] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#222222]"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#111111] dark:text-[#F5F5F5]">
          Your Bag Is Empty
        </h1>
        <p className="text-sm text-[#525252] dark:text-[#A3A3A3]">
          Add equipment from the GoPlay catalogue before checking out.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('shop')}
          className="px-6 py-3 rounded-md bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] text-sm font-semibold"
        >
          Browse Equipment
        </button>
      </div>
    );
  }

  const inputClass =
    'w-full border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md px-3.5 py-2.5 text-sm bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] placeholder:text-[#737373] dark:placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#111111] dark:focus:border-[#B7F500]';

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-10">
      <h1 className="font-display text-3xl font-extrabold text-[#111111] dark:text-[#F5F5F5] mb-8">
        Bangladesh Checkout
      </h1>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Delivery & Payment */}
        <div className="lg:col-span-7 space-y-6">
          {error && (
            <div
              role="alert"
              className="p-4 rounded-md bg-[#FEF2F2] dark:bg-[#281010] border border-[#FECACA] dark:border-[#7F1D1D] text-sm text-[#991B1B] dark:text-[#FCA5A5]"
            >
              {error}
            </div>
          )}

          <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-6 bg-white dark:bg-[#151515] space-y-4">
            <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5]">
              1. Delivery Details (Bangladesh)
            </h2>
            {user && user.savedAddresses.length > 0 && (
              <div className="space-y-2 pb-2" data-testid="checkout-saved-addresses">
                <p className="text-xs font-semibold text-[#525252] dark:text-[#A3A3A3] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 dark:text-[#B7F500]" aria-hidden="true" />
                  <span>Quick-fill from saved addresses</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {user.savedAddresses.map((addr, idx) => {
                    const active = selectedSavedIdx === idx;
                    return (
                      <button
                        key={`${addr.fullAddress}-${idx}`}
                        type="button"
                        onClick={() => {
                          addressEditedRef.current = true;
                          applySavedAddress(addr, idx);
                        }}
                        className={`text-left p-2.5 rounded-md border text-xs transition-colors ${
                          active
                            ? 'border-[#111111] dark:border-[#B7F500] bg-[#FAFAFA] dark:bg-[#1C1C1C]'
                            : 'border-[#E5E5E5] dark:border-[#2E2E2E] hover:border-[#111111] dark:hover:border-[#B7F500]'
                        }`}
                      >
                        <p className="font-bold text-[#111111] dark:text-[#F5F5F5] truncate">{addr.fullName}</p>
                        <p className="text-[#525252] dark:text-[#A3A3A3] truncate">{addr.fullAddress}</p>
                        <p className="text-[11px] font-mono-num text-[#525252] dark:text-[#A3A3A3]">
                          {addr.upazila}, {addr.district}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="chk-name" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1.5">
                  Full Name *
                </label>
                <input
                  id="chk-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => {
                    addressEditedRef.current = true;
                    setSelectedSavedIdx(-1);
                    setFullName(e.target.value);
                  }}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="chk-phone" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1.5">
                  Bangladesh Mobile Number *
                </label>
                <input
                  id="chk-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className={`${inputClass} font-mono-num`}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="chk-email" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1.5">
                  Email (Optional, for order tracking receipts)
                </label>
                <input
                  id="chk-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="chk-division" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1.5">
                  Division *
                </label>
                <select
                  id="chk-division"
                  value={division}
                  onChange={(e) => handleDivisionChange(e.target.value)}
                  className={inputClass}
                >
                  {BANGLADESH_DIVISIONS.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="chk-district" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1.5">
                  District *
                </label>
                <select
                  id="chk-district"
                  value={district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className={inputClass}
                >
                  {currentDivisionObj.districts.map((dist) => (
                    <option key={dist.name} value={dist.name}>
                      {dist.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="chk-upazila" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1.5">
                  Upazila / Thana *
                </label>
                <select
                  id="chk-upazila"
                  value={upazila}
                  onChange={(e) => setUpazila(e.target.value)}
                  className={inputClass}
                >
                  {currentDistrictObj.upazilas.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="chk-instructions" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1.5">
                  Delivery Instructions
                </label>
                <input
                  id="chk-instructions"
                  type="text"
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="Preferred call time, gate info"
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="chk-address" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1.5">
                  Full Street Address *
                </label>
                <textarea
                  id="chk-address"
                  rows={2}
                  required
                  value={fullAddress}
                  onChange={(e) => setFullAddress(e.target.value)}
                  placeholder="House, Road, Block/Sector, Landmark"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-6 bg-white dark:bg-[#151515] space-y-4">
            <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5]">
              2. Payment Verification Mode
            </h2>
            <div className="p-3.5 rounded-md bg-[#F4F4F4] dark:bg-[#1B1B1B] border border-[#E5E5E5] dark:border-[#2A2A2A] text-xs text-[#292929] dark:text-[#D4D4D4] flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#111111] dark:text-[#B7F500] shrink-0 mt-0.5" />
              <span>{settings.manualPaymentInstructions}</span>
            </div>

            <div className="space-y-3">
              <label className="flex items-start gap-3 p-4 rounded-lg border border-[#D4D4D4] dark:border-[#3A3A3A] cursor-pointer hover:border-[#111111] dark:hover:border-[#B7F500]">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'Cash on Delivery'}
                  onChange={() => setPaymentMethod('Cash on Delivery')}
                  className="mt-1 accent-[#111111] dark:accent-[#B7F500]"
                />
                <div>
                  <span className="block text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">
                    Cash on Delivery (COD)
                  </span>
                  <span className="block text-xs text-[#525252] dark:text-[#A3A3A3] mt-0.5">
                    Pay cash to the courier upon physical parcel delivery across Bangladesh.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 p-4 rounded-lg border border-[#D4D4D4] dark:border-[#3A3A3A] cursor-pointer hover:border-[#111111] dark:hover:border-[#B7F500]">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'Manual Payment Verification'}
                  onChange={() => setPaymentMethod('Manual Payment Verification')}
                  className="mt-1 accent-[#111111] dark:accent-[#B7F500]"
                />
                <div className="flex-1">
                  <span className="block text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">
                    Manual Payment Verification (Test / Merchant Pending)
                  </span>
                  <span className="block text-xs text-[#525252] dark:text-[#A3A3A3] mt-0.5">
                    Submit a manual transfer or test verification reference for admin confirmation. Automated bKash / Nagad / SSLCommerz gateway checkout is architected for Phase 4 merchant activation.
                  </span>
                </div>
              </label>

              {paymentMethod === 'Manual Payment Verification' && (
                <div>
                  <label htmlFor="chk-payref" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1.5">
                    Transaction Reference / Test Note *
                  </label>
                  <input
                    id="chk-payref"
                    type="text"
                    required
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="e.g. Manual-Ref-12345"
                    className={`${inputClass} font-mono-num`}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-6 bg-[#FAFAFA] dark:bg-[#151515] space-y-5 sticky top-24">
          <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5]">
            Order Summary ({totals.orderType})
          </h2>

          {inventoryIssues.length > 0 && (
            <div
              role="alert"
              data-testid="checkout-inventory-issues"
              className="p-3 rounded-md bg-[#FEF2F2] dark:bg-[#281010] border border-[#FECACA] dark:border-[#7F1D1D] text-xs text-[#991B1B] dark:text-[#FCA5A5] space-y-1.5"
            >
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Live Stock Check</span>
              </div>
              {inventoryIssues.map((issue) => (
                <p key={`${issue.kind}-${issue.productId}`}>{issue.message}</p>
              ))}
              {hasBlockingStockIssue && onOpenCart && (
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="font-semibold underline underline-offset-4"
                >
                  Open Bag to Adjust Quantities
                </button>
              )}
            </div>
          )}

          <div className="divide-y divide-[#E5E5E5] dark:divide-[#2A2A2A]">
            {syncedItems.map((item) => (
              <div key={`${item.productId}-${item.selectedSize}-${item.selectedColor}`} className="py-3 flex justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-[#111111] dark:text-[#F5F5F5]">{item.name}</p>
                  <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                    {item.selectedSize} · {item.selectedColor} · Qty {item.quantity} · {item.availabilityStatus}
                  </p>
                </div>
                <span className="font-mono-num font-semibold text-[#111111] dark:text-[#F5F5F5]">
                  {formatBDT(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Coupon & Gift Card */}
          <div className="pt-3 border-t border-[#E5E5E5] dark:border-[#2A2A2A] space-y-4">
            <div>
              <label htmlFor="chk-coupon" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1.5">
                Promo Coupon
              </label>
              <div className="flex gap-2">
                <input
                  id="chk-coupon"
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleApplyCoupon();
                    }
                  }}
                  placeholder="Promo code (e.g. GOPLAY100)"
                  aria-label="Coupon code"
                  className="flex-1 min-w-0 bg-white dark:bg-[#1C1C1C] border border-[#D4D4D4] dark:border-[#3A3A3A] text-[#111111] dark:text-[#F5F5F5] placeholder:text-[#737373] dark:placeholder:text-[#8A8A8A] rounded-md px-3 py-2 text-xs uppercase"
                />
                <button
                  type="button"
                  onClick={() => handleApplyCoupon()}
                  className="px-4 py-2 rounded-md bg-[#111111] dark:bg-[#2A2A2A] text-white text-xs font-semibold hover:bg-[#292929] dark:hover:bg-[#383838] whitespace-nowrap shrink-0"
                >
                  Apply
                </button>
              </div>
              {promoSuggestions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5" data-testid="checkout-promo-suggestions">
                  {promoSuggestions.map(({ coupon, eligible, savingsBdt, amountToUnlock }) => {
                    const isApplied = appliedCoupon?.code === coupon.code;
                    return (
                      <button
                        key={coupon.id}
                        type="button"
                        disabled={!eligible}
                        onClick={() => handleApplyCoupon(coupon.code)}
                        data-testid={`promo-chip-${coupon.code}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-mono-num transition-colors ${
                          isApplied
                            ? 'bg-[#B7F500] text-[#111111] border-[#111111] font-bold'
                            : eligible
                            ? 'bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] border-[#D4D4D4] dark:border-[#3A3A3A] hover:border-[#111111] dark:hover:border-[#B7F500]'
                            : 'bg-[#F4F4F4] dark:bg-[#181818] text-[#737373] dark:text-[#8A8A8A] border-[#E5E5E5] dark:border-[#2A2A2A] cursor-not-allowed'
                        }`}
                      >
                        <Tag className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{coupon.code}</span>
                        <span>
                          {eligible
                            ? `(−${formatBDT(savingsBdt)})`
                            : `(+${formatBDT(amountToUnlock)})`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {couponMsg && <p className="text-xs text-[#292929] dark:text-[#D4D4D4] mt-1.5">{couponMsg}</p>}
            </div>

            <div>
              <label
                htmlFor="chk-gift-card"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1.5"
              >
                <Gift className="w-3.5 h-3.5 text-[#111111] dark:text-[#B7F500]" aria-hidden="true" />
                <span>Gift Card</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="chk-gift-card"
                  data-testid="gift-card-input"
                  type="text"
                  value={giftCardInput}
                  onChange={(e) => {
                    setGiftCardInput(e.target.value);
                    if (giftCardError) setGiftCardError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleRedeemGiftCard();
                    }
                  }}
                  placeholder="Enter code (e.g. GIFT500)"
                  aria-invalid={giftCardError ? 'true' : 'false'}
                  aria-describedby={giftCardError ? 'chk-gift-card-error' : undefined}
                  className="flex-1 min-w-0 bg-white dark:bg-[#1C1C1C] border border-[#D4D4D4] dark:border-[#3A3A3A] text-[#111111] dark:text-[#F5F5F5] placeholder:normal-case placeholder:font-sans placeholder:text-[#737373] dark:placeholder:text-[#8A8A8A] rounded-md px-3 py-2 text-xs uppercase font-mono-num"
                />
                <button
                  type="button"
                  data-testid="gift-card-apply-btn"
                  disabled={giftCardLoading}
                  onClick={handleRedeemGiftCard}
                  className="px-4 py-2 rounded-md bg-[#111111] dark:bg-[#2A2A2A] text-white text-xs font-semibold hover:bg-[#292929] dark:hover:bg-[#383838] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {giftCardLoading ? 'Checking...' : 'Redeem'}
                </button>
              </div>
              {giftCardError && (
                <p
                  id="chk-gift-card-error"
                  role="alert"
                  data-testid="gift-card-error"
                  className="text-xs text-[#B91C1C] dark:text-[#FCA5A5] mt-1.5"
                >
                  {giftCardError}
                </p>
              )}
              {appliedGiftCard && (
                <div
                  data-testid="gift-card-feedback"
                  className="mt-2 p-2.5 rounded-md bg-white dark:bg-[#1C1C1C] border border-[#166534]/35 dark:border-[#B7F500]/40 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#166534] dark:text-[#B7F500]">
                      Redeemed {appliedGiftCard.code} (−{formatBDT(totals.giftCardDiscountAmount)})
                    </p>
                    <p className="text-[11px] text-[#525252] dark:text-[#A3A3A3] font-mono-num">
                      Card balance: {formatBDT(appliedGiftCard.remainingBalance)} · Remaining after order:{' '}
                      {formatBDT(totals.giftCardRemainingAfterOrder)}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="gift-card-remove-btn"
                    onClick={handleRemoveGiftCard}
                    aria-label={`Remove gift card ${appliedGiftCard.code}`}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3] hover:text-[#111111] dark:hover:text-white shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              )}
            </div>
            {/* Loyalty Points Redemption */}
            <div data-testid="checkout-loyalty-section" className="pt-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="chk-loyalty-points"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-[#F5F5F5]"
                >
                  <Award className="w-3.5 h-3.5 text-[#111111] dark:text-[#B7F500]" aria-hidden="true" />
                  <span>Loyalty Points</span>
                </label>
                {user && (
                  <span className="font-mono-num text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                    {availableLoyaltyPoints} pts available ({formatBDT(availableLoyaltyPoints)} value)
                  </span>
                )}
              </div>

              {!user ? (
                <div className="p-2.5 rounded-md bg-white dark:bg-[#1C1C1C] border border-[#E5E5E5] dark:border-[#2A2A2A] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#525252] dark:text-[#A3A3A3]">
                    Sign in to redeem points &amp; earn rewards on this order.
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('account')}
                    className="font-semibold underline text-[#111111] dark:text-[#B7F500] shrink-0"
                  >
                    Sign In
                  </button>
                </div>
              ) : availableLoyaltyPoints === 0 ? (
                <p className="text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                  You&apos;ll earn <span className="font-mono-num font-semibold">+{totals.loyaltyPointsToEarn} pts</span>{' '}
                  when you complete this order.
                </p>
              ) : (
                <>
                  <div className="flex gap-2">
                    <input
                      id="chk-loyalty-points"
                      data-testid="checkout-loyalty-input"
                      type="number"
                      min={1}
                      max={availableLoyaltyPoints}
                      step={1}
                      value={loyaltyInput}
                      onChange={(e) => {
                        setLoyaltyInput(e.target.value);
                        if (loyaltyError) setLoyaltyError(null);
                      }}
                      placeholder={`Up to ${availableLoyaltyPoints} pts`}
                      className="flex-1 min-w-0 bg-white dark:bg-[#1C1C1C] border border-[#D4D4D4] dark:border-[#3A3A3A] text-[#111111] dark:text-[#F5F5F5] rounded-md px-3 py-2 text-xs font-mono-num"
                    />
                    <button
                      type="button"
                      data-testid="checkout-loyalty-apply-btn"
                      onClick={handleApplyLoyaltyPoints}
                      className="px-4 py-2 rounded-md bg-[#111111] dark:bg-[#2A2A2A] text-white text-xs font-semibold hover:bg-[#292929] dark:hover:bg-[#383838] whitespace-nowrap shrink-0"
                    >
                      Apply Points
                    </button>
                  </div>

                  {loyaltyError && (
                    <p role="alert" className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
                      {loyaltyError}
                    </p>
                  )}

                  {totals.loyaltyApplied && (
                    <div
                      data-testid="checkout-loyalty-feedback"
                      className="p-2.5 rounded-md bg-white dark:bg-[#1C1C1C] border border-[#166534]/35 dark:border-[#B7F500]/40 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#166534] dark:text-[#B7F500]">
                          Applied {totals.loyaltyPointsRedeemed} pts (−{formatBDT(totals.loyaltyDiscountAmount)})
                        </p>
                        <p className="text-[11px] text-[#525252] dark:text-[#A3A3A3] font-mono-num">
                          Remaining balance after order: {totals.loyaltyPointsRemainingAfterOrder} pts
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="checkout-loyalty-remove-btn"
                        onClick={handleRemoveLoyaltyPoints}
                        aria-label="Remove loyalty points discount"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3] hover:text-[#111111] dark:hover:text-white shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5E5E5] dark:border-[#2A2A2A] space-y-2 text-sm text-[#111111] dark:text-[#F5F5F5]">
            <div className="flex justify-between">
              <span className="text-[#525252] dark:text-[#A3A3A3]">Subtotal</span>
              <span className="font-mono-num">{formatBDT(totals.subtotal)}</span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-[#166534] dark:text-[#4ADE80]">
                <span>Coupon Discount</span>
                <span className="font-mono-num">−{formatBDT(totals.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#525252] dark:text-[#A3A3A3]">
                Delivery ({district === 'Dhaka Metro' ? 'Dhaka Metro' : division})
              </span>
              <span className="font-mono-num">
                {totals.deliveryCharge === 0 ? 'Free' : formatBDT(totals.deliveryCharge)}
              </span>
            </div>
            {totals.loyaltyDiscountAmount > 0 && (
              <div
                data-testid="summary-loyalty-discount"
                className="flex justify-between text-[#166534] dark:text-[#4ADE80]"
              >
                <span>Loyalty Points ({totals.loyaltyPointsRedeemed} pts)</span>
                <span className="font-mono-num">−{formatBDT(totals.loyaltyDiscountAmount)}</span>
              </div>
            )}
            {totals.giftCardDiscountAmount > 0 && appliedGiftCard && (
              <div
                data-testid="summary-gift-card-discount"
                className="flex justify-between text-[#166534] dark:text-[#4ADE80]"
              >
                <span>Gift Card ({appliedGiftCard.code})</span>
                <span className="font-mono-num">−{formatBDT(totals.giftCardDiscountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between pt-3 border-t border-[#D4D4D4] dark:border-[#3A3A3A] text-base font-bold text-[#111111] dark:text-[#F5F5F5]">
              <span>Total</span>
              <span data-testid="summary-total" className="font-mono-num">
                {formatBDT(totals.totalAmount)}
              </span>
            </div>
            {totals.loyaltyPointsToEarn > 0 && (
              <div className="flex justify-between text-xs text-[#525252] dark:text-[#A3A3A3]">
                <span>Loyalty points earned with this order</span>
                <span data-testid="summary-loyalty-earn" className="font-mono-num font-semibold text-[#166534] dark:text-[#4ADE80]">
                  +{totals.loyaltyPointsToEarn} pts
                </span>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || hasBlockingStockIssue}
            className="w-full py-3.5 rounded-md bg-[#B7F500] text-[#111111] font-display font-bold text-sm hover:bg-[#a6df00] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {hasBlockingStockIssue
              ? 'Resolve Inventory Issue Above'
              : submitting
              ? 'Confirming Order...'
              : `Confirm Order · ${formatBDT(totals.totalAmount)}`}
          </button>
        </div>
      </form>
    </div>
  );
}
