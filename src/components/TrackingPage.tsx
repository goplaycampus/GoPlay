import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Package,
  Search,
  Truck,
} from 'lucide-react';
import { api } from '../services/api';
import type { Order, ProductRequest } from '../types';
import { buildOrderShippingMilestones, formatBDT } from '../utils/commerce';

interface TrackingPageProps {
  initialCode?: string;
}

const RECENT_TRACKED_STORAGE_KEY = 'goplay_recent_tracked_codes_v1';

export function TrackingPage({ initialCode = '' }: TrackingPageProps) {
  const [queryCode, setQueryCode] = useState(initialCode || 'ORD-GPL-1001');
  const [verifyPhone, setVerifyPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderResult, setOrderResult] = useState<Order | null>(null);
  const [requestResult, setRequestResult] = useState<
    (ProductRequest & { requiresVerification?: boolean }) | null
  >(null);
  const [approveMsg, setApproveMsg] = useState<string | null>(null);
  const [copiedTracking, setCopiedTracking] = useState(false);
  const [recentCodes, setRecentCodes] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_TRACKED_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((c): c is string => typeof c === 'string').slice(0, 4)
        : [];
    } catch {
      return [];
    }
  });

  const rememberTrackedCode = (code: string) => {
    setRecentCodes((prev) => {
      const next = [code, ...prev.filter((c) => c !== code)].slice(0, 4);
      try {
        localStorage.setItem(RECENT_TRACKED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const runLookup = async (codeToLookup: string, phoneToVerify?: string) => {
    const clean = codeToLookup.trim().toUpperCase();
    if (!clean) {
      setError('Please enter an Order ID or Product Request ID.');
      return;
    }
    setLoading(true);
    setError(null);
    setOrderResult(null);
    setRequestResult(null);
    setApproveMsg(null);
    setCopiedTracking(false);
    try {
      if (clean.startsWith('REQ-')) {
        const res = await api.trackProductRequest(clean, phoneToVerify);
        setRequestResult(res.request);
        rememberTrackedCode(res.request.requestNumber);
      } else {
        const res = await api.trackOrder(clean);
        setOrderResult(res.order);
        rememberTrackedCode(res.order.orderNumber);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to find tracking record.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setQueryCode(initialCode);
      runLookup(initialCode);
    }
  }, [initialCode]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    runLookup(queryCode, verifyPhone);
  };

  const handleApproveQuotation = async () => {
    if (!requestResult) return;
    setError(null);
    try {
      const res = await api.approveRequestQuotation(requestResult.requestNumber, verifyPhone);
      setRequestResult(res.request);
      setApproveMsg(
        'Quotation approved. Our sourcing team will follow up to finalize payment & dispatch.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not approve quotation.');
    }
  };

  const handleCopyTracking = async (trackingNumber: string) => {
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopiedTracking(true);
      window.setTimeout(() => setCopiedTracking(false), 2000);
    } catch {
      setCopiedTracking(false);
    }
  };

  const milestonePlan = useMemo(
    () => (orderResult ? buildOrderShippingMilestones(orderResult) : null),
    [orderResult]
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#525252] dark:text-[#A3A3A3] mb-1">
          GoPlay Order &amp; Sourcing Tracker
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#111111] dark:text-[#F5F5F5] tracking-tight">
          Track My Order
        </h1>
        <p className="mt-2 text-sm text-[#525252] dark:text-[#A3A3A3]">
          Enter your Order ID (e.g. <span className="font-mono-num">ORD-GPL-1001</span>) to view live shipping milestones, courier details, or Product Request ID (e.g. <span className="font-mono-num">REQ-GPL-2001</span>).
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-5 bg-[#FAFAFA] dark:bg-[#151515] space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-[#737373] dark:text-[#8E8E8E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <label htmlFor="track-code-input" className="sr-only">
              Order or Request ID
            </label>
            <input
              id="track-code-input"
              type="text"
              required
              value={queryCode}
              onChange={(e) => setQueryCode(e.target.value)}
              placeholder="ORD-GPL-1001 or REQ-GPL-2001"
              className="w-full bg-white dark:bg-[#1C1C1C] border border-[#D4D4D4] dark:border-[#3A3A3A] text-[#111111] dark:text-[#F5F5F5] placeholder:text-[#737373] dark:placeholder:text-[#8A8A8A] rounded-md pl-10 pr-3.5 py-2.5 text-sm font-mono-num uppercase focus:outline-none focus:border-[#111111] dark:focus:border-[#B7F500]"
            />
          </div>
          <input
            type="tel"
            value={verifyPhone}
            onChange={(e) => setVerifyPhone(e.target.value)}
            placeholder="Phone (required for private REQ details)"
            aria-label="Phone number for private request verification"
            className="sm:w-64 bg-white dark:bg-[#1C1C1C] border border-[#D4D4D4] dark:border-[#3A3A3A] text-[#111111] dark:text-[#F5F5F5] placeholder:text-[#737373] dark:placeholder:text-[#8A8A8A] rounded-md px-3.5 py-2.5 text-sm font-mono-num focus:outline-none focus:border-[#111111] dark:focus:border-[#B7F500]"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 rounded-md bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] text-sm font-semibold hover:bg-[#292929] dark:hover:bg-[#a6df00] whitespace-nowrap disabled:opacity-60"
          >
            {loading ? 'Searching...' : 'Track Status'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#525252] dark:text-[#A3A3A3]">
          <span>Sample records:</span>
          <button
            type="button"
            onClick={() => {
              setQueryCode('ORD-GPL-1001');
              runLookup('ORD-GPL-1001');
            }}
            className="font-mono-num font-semibold underline text-[#111111] dark:text-[#F5F5F5] hover:decoration-[#B7F500] decoration-2"
          >
            ORD-GPL-1001
          </button>
          <button
            type="button"
            onClick={() => {
              setQueryCode('REQ-GPL-2001');
              setVerifyPhone('01812345678');
              runLookup('REQ-GPL-2001', '01812345678');
            }}
            className="font-mono-num font-semibold underline text-[#111111] dark:text-[#F5F5F5] hover:decoration-[#B7F500] decoration-2"
          >
            REQ-GPL-2001 (Sample Quote)
          </button>
          {recentCodes.length > 0 && (
            <>
              <span className="text-[#D4D4D4] dark:text-[#444444]">|</span>
              <span>Recent:</span>
              {recentCodes.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setQueryCode(code);
                    runLookup(code, verifyPhone);
                  }}
                  className="font-mono-num px-2 py-0.5 rounded bg-white dark:bg-[#1E1E1E] border border-[#E5E5E5] dark:border-[#3A3A3A] text-[#111111] dark:text-[#F5F5F5] hover:border-[#111111] dark:hover:border-[#B7F500]"
                >
                  {code}
                </button>
              ))}
            </>
          )}
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-md bg-[#FEF2F2] dark:bg-[#281010] border border-[#FECACA] dark:border-[#7F1D1D] text-sm text-[#991B1B] dark:text-[#FCA5A5]"
        >
          {error}
        </div>
      )}

      {!orderResult && !requestResult && !error && !loading && (
        <div
          className="border border-dashed border-[#D4D4D4] dark:border-[#3A3A3A] rounded-xl p-8 bg-white dark:bg-[#151515] text-center space-y-3"
          data-testid="tracking-empty-prompt"
        >
          <Truck className="w-8 h-8 text-[#111111] dark:text-[#B7F500] mx-auto" />
          <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5]">
            Ready to Check Your Shipment
          </h2>
          <p className="text-sm text-[#525252] dark:text-[#A3A3A3] max-w-md mx-auto">
            Enter your GoPlay Order ID above and click <strong>Track Status</strong> to inspect live delivery milestones, courier tracking ID, and order items.
          </p>
        </div>
      )}

      {orderResult && milestonePlan && (
        <div
          className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-6 sm:p-8 bg-white dark:bg-[#151515] space-y-7"
          data-testid="order-tracking-view"
        >
          {/* Order Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E5E5E5] dark:border-[#2A2A2A]">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num text-[#525252] dark:text-[#A3A3A3]">
                <span className="font-bold text-[#111111] dark:text-[#F5F5F5]">{orderResult.orderNumber}</span>
                <span aria-hidden="true">·</span>
                <span>{orderResult.orderType}</span>
                <span aria-hidden="true">·</span>
                <span>Placed {new Date(orderResult.createdAt).toLocaleDateString()}</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111111] dark:text-[#F5F5F5] mt-1">
                Status: {orderResult.status}
              </h2>
              {orderResult.preOrderStatus && (
                <p className="text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] mt-1">
                  Pre-order Workflow: {orderResult.preOrderStatus}
                </p>
              )}
            </div>

            <div className="sm:text-right">
              <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">Order Total</p>
              <p className="font-mono-num text-2xl font-bold text-[#111111] dark:text-[#F5F5F5]">
                {formatBDT(orderResult.totalAmount)}
              </p>
              <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">{orderResult.paymentStatus}</p>
            </div>
          </div>

          {/* Halted Order Banner (Cancelled / Returned / Refunded) */}
          {milestonePlan.isHalted && (
            <div
              role="status"
              className="p-4 rounded-lg bg-[#FEF2F2] dark:bg-[#281010] border border-[#FECACA] dark:border-[#7F1D1D] flex items-start gap-3 text-xs text-[#991B1B] dark:text-[#FCA5A5]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Shipment {orderResult.status}</p>
                <p className="mt-0.5">
                  {milestonePlan.haltedNote || 'Fulfillment for this order was halted.'}
                  {milestonePlan.haltedTimestamp
                    ? ` (${new Date(milestonePlan.haltedTimestamp).toLocaleString()})`
                    : ''}
                </p>
              </div>
            </div>
          )}

          {/* Visual Shipping Milestones */}
          <section aria-label="Shipping Milestones" data-testid="shipping-milestones" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5]">
                  Shipping Milestones
                </h3>
                <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                  Estimated delivery window: {orderResult.estimatedDeliveryPeriod}
                </p>
              </div>
              <span className="font-mono-num text-xs font-bold px-2.5 py-1 rounded bg-[#F4F4F4] dark:bg-[#222222] border border-[#E5E5E5] dark:border-[#3A3A3A] text-[#111111] dark:text-[#F5F5F5]">
                {milestonePlan.progressPct}% Complete
              </span>
            </div>

            {/* Linear Progress Track */}
            <div className="h-2 w-full bg-[#E5E5E5] dark:bg-[#2A2A2A] rounded overflow-hidden" aria-hidden="true">
              <div
                className={`h-full transition-all duration-300 ${
                  milestonePlan.isHalted ? 'bg-[#991B1B] dark:bg-[#EF4444]' : 'bg-[#111111] dark:bg-[#B7F500]'
                }`}
                style={{ width: `${milestonePlan.progressPct}%` }}
              />
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {milestonePlan.milestones.map((m, idx) => {
                const isCompleted = m.state === 'completed';
                const isCurrent = m.state === 'current';
                return (
                  <li
                    key={m.stage}
                    data-milestone-stage={m.stage}
                    data-milestone-state={m.state}
                    className={`rounded-lg border p-3.5 flex flex-col justify-between gap-2 transition-colors ${
                      isCurrent
                        ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#1D2410] dark:border-[#B7F500]'
                        : isCompleted
                        ? 'bg-[#FAFAFA] dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] border-[#111111]/30 dark:border-[#3A3A3A]'
                        : 'bg-white dark:bg-[#121212] text-[#737373] dark:text-[#8E8E8E] border-[#E5E5E5] dark:border-[#262626]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`w-6 h-6 rounded flex items-center justify-center text-xs font-bold ${
                          isCurrent
                            ? 'bg-[#B7F500] text-[#111111]'
                            : isCompleted
                            ? 'bg-[#111111] dark:bg-[#2A2A2A] text-[#B7F500]'
                            : 'bg-[#F4F4F4] dark:bg-[#1E1E1E] text-[#737373] dark:text-[#8E8E8E]'
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : isCurrent ? (
                          <Truck className="w-3.5 h-3.5" />
                        ) : (
                          <span>{idx + 1}</span>
                        )}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          isCurrent
                            ? 'bg-[#B7F500] text-[#111111]'
                            : isCompleted
                            ? 'bg-white dark:bg-[#111111] border border-[#D4D4D4] dark:border-[#3A3A3A] text-[#166534] dark:text-[#4ADE80]'
                            : 'bg-[#F4F4F4] dark:bg-[#1E1E1E] text-[#737373] dark:text-[#8E8E8E]'
                        }`}
                      >
                        {isCurrent ? 'Current' : isCompleted ? 'Done' : 'Pending'}
                      </span>
                    </div>

                    <div>
                      <p
                        className={`font-display text-sm font-bold ${
                          isCurrent
                            ? 'text-white'
                            : isCompleted
                            ? 'text-[#111111] dark:text-[#F5F5F5]'
                            : 'text-[#525252] dark:text-[#A3A3A3]'
                        }`}
                      >
                        {m.label}
                      </p>
                      <p
                        className={`text-[11px] mt-0.5 leading-snug ${
                          isCurrent ? 'text-white/80' : 'text-[#525252] dark:text-[#A3A3A3]'
                        }`}
                      >
                        {m.note || m.description}
                      </p>
                    </div>

                    <p
                      className={`text-[10px] font-mono-num ${
                        isCurrent ? 'text-[#B7F500]' : 'text-[#737373] dark:text-[#8E8E8E]'
                      }`}
                    >
                      {m.timestamp
                        ? new Date(m.timestamp).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Awaiting milestone'}
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Optional Pre-Order Sourcing Milestones */}
          {milestonePlan.preOrderMilestones.length > 0 && (
            <section
              aria-label="Pre-order Sourcing Milestones"
              className="p-4 rounded-lg bg-[#FFFBEB] dark:bg-[#231A09] border border-[#FDE68A] dark:border-[#78350F] space-y-3"
            >
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#92400E] dark:text-[#FCD34D]">
                Pre-order Supplier Sourcing Pipeline
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {milestonePlan.preOrderMilestones.map((pm) => (
                  <div
                    key={pm.stage}
                    className={`p-2 rounded border text-xs ${
                      pm.state === 'current'
                        ? 'bg-[#92400E] dark:bg-[#B45309] text-white border-[#92400E] dark:border-[#F59E0B] font-bold'
                        : pm.state === 'completed'
                        ? 'bg-white dark:bg-[#1B1B1B] text-[#111111] dark:text-[#F5F5F5] border-[#F59E0B] font-semibold'
                        : 'bg-white/60 dark:bg-[#141414]/60 text-[#92400E]/70 dark:text-[#FCD34D]/70 border-[#FDE68A] dark:border-[#78350F]'
                    }`}
                  >
                    {pm.label}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Courier & Items Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-lg bg-[#FAFAFA] dark:bg-[#1B1B1B] border border-[#E5E5E5] dark:border-[#2A2A2A] space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#111111] dark:text-[#F5F5F5]">
                <Truck className="w-4 h-4" /> Courier &amp; Destination
              </div>
              <div className="flex items-start gap-2 text-xs text-[#525252] dark:text-[#A3A3A3]">
                <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#111111] dark:text-[#B7F500]" />
                <span>
                  {orderResult.shippingAddress.fullName} ({orderResult.shippingAddress.phone}) ·{' '}
                  {orderResult.shippingAddress.upazila}, {orderResult.shippingAddress.district},{' '}
                  {orderResult.shippingAddress.division}
                </span>
              </div>
              <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                Courier Partner:{' '}
                <strong className="text-[#111111] dark:text-[#F5F5F5]">
                  {orderResult.courierName || 'Assigning courier'}
                </strong>
                {orderResult.dispatchDate ? ` · Dispatched ${orderResult.dispatchDate}` : ''}
              </p>
              {orderResult.trackingNumber && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-mono-num text-[#111111] dark:text-[#F5F5F5]">
                    Tracking ID: <strong>{orderResult.trackingNumber}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyTracking(orderResult.trackingNumber!)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#222222] text-[11px] font-semibold text-[#111111] dark:text-[#F5F5F5] hover:border-[#111111] dark:hover:border-[#B7F500]"
                  >
                    {copiedTracking ? (
                      <>
                        <Check className="w-3 h-3 text-[#166534] dark:text-[#4ADE80]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="p-4 rounded-lg bg-[#FAFAFA] dark:bg-[#1B1B1B] border border-[#E5E5E5] dark:border-[#2A2A2A] space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#111111] dark:text-[#F5F5F5]">
                <Package className="w-4 h-4" /> Shipment Contents ({orderResult.items.length})
              </div>
              <div className="space-y-1.5">
                {orderResult.items.map((item) => (
                  <div
                    key={`${item.sku}-${item.selectedSize}`}
                    className="flex items-center justify-between gap-2 text-xs text-[#292929] dark:text-[#D4D4D4]"
                  >
                    <span className="truncate">
                      {item.quantity}x {item.name} ({item.selectedSize})
                    </span>
                    <span className="font-mono-num font-semibold shrink-0 text-[#111111] dark:text-[#F5F5F5]">
                      {formatBDT(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Full Activity Log */}
          <div className="pt-2 border-t border-[#F4F4F4] dark:border-[#242424]">
            <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5] mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4" /> Detailed Milestone Activity Log
            </h3>
            <ol className="space-y-3 border-l-2 border-[#E5E5E5] dark:border-[#2E2E2E] ml-2 pl-5">
              {orderResult.statusHistory.map((step, i) => (
                <li key={i} className="relative text-sm">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full bg-[#111111] dark:bg-[#B7F500] border-2 border-white dark:border-[#151515] absolute -left-[26px] top-1"
                  />
                  <span className="font-semibold text-[#111111] dark:text-[#F5F5F5]">{step.status}</span>
                  <span className="block text-xs text-[#525252] dark:text-[#A3A3A3] font-mono-num">
                    {new Date(step.timestamp).toLocaleString()}
                    {step.note ? ` · ${step.note}` : ''}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {requestResult && (
        <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-6 sm:p-8 bg-white dark:bg-[#151515] space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E5E5E5] dark:border-[#2A2A2A]">
            <div>
              <p className="text-xs font-mono-num text-[#525252] dark:text-[#A3A3A3]">
                {requestResult.requestNumber} · Special Product Sourcing
              </p>
              <h2 className="font-display text-2xl font-bold text-[#111111] dark:text-[#F5F5F5] mt-1">
                {requestResult.productName}
              </h2>
              <p className="text-sm text-[#525252] dark:text-[#A3A3A3]">
                {requestResult.brand} · {requestResult.model} · Status:{' '}
                <strong className="text-[#111111] dark:text-[#F5F5F5]">{requestResult.status}</strong>
              </p>
            </div>
          </div>

          {requestResult.requiresVerification && (
            <div className="p-4 rounded-md bg-[#FFFBEB] dark:bg-[#231A09] border border-[#FDE68A] dark:border-[#78350F] text-xs text-[#92400E] dark:text-[#FCD34D]">
              Enter the phone number used when submitting this request above and click &ldquo;Track Status&rdquo; to view full private quotation details or approve a quote.
            </div>
          )}

          {requestResult.quotation && (
            <div className="p-5 rounded-lg bg-[#F4F4F4] dark:bg-[#1B1B1B] border border-[#E5E5E5] dark:border-[#2A2A2A] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5]">
                  Written BDT Quotation
                </h3>
                <span className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                  Valid until {requestResult.quotation.validUntil || '7 days'}
                </span>
              </div>
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#525252] dark:text-[#A3A3A3]">Item Cost</span>
                  <span className="font-mono-num text-[#111111] dark:text-[#F5F5F5]">
                    {formatBDT(requestResult.quotation.itemCost)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525252] dark:text-[#A3A3A3]">Shipping &amp; Freight</span>
                  <span className="font-mono-num text-[#111111] dark:text-[#F5F5F5]">
                    {formatBDT(requestResult.quotation.shippingCost)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525252] dark:text-[#A3A3A3]">Taxes &amp; Duties</span>
                  <span className="font-mono-num text-[#111111] dark:text-[#F5F5F5]">
                    {formatBDT(requestResult.quotation.taxesAndDuties)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525252] dark:text-[#A3A3A3]">GoPlay Sourcing Service Fee</span>
                  <span className="font-mono-num text-[#111111] dark:text-[#F5F5F5]">
                    {formatBDT(requestResult.quotation.serviceFee)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#D4D4D4] dark:border-[#3A3A3A] font-bold text-base text-[#111111] dark:text-[#F5F5F5]">
                  <span>Total Quoted Price</span>
                  <span className="font-mono-num">
                    {formatBDT(requestResult.quotation.totalQuotedPrice)}
                  </span>
                </div>
              </div>
              <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                Estimated Delivery: {requestResult.quotation.estimatedDelivery}
              </p>

              {!requestResult.requiresVerification &&
                (requestResult.status === 'Quotation Sent' ||
                  requestResult.status === 'Quotation Prepared') && (
                  <button
                    type="button"
                    onClick={handleApproveQuotation}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#B7F500] text-[#111111] font-bold text-sm hover:bg-[#a6df00]"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve Quotation</span>
                  </button>
                )}
              {approveMsg && (
                <p className="text-xs font-semibold text-[#166534] dark:text-[#4ADE80]">{approveMsg}</p>
              )}
            </div>
          )}

          <div>
            <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5] mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4" /> Sourcing Progress
            </h3>
            <ol className="space-y-3 border-l border-[#D4D4D4] dark:border-[#3A3A3A] ml-2 pl-5">
              {requestResult.statusHistory.map((step, i) => (
                <li key={i} className="text-sm">
                  <span className="font-semibold text-[#111111] dark:text-[#F5F5F5]">{step.status}</span>
                  <span className="block text-xs text-[#525252] dark:text-[#A3A3A3] font-mono-num">
                    {new Date(step.timestamp).toLocaleString()}
                    {step.note ? ` · ${step.note}` : ''}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
