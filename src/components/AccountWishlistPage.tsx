import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, ChevronDown, ChevronUp, LogOut, MapPin, Package, RefreshCw, RotateCcw, Shield, Trash2, UserCheck } from 'lucide-react';
import { BANGLADESH_DIVISIONS } from '../data/bangladesh';
import { api, getAuthToken, setAuthToken } from '../services/api';
import type {
  Language,
  Order,
  PriceAlertDispatch,
  PriceAlertSubscription,
  Product,
  ProductRequest,
  UserAccount,
} from '../types';
import { formatBDT } from '../utils/commerce';
import { calculateOrderLoyaltyPointsEarned, summarizeUserLoyalty } from '../utils/loyalty';
import {
  buildOrderStreamUrl,
  detectOrderStatusChanges,
  hasActiveOrdersToTrack,
  mergeSyncedOrders,
} from '../utils/orderRealtime';
import type { AppPage } from './Header';
import { LoyaltyPointsCard } from './LoyaltyPointsCard';
import { OrderProgressBar } from './OrderProgressBar';
import { ProductCard } from './ProductCard';

interface AccountPageProps {
  user: UserAccount | null;
  products?: Product[];
  onUserChange: (u: UserAccount | null) => void;
  onNavigate: (page: AppPage) => void;
  onTrackCode: (code: string) => void;
  onReorderOrder?: (order: Order) => void;
  onSelectProductById?: (productId: string) => void;
  cartCount?: number;
  pendingLoyaltyPoints?: number | null;
  onRedeemLoyaltyAtCheckout?: (points: number) => void;
  onClearLoyaltyRedemption?: () => void;
}

