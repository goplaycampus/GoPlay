import { useEffect, useMemo, useState } from 'react';
import { BellRing, CheckCircle2, ChevronDown, ChevronUp, Trash2, TrendingDown } from 'lucide-react';
import { api } from '../services/api';
import type { Product } from '../types';
import { formatBDT } from '../utils/commerce';
import {
  getEffectiveProductPrice,
  getSuggestedTargetPrices,
  parseStoredPriceAlerts,
  PRICE_ALERTS_STORAGE_KEY,
  removeLocalPriceAlert,
  upsertLocalPriceAlert,
  validatePriceAlertInput,
  type LocalPriceAlert,
} from '../utils/priceAlerts';

interface PriceAlertPanelProps {
  product: Product;
  userEmail?: string;
  onNotifyToast?: (message: string) => void;
}

export function PriceAlertPanel({ product, userEmail, onNotifyToast }: PriceAlertPanelProps) {
  const currentPrice = useMemo(() => getEffectiveProductPrice(product), [product]);
  const suggestedTargets = useMemo(() => getSuggestedTargetPrices(currentPrice), [currentPrice]);
  const defaultSuggestedTarget = suggestedTargets[0]?.targetPrice ?? Math.max(1, currentPrice - 100);

  const [localAlerts, setLocalAlerts] = useState<LocalPriceAlert[]>(() => {
    try {
      return parseStoredPriceAlerts(window.localStorage.getItem(PRICE_ALERTS_STORAGE_KEY));
    } catch {
      return [];
    }
  });

  const activeAlert = useMemo(
    () => localAlerts.find((a) => a.productId === product.id) ?? null,
    [localAlerts, product.id]
  );

  const [expanded, setExpanded] = useState(false);
  const [editingActive, setEditingActive] = useState(false);
  const [targetInput, setTargetInput] = useState<string>(() =>
    String(activeAlert?.targetPrice ?? defaultSuggestedTarget)
  );
  const [emailInput, setEmailInput] = useState<string>(() => activeAlert?.email ?? userEmail ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationMsg, setConfirmationMsg] = useState<string | null>(null);
  const [triggeredNotice, setTriggeredNotice] = useState<{
    email: string;
    targetPrice: number;
    currentPrice: number;
  } | null>(null);

  useEffect(() => {
    setError(null);
    setBusy(false);
    setEditingActive(false);

    const existing = localAlerts.find((a) => a.productId === product.id) ?? null;

    if (existing && currentPrice > 0 && currentPrice <= existing.targetPrice) {
      setTriggeredNotice({
        email: existing.email,
        targetPrice: existing.targetPrice,
        currentPrice,
      });
      setConfirmationMsg(null);
      setExpanded(false);
      setTargetInput(String(defaultSuggestedTarget));
      setEmailInput(existing.email || userEmail || '');
      const next = removeLocalPriceAlert(localAlerts, product.id);
      setLocalAlerts(next);
      try {
        window.localStorage.setItem(PRICE_ALERTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return;
    }

    setTriggeredNotice(null);
    if (existing) {
      setTargetInput(String(existing.targetPrice));
      setEmailInput(existing.email);
      setConfirmationMsg(
        `Price alert active for ${existing.email} — we'll email you if ${product.sku} drops to ${formatBDT(existing.targetPrice)} or lower.`
      );
    } else {
      setTargetInput(String(defaultSuggestedTarget));
      setEmailInput((prev) => prev || userEmail || '');
      setConfirmationMsg(null);
    }
    setExpanded(false);
  }, [product.id, product.sku, currentPrice, defaultSuggestedTarget, userEmail]);

  const parsedPreviewTarget = useMemo(() => {
    const n = Number(targetInput.replace(/,/g, '').trim());
    return Number.isFinite(n) && n > 0 && n < currentPrice ? Math.round(n) : null;
  }, [targetInput, currentPrice]);

  const previewSavings = parsedPreviewTarget !== null ? currentPrice - parsedPreviewTarget : null;
  const previewSavingsPct =
    previewSavings !== null && currentPrice > 0
      ? Math.round((previewSavings / currentPrice) * 100)
      : null;

  const persistLocalAlerts = (next: LocalPriceAlert[]) => {
    setLocalAlerts(next);
    try {
      window.localStorage.setItem(PRICE_ALERTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validation = validatePriceAlertInput(emailInput, targetInput, currentPrice);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    setBusy(true);
    try {
      const res = await api.subscribePriceAlert(product.id, {
        email: validation.email,
        targetPrice: validation.targetPrice,
      });

      const nextAlerts = upsertLocalPriceAlert(localAlerts, {
        id: res.subscription.id,
        productId: product.id,
        sku: product.sku,
        email: validation.email,
        targetPrice: res.subscription.targetPrice,
        priceAtSubscription: res.subscription.priceAtSubscription,
        createdAt: res.subscription.createdAt || new Date().toISOString(),
      });
      persistLocalAlerts(nextAlerts);
      setEmailInput(validation.email);
      setTargetInput(String(res.subscription.targetPrice));
      setEditingActive(false);
      setTriggeredNotice(null);
      setConfirmationMsg(res.message);
      onNotifyToast?.(
        res.updatedExisting
          ? `Price alert updated to ${formatBDT(res.subscription.targetPrice)}.`
          : `Price alert set at ${formatBDT(res.subscription.targetPrice)}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save price alert.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveAlert = async () => {
    if (!activeAlert) return;
    setBusy(true);
    setError(null);
    try {
      await api
        .cancelPriceAlert(product.id, {
          subscriptionId: activeAlert.id,
          email: activeAlert.email,
        })
        .catch(() => {
          // If alert was already notified or absent on server, clear local record cleanly
        });
      const next = removeLocalPriceAlert(localAlerts, product.id);
      persistLocalAlerts(next);
      setConfirmationMsg(null);
      setEditingActive(false);
      setTargetInput(String(defaultSuggestedTarget));
      onNotifyToast?.('Price alert removed.');
    } finally {
      setBusy(false);
    }
  };

  if (currentPrice <= 1) return null;

  return (
    <div className="space-y-2.5">
      {triggeredNotice && (
        <div
          role="status"
          data-testid="price-drop-triggered-notice"
          className="p-3.5 rounded-lg bg-[#F0FDF4] dark:bg-[#0B2214] border border-[#BBF7D0] dark:border-[#166534] text-xs text-[#166534] dark:text-[#86EFAC] space-y-2"
        >
          <div className="flex items-start gap-2">
            <TrendingDown className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-bold">
                Price Drop Alert Triggered — Now {formatBDT(triggeredNotice.currentPrice)}
              </p>
              <p className="leading-relaxed">
                This item dropped to or below your {formatBDT(triggeredNotice.targetPrice)} target.
                An email notification was sent to{' '}
                <span className="font-semibold">{triggeredNotice.email}</span>.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setTriggeredNotice(null);
                setExpanded(true);
              }}
              className="text-xs font-semibold text-[#111111] dark:text-[#B7F500] underline underline-offset-4"
            >
              Set a new target price
            </button>
            <button
              type="button"
              onClick={() => setTriggeredNotice(null)}
              className="text-xs font-medium text-[#525252] dark:text-[#A3A3A3] hover:underline underline-offset-4"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="rounded-lg border border-[#E5E5E5] dark:border-[#2A2A2A] bg-[#FAFAFA] dark:bg-[#191919] overflow-hidden">
        <button
          type="button"
          onClick={() => {
            setExpanded((prev) => !prev);
            setError(null);
          }}
          aria-expanded={expanded}
          data-testid="price-alert-toggle-btn"
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F4F4F4] dark:hover:bg-[#222222] transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <BellRing
              className="w-4 h-4 text-[#111111] dark:text-[#B7F500] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#111111] dark:text-[#F5F5F5] truncate">
                {activeAlert
                  ? `Price Alert Active · Target ${formatBDT(activeAlert.targetPrice)}`
                  : 'Set Price Drop Alert'}
              </p>
              <p className="text-[11px] text-[#525252] dark:text-[#A3A3A3] truncate">
                {activeAlert
                  ? `Watching ${product.sku} for ${activeAlert.email}`
                  : `Get emailed if price drops below your target (now ${formatBDT(currentPrice)})`}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#111111] dark:text-[#B7F500] whitespace-nowrap shrink-0">
            <span>{expanded ? 'Hide' : activeAlert ? 'Manage' : 'Set Alert'}</span>
            {expanded ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {expanded && (
          <div
            data-testid="price-alert-panel"
            className="px-4 pb-4 pt-3 border-t border-[#E5E5E5] dark:border-[#2A2A2A] space-y-3 bg-white dark:bg-[#141414]"
          >
            {confirmationMsg && activeAlert && !editingActive ? (
              <div
                role="status"
                data-testid="price-alert-confirmation"
                className="p-3 rounded-md bg-[#F0FDF4] dark:bg-[#0B2214] border border-[#BBF7D0] dark:border-[#166534] text-xs text-[#166534] dark:text-[#86EFAC] space-y-2.5"
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="font-medium leading-relaxed">{confirmationMsg}</span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingActive(true);
                      setError(null);
                    }}
                    className="text-xs font-semibold text-[#111111] dark:text-[#B7F500] underline underline-offset-4"
                  >
                    Change target or email
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRemoveAlert}
                    data-testid="price-alert-remove-btn"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] dark:text-[#FCA5A5] hover:underline underline-offset-4 disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove Alert</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-3">
                {suggestedTargets.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                      Quick target presets
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {suggestedTargets.map((opt) => {
                        const selected = Number(targetInput.replace(/,/g, '').trim()) === opt.targetPrice;
                        return (
                          <button
                            key={opt.discountPct}
                            type="button"
                            onClick={() => {
                              setTargetInput(String(opt.targetPrice));
                              if (error) setError(null);
                            }}
                            aria-pressed={selected}
                            className={`px-2.5 py-1.5 rounded-md border text-xs font-mono-num font-semibold transition-colors whitespace-nowrap ${
                              selected
                                ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#B7F500] dark:text-[#111111] dark:border-[#B7F500]'
                                : 'bg-[#FAFAFA] dark:bg-[#1E1E1E] text-[#111111] dark:text-[#F5F5F5] border-[#D4D4D4] dark:border-[#3A3A3A] hover:border-[#111111] dark:hover:border-[#B7F500]'
                            }`}
                          >
                            −{opt.discountPct}% · {formatBDT(opt.targetPrice)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-5 space-y-1">
                    <label
                      htmlFor="price-alert-target"
                      className="block text-[11px] font-semibold text-[#111111] dark:text-[#F5F5F5]"
                    >
                      Target Price (BDT ৳)
                    </label>
                    <input
                      id="price-alert-target"
                      data-testid="price-alert-target-input"
                      type="number"
                      min={1}
                      max={currentPrice - 1}
                      step={10}
                      required
                      value={targetInput}
                      onChange={(e) => {
                        setTargetInput(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder={`Below ${currentPrice}`}
                      className="w-full min-h-[40px] border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md px-3 py-2 text-xs font-mono-num bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] placeholder:text-[#737373] dark:placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#111111] dark:focus:border-[#B7F500]"
                    />
                  </div>

                  <div className="sm:col-span-7 space-y-1">
                    <label
                      htmlFor="price-alert-email"
                      className="block text-[11px] font-semibold text-[#111111] dark:text-[#F5F5F5]"
                    >
                      Notification Email
                    </label>
                    <input
                      id="price-alert-email"
                      data-testid="price-alert-email-input"
                      type="email"
                      required
                      autoComplete="email"
                      value={emailInput}
                      onChange={(e) => {
                        setEmailInput(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="you@example.com"
                      className="w-full min-h-[40px] border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md px-3 py-2 text-xs bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] placeholder:text-[#737373] dark:placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#111111] dark:focus:border-[#B7F500]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <p className="text-[11px] font-mono-num text-[#525252] dark:text-[#A3A3A3]">
                    {previewSavings !== null && previewSavingsPct !== null
                      ? `Triggers at ≤ ${formatBDT(parsedPreviewTarget!)} (Save ${formatBDT(previewSavings)} · ${previewSavingsPct}%)`
                      : `Current price: ${formatBDT(currentPrice)} · Enter a lower threshold`}
                  </p>
                  <div className="flex items-center gap-2">
                    {activeAlert && editingActive && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingActive(false);
                          setError(null);
                          setTargetInput(String(activeAlert.targetPrice));
                          setEmailInput(activeAlert.email);
                        }}
                        className="min-h-[40px] px-3 py-2 rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#222222]"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={busy}
                      data-testid="price-alert-submit-btn"
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] text-xs font-display font-bold hover:bg-[#292929] dark:hover:bg-[#a6df00] disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {busy
                          ? 'Saving...'
                          : activeAlert
                          ? 'Update Price Alert'
                          : 'Set Price Alert'}
                      </span>
                    </button>
                  </div>
                </div>

                {error && (
                  <p
                    role="alert"
                    data-testid="price-alert-error"
                    className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#281010] border border-[#FECACA] dark:border-[#7F1D1D] rounded-md px-3 py-2"
                  >
                    {error}
                  </p>
                )}
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