export function AccountPage({
  user,
  products = [],
  onUserChange,
  onNavigate,
  onTrackCode,
  onReorderOrder,
  onSelectProductById,
  cartCount = 0,
  pendingLoyaltyPoints = null,
  onRedeemLoyaltyAtCheckout,
  onClearLoyaltyRedemption,
}: AccountPageProps) {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [myRequests, setMyRequests] = useState<ProductRequest[]>([]);
  const [myPriceAlerts, setMyPriceAlerts] = useState<PriceAlertSubscription[]>([]);
  const [myPriceDispatches, setMyPriceDispatches] = useState<PriceAlertDispatch[]>([]);
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});
  const [removingAlertId, setRemovingAlertId] = useState<string | null>(null);
  const [syncingOrders, setSyncingOrders] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [recentlyUpdatedIds, setRecentlyUpdatedIds] = useState<Record<string, boolean>>({});
  const ordersRef = useRef<Order[]>([]);
  const highlightTimersRef = useRef<Record<string, number>>({});
  const [newAddrStreet, setNewAddrStreet] = useState('');
  const [newAddrDiv, setNewAddrDiv] = useState('Dhaka');
  const [newAddrDist, setNewAddrDist] = useState('Dhaka Metro');
  const [newAddrUpazila, setNewAddrUpazila] = useState('Dhanmondi');

  const addrDivObj = useMemo(
    () => BANGLADESH_DIVISIONS.find((d) => d.name === newAddrDiv) || BANGLADESH_DIVISIONS[0],
    [newAddrDiv]
  );
  const addrDistObj = useMemo(
    () => addrDivObj.districts.find((d) => d.name === newAddrDist) || addrDivObj.districts[0],
    [addrDivObj, newAddrDist]
  );
  const productById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const loyaltySummary = useMemo(() => summarizeUserLoyalty(myOrders), [myOrders]);

  const applyIncomingOrders = useCallback((incoming: Order[], syncedAt?: string) => {
    const merged = mergeSyncedOrders(ordersRef.current, incoming);
    const changes = detectOrderStatusChanges(ordersRef.current, merged);
    ordersRef.current = merged;
    setMyOrders(merged);
    setLastSyncedAt(syncedAt || new Date().toISOString());

    const changedIds = Object.keys(changes);
    if (changedIds.length > 0) {
      setRecentlyUpdatedIds((prev) => {
        const next = { ...prev };
        for (const id of changedIds) next[id] = true;
        return next;
      });
      for (const id of changedIds) {
        if (highlightTimersRef.current[id]) {
          window.clearTimeout(highlightTimersRef.current[id]);
        }
        highlightTimersRef.current[id] = window.setTimeout(() => {
          setRecentlyUpdatedIds((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
          });
          delete highlightTimersRef.current[id];
        }, 6000);
      }
    }
  }, []);

  const refreshAccountData = useCallback(async () => {
    if (!user) return;
    setSyncingOrders(true);
    try {
      const res = await api.getMe();
      applyIncomingOrders(res.orders);
      setMyRequests(res.requests);
      setMyPriceAlerts(res.priceAlerts ?? []);
      setMyPriceDispatches(res.priceAlertDispatches ?? []);
    } catch {
      // Ignore transient refresh failures
    } finally {
      setSyncingOrders(false);
    }
  }, [user, applyIncomingOrders]);

  useEffect(() => {
    if (!user) {
      ordersRef.current = [];
      setMyOrders([]);
      setMyRequests([]);
      setMyPriceAlerts([]);
      setMyPriceDispatches([]);
      setLastSyncedAt(null);
      return;
    }

    refreshAccountData();

    const token = getAuthToken();
    let eventSource: EventSource | null = null;
    if (token && typeof EventSource !== 'undefined') {
      eventSource = new EventSource(buildOrderStreamUrl(token));
      eventSource.addEventListener('orders', (evt) => {
        try {
          const payload = JSON.parse((evt as MessageEvent).data) as {
            orders?: Order[];
            syncedAt?: string;
          };
          if (Array.isArray(payload.orders)) {
            applyIncomingOrders(payload.orders, payload.syncedAt);
          }
        } catch {
          // Ignore malformed SSE payload
        }
      });
    }

    // Fallback polling when active shipments exist
    const pollTimer = window.setInterval(() => {
      if (hasActiveOrdersToTrack(ordersRef.current)) {
        refreshAccountData();
      }
    }, 15_000);

    return () => {
      eventSource?.close();
      window.clearInterval(pollTimer);
      for (const timerId of Object.values(highlightTimersRef.current)) {
        window.clearTimeout(timerId);
      }
      highlightTimersRef.current = {};
    };
  }, [user, refreshAccountData, applyIncomingOrders]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.login(email, password);
      setAuthToken(res.token);
      onUserChange(res.user);
      if (res.user.role === 'admin') {
        onNavigate('admin');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.register({ name, email, phone, password });
      setAuthToken(res.token);
      onUserChange(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoFill = async (type: 'customer' | 'admin') => {
    setError(null);
    setBusy(true);
    try {
      const creds =
        type === 'admin'
          ? { email: 'admin@goplay.com.bd', password: 'GoPlayAdmin2026!' }
          : { email: 'demo.athlete@example.com', password: 'GoPlayUser2026!' };
      const res = await api.login(creds.email, creds.password);
      setAuthToken(res.token);
      onUserChange(res.user);
      if (res.user.role === 'admin') {
        onNavigate('admin');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!user || !newAddrStreet.trim()) return;
    try {
      const res = await api.addAddress({
        fullName: user.name,
        phone: user.phone,
        email: user.email,
        division: newAddrDiv,
        district: newAddrDist,
        upazila: newAddrUpazila || addrDistObj.upazilas[0] || 'City Area',
        fullAddress: newAddrStreet.trim(),
      });
      onUserChange(res.user);
      setNewAddrStreet('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save address');
    }
  };

  const handleRemovePriceAlert = async (alert: PriceAlertSubscription) => {
    setRemovingAlertId(alert.id);
    try {
      await api.cancelPriceAlert(alert.productId, {
        subscriptionId: alert.id,
        email: alert.email,
      });
      setMyPriceAlerts((prev) => prev.filter((item) => item.id !== alert.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel price alert.');
    } finally {
      setRemovingAlertId(null);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    onUserChange(null);
    setMyOrders([]);
    setMyRequests([]);
    setMyPriceAlerts([]);
    setMyPriceDispatches([]);
  };

  const inputClass =
    'w-full border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md px-3.5 py-2.5 text-sm bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] placeholder:text-[#737373] dark:placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#111111] dark:focus:border-[#B7F500]';

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-6 sm:p-8 bg-white dark:bg-[#151515] space-y-6">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-2xl font-extrabold text-[#111111] dark:text-[#F5F5F5]">
              {authTab === 'login' ? 'Sign In to GoPlay' : 'Create Customer Account'}
            </h1>
            <div className="flex gap-1 p-1 bg-[#F4F4F4] dark:bg-[#1E1E1E] rounded-md shrink-0">
              <button
                type="button"
                onClick={() => setAuthTab('login')}
                className={`px-3 py-1.5 text-xs font-semibold rounded ${
                  authTab === 'login'
                    ? 'bg-[#111111] text-white dark:bg-[#B7F500] dark:text-[#111111]'
                    : 'text-[#525252] dark:text-[#A3A3A3]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('register')}
                className={`px-3 py-1.5 text-xs font-semibold rounded ${
                  authTab === 'register'
                    ? 'bg-[#111111] text-white dark:bg-[#B7F500] dark:text-[#111111]'
                    : 'text-[#525252] dark:text-[#A3A3A3]'
                }`}
              >
                Register
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-md bg-[#FEF2F2] dark:bg-[#281010] border border-[#FECACA] dark:border-[#7F1D1D] text-xs text-[#991B1B] dark:text-[#FCA5A5]"
            >
              {error}
            </div>
          )}

          {authTab === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="auth-pass" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1">
                  Password
                </label>
                <input
                  id="auth-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-md bg-[#B7F500] text-[#111111] font-display font-bold text-sm hover:bg-[#a6df00]"
              >
                {busy ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="reg-phone" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1">
                  Bangladesh Phone
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className={`${inputClass} font-mono-num`}
                />
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1">
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="reg-pass" className="block text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] mb-1">
                  Password (6+ characters)
                </label>
                <input
                  id="reg-pass"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-md bg-[#B7F500] text-[#111111] font-display font-bold text-sm hover:bg-[#a6df00]"
              >
                {busy ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-[#E5E5E5] dark:border-[#2A2A2A] space-y-2.5">
            <p className="text-xs font-semibold text-[#525252] dark:text-[#A3A3A3]">
              Development Demo Access (Phase 1–3 Preview):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleDemoFill('customer')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#222222]"
              >
                <UserCheck className="w-4 h-4" />
                <span>Demo Customer Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => handleDemoFill('admin')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-md bg-[#111111] dark:bg-[#222222] dark:border dark:border-[#3A3A3A] text-white text-xs font-semibold hover:bg-[#292929] dark:hover:bg-[#2E2E2E]"
              >
                <Shield className="w-4 h-4 text-[#B7F500]" />
                <span>Admin Control Centre</span>
              </button>
            </div>
            <p className="text-[11px] text-[#737373] dark:text-[#8E8E8E]">
              Google Sign-In will connect once Firebase Authentication is configured in Phase 2.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E5E5E5] dark:border-[#2A2A2A]">
        <div>
          <p className="text-xs font-semibold text-[#525252] dark:text-[#A3A3A3]">
            {user.role === 'admin' ? 'Administrator Account' : 'Customer Account'} · {user.phone}
          </p>
          <h1 className="font-display text-3xl font-extrabold text-[#111111] dark:text-[#F5F5F5]">{user.name}</h1>
        </div>
        <div className="flex items-center gap-3">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="px-4 py-2 rounded-md bg-[#B7F500] text-[#111111] text-xs font-bold"
            >
              Open Admin Control Centre
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#222222]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-5">
          <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-5 bg-white dark:bg-[#151515] space-y-4">
            <h2 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5] flex items-center gap-2">
              <MapPin className="w-4 h-4 dark:text-[#B7F500]" /> Saved Bangladesh Addresses
            </h2>
            {user.savedAddresses.length === 0 ? (
              <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">No saved addresses yet.</p>
            ) : (
              <div className="space-y-3">
                {user.savedAddresses.map((addr, i) => (
                  <div key={i} className="p-3 rounded-md bg-[#F4F4F4] dark:bg-[#1B1B1B] text-xs space-y-0.5">
                    <p className="font-bold text-[#111111] dark:text-[#F5F5F5]">{addr.fullName}</p>
                    <p className="text-[#292929] dark:text-[#D4D4D4]">{addr.fullAddress}</p>
                    <p className="text-[#525252] dark:text-[#A3A3A3]">
                      {addr.upazila}, {addr.district}, {addr.division} · {addr.phone}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSaveAddress} className="pt-3 border-t border-[#E5E5E5] dark:border-[#2A2A2A] space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                <select
                  value={newAddrDiv}
                  onChange={(e) => {
                    const nextDiv = e.target.value;
                    setNewAddrDiv(nextDiv);
                    const d = BANGLADESH_DIVISIONS.find((x) => x.name === nextDiv);
                    if (d) {
                      const firstDist = d.districts[0];
                      setNewAddrDist(firstDist.name);
                      setNewAddrUpazila(firstDist.upazilas[0] || '');
                    }
                  }}
                  aria-label="Division"
                  className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md px-3 py-2 text-xs bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5]"
                >
                  {BANGLADESH_DIVISIONS.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newAddrDist}
                  onChange={(e) => {
                    const nextDist = e.target.value;
                    setNewAddrDist(nextDist);
                    const dist = addrDivObj.districts.find((x) => x.name === nextDist);
                    if (dist) setNewAddrUpazila(dist.upazilas[0] || '');
                  }}
                  aria-label="District"
                  className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md px-3 py-2 text-xs bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5]"
                >
                  {addrDivObj.districts.map((dist) => (
                    <option key={dist.name} value={dist.name}>
                      {dist.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newAddrUpazila}
                  onChange={(e) => setNewAddrUpazila(e.target.value)}
                  aria-label="Upazila"
                  className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md px-3 py-2 text-xs bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5]"
                >
                  {addrDistObj.upazilas.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                value={newAddrStreet}
                onChange={(e) => setNewAddrStreet(e.target.value)}
                placeholder="New delivery street address"
                className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md px-3 py-2 text-xs bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] placeholder:text-[#737373] dark:placeholder:text-[#8A8A8A]"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-md bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] text-xs font-semibold"
              >
                Save Address
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <LoyaltyPointsCard
            summary={loyaltySummary}
            pendingRedeemPoints={pendingLoyaltyPoints}
            cartCount={cartCount}
            onRedeemAtCheckout={(pts) => {
              onRedeemLoyaltyAtCheckout?.(pts);
            }}
            onClearQueuedRedemption={() => {
              onClearLoyaltyRedemption?.();
            }}
            onNavigateToCheckout={() => onNavigate('checkout')}
            onNavigateToShop={() => onNavigate('shop')}
          />

          <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-6 bg-white dark:bg-[#151515] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5] flex items-center gap-2">
                <Package className="w-5 h-5 dark:text-[#B7F500]" /> Order &amp; Pre-Order History ({myOrders.length})
              </h2>
              <div className="flex items-center gap-3 text-xs">
                {lastSyncedAt && (
                  <span
                    data-testid="orders-last-synced"
                    className="font-mono-num text-[11px] text-[#525252] dark:text-[#A3A3A3]"
                  >
                    Updated{' '}
                    {new Intl.DateTimeFormat('en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                      hour12: true,
                    }).format(new Date(lastSyncedAt))}
                  </span>
                )}
                <button
                  type="button"
                  onClick={refreshAccountData}
                  disabled={syncingOrders}
                  data-testid="refresh-orders-btn"
                  aria-label="Refresh order statuses"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] hover:border-[#111111] dark:hover:border-[#B7F500] disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingOrders ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{syncingOrders ? 'Syncing...' : 'Refresh'}</span>
                </button>
              </div>
            </div>
            {myOrders.length === 0 ? (
              <p className="text-sm text-[#525252] dark:text-[#A3A3A3]">No orders placed under this account yet.</p>
            ) : (
              <div className="divide-y divide-[#E5E5E5] dark:divide-[#2A2A2A]">
                {myOrders.map((o) => {
                  const earnedPts = calculateOrderLoyaltyPointsEarned(o);
                  const isExpanded = Boolean(expandedOrderIds[o.id]);
                  return (
                    <div key={o.id} className="py-4 first:pt-1 last:pb-1">
                      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                        <div>
                          <p className="font-mono-num font-bold text-[#111111] dark:text-[#F5F5F5]">
                            {o.orderNumber} · {o.orderType}
                          </p>
                          <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                            {o.items.length} item(s) · {o.status}
                            {o.preOrderStatus ? ` (${o.preOrderStatus})` : ''} ·{' '}
                            <span className="font-mono-num font-semibold text-[#166534] dark:text-[#4ADE80]">
                              +{earnedPts} pts
                            </span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-mono-num font-bold text-[#111111] dark:text-[#F5F5F5]">
                            {formatBDT(o.totalAmount)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedOrderIds((prev) => ({ ...prev, [o.id]: !prev[o.id] }))
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#525252] dark:text-[#A3A3A3] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
                          >
                            <span>Items</span>
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                          {onReorderOrder && (
                            <button
                              type="button"
                              onClick={() => onReorderOrder(o)}
                              data-testid={`reorder-btn-${o.orderNumber}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#D4D4D4] dark:border-[#3A3A3A] text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] hover:border-[#111111] dark:hover:border-[#B7F500]"
                            >
                              <RotateCcw className="w-3 h-3" aria-hidden="true" />
                              <span>Reorder</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onTrackCode(o.orderNumber)}
                            className="text-xs font-semibold underline text-[#111111] dark:text-[#B7F500]"
                          >
                            Track
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 p-3 rounded-lg bg-[#FAFAFA] dark:bg-[#1B1B1B] border border-[#E5E5E5] dark:border-[#2A2A2A] space-y-2 text-xs">
                          <div className="divide-y divide-[#E5E5E5] dark:divide-[#2A2A2A]">
                            {o.items.map((item, idx) => (
                              <div key={`${item.productId}-${idx}`} className="py-1.5 flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => onSelectProductById?.(item.productId)}
                                  className="text-left font-medium text-[#111111] dark:text-[#F5F5F5] hover:underline truncate"
                                >
                                  {item.name} ({item.selectedSize} · {item.selectedColor}) × {item.quantity}
                                </button>
                                <span className="font-mono-num text-[#525252] dark:text-[#A3A3A3] shrink-0">
                                  {formatBDT(item.unitPrice * item.quantity)}
                                </span>
                              </div>
                            ))}
                          </div>
                          {(o.courierName || o.trackingNumber) && (
                            <p className="pt-1 font-mono-num text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                              Courier: {o.courierName || 'Assigned'} {o.trackingNumber ? `· Waybill ${o.trackingNumber}` : ''}
                            </p>
                          )}
                        </div>
                      )}

                      <OrderProgressBar order={o} justUpdated={Boolean(recentlyUpdatedIds[o.id])} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Price Alerts & Drop Notifications */}
          <div
            data-testid="account-price-alerts-card"
            className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-6 bg-white dark:bg-[#151515] space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5] flex items-center gap-2">
                <Bell className="w-5 h-5 dark:text-[#B7F500]" />
                <span>Price Alerts ({myPriceAlerts.length})</span>
              </h2>
              {myPriceDispatches.length > 0 && (
                <span className="font-mono-num text-xs font-semibold text-[#166534] dark:text-[#4ADE80]">
                  {myPriceDispatches.length} drop notification(s) sent
                </span>
              )}
            </div>

            {myPriceAlerts.length === 0 && myPriceDispatches.length === 0 ? (
              <p className="text-sm text-[#525252] dark:text-[#A3A3A3]">
                No price alerts set yet. Open any product in the Shop to watch for a target BDT price drop.
              </p>
            ) : (
              <div className="space-y-3">
                {myPriceAlerts.map((alert) => {
                  const live = productById.get(alert.productId);
                  const livePrice = live ? live.discountPrice ?? live.sellingPrice : null;
                  return (
                    <div
                      key={alert.id}
                      className="p-3 rounded-lg bg-[#FAFAFA] dark:bg-[#1B1B1B] border border-[#E5E5E5] dark:border-[#2A2A2A] flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#111111] dark:text-[#F5F5F5] truncate">
                          {alert.productName} ({alert.sku})
                        </p>
                        <p className="font-mono-num text-[#525252] dark:text-[#A3A3A3]">
                          Target: {formatBDT(alert.targetPrice)}
                          {livePrice !== null ? ` · Live Price: ${formatBDT(livePrice)}` : ''} · Status: {alert.status}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {onSelectProductById && (
                          <button
                            type="button"
                            onClick={() => onSelectProductById(alert.productId)}
                            className="px-2.5 py-1 rounded border border-[#D4D4D4] dark:border-[#3A3A3A] font-semibold text-[#111111] dark:text-[#F5F5F5] hover:border-[#111111] dark:hover:border-[#B7F500]"
                          >
                            Inspect
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={removingAlertId === alert.id}
                          onClick={() => handleRemovePriceAlert(alert)}
                          aria-label={`Remove price alert for ${alert.productName}`}
                          className="p-1.5 rounded text-[#737373] dark:text-[#A3A3A3] hover:text-[#991B1B] dark:hover:text-[#FCA5A5] disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                {myPriceDispatches.slice(0, 3).map((dsp) => (
                  <div
                    key={dsp.id}
                    className="p-3 rounded-lg bg-[#F0FDF4] dark:bg-[#0B2214] border border-[#BBF7D0] dark:border-[#166534] text-xs text-[#166534] dark:text-[#86EFAC]"
                  >
                    <p className="font-semibold">{dsp.subject}</p>
                    <p className="mt-0.5 font-mono-num">
                      Dropped to {formatBDT(dsp.newPrice)} (Target {formatBDT(dsp.targetPrice)})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-6 bg-white dark:bg-[#151515] space-y-4">
            <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5]">
              Special Sourcing Request History ({myRequests.length})
            </h2>
            {myRequests.length === 0 ? (
              <p className="text-sm text-[#525252] dark:text-[#A3A3A3]">No custom product requests found for your account.</p>
            ) : (
              <div className="divide-y divide-[#E5E5E5] dark:divide-[#2A2A2A]">
                {myRequests.map((r) => (
                  <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-mono-num font-bold text-[#111111] dark:text-[#F5F5F5]">{r.requestNumber}</p>
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                        {r.productName} · Status: <strong className="text-[#111111] dark:text-[#F5F5F5]">{r.status}</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onTrackCode(r.requestNumber)}
                      className="text-xs font-semibold underline text-[#111111] dark:text-[#B7F500]"
                    >
                      View Quotation &amp; Track
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface WishlistPageProps {
  products: Product[];
  wishlistIds: string[];
  comparedIds?: string[];
  lang: Language;
  onToggleWishlist: (id: string) => void;
  onToggleCompare?: (p: Product) => void;
  onSelectProduct: (p: Product) => void;
  onQuickAdd: (p: Product) => void;
  onNavigate: (page: AppPage) => void;
}

export function WishlistPage({
  products,
  wishlistIds,
  comparedIds = [],
  lang,
  onToggleWishlist,
  onToggleCompare,
  onSelectProduct,
  onQuickAdd,
  onNavigate,
}: WishlistPageProps) {
  const saved = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-[#111111] dark:text-[#F5F5F5]">
          Saved Gear Wishlist ({saved.length})
        </h1>
        <p className="mt-1 text-sm text-[#525252] dark:text-[#A3A3A3]">
          Compare specifications and stock availability before adding to your bag.
        </p>
      </div>

      {saved.length === 0 ? (
        <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-12 text-center bg-[#FAFAFA] dark:bg-[#151515] space-y-3">
          <p className="text-base font-semibold text-[#111111] dark:text-[#F5F5F5]">No saved products yet</p>
          <p className="text-sm text-[#525252] dark:text-[#A3A3A3]">Tap the heart icon on any product card to bookmark it here.</p>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="mt-2 px-5 py-2.5 rounded-md bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] text-sm font-semibold"
          >
            Browse Catalogue
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {saved.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              lang={lang}
              wishlisted
              compared={comparedIds.includes(p.id)}
              onToggleWishlist={onToggleWishlist}
              onToggleCompare={onToggleCompare}
              onSelectProduct={onSelectProduct}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      )}
    </div>
  );
}
