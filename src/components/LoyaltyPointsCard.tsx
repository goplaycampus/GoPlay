import { useEffect, useState } from 'react';
import { ArrowRight, Award, CheckCircle2, X } from 'lucide-react';
import type { LoyaltySummary } from '../types';
import { formatBDT } from '../utils/commerce';

interface LoyaltyPointsCardProps {
  summary: LoyaltySummary;
  pendingRedeemPoints: number | null;
  cartCount: number;
  onRedeemAtCheckout: (points: number) => void;
  onClearQueuedRedemption: () => void;
  onNavigateToCheckout: () => void;
  onNavigateToShop: () => void;
}

const DATE_FMT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'Asia/Dhaka',
});

function formatShortDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return DATE_FMT.format(new Date(ms));
}

export function LoyaltyPointsCard({
  summary,
  pendingRedeemPoints,
  cartCount,
  onRedeemAtCheckout,
  onClearQueuedRedemption,
  onNavigateToCheckout,
  onNavigateToShop,
}: LoyaltyPointsCardProps) {
  const [pointsInput, setPointsInput] = useState<string>(() =>
    summary.availablePoints > 0 ? String(summary.availablePoints) : '0'
  );
  const [inputError, setInputError] = useState<string | null>(null);

  useEffect(() => {
    if (summary.availablePoints <= 0) {
      setPointsInput('0');
      return;
    }
    setPointsInput((prev) => {
      const parsed = Math.floor(Number(prev));
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > summary.availablePoints) {
        return String(summary.availablePoints);
      }
      return prev;
    });
  }, [summary.availablePoints]);

  const handleRedeemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInputError(null);
    if (summary.availablePoints <= 0) {
      setInputError('No loyalty points available to redeem yet.');
      return;
    }
    const parsed = Math.floor(Number(pointsInput));
    if (!Number.isFinite(parsed) || parsed < 1) {
      setInputError('Enter at least 1 point to redeem.');
      return;
    }
    if (parsed > summary.availablePoints) {
      setInputError(`You can redeem up to ${summary.availablePoints} available points.`);
      return;
    }
    onRedeemAtCheckout(parsed);
  };

  const hasQueued = Boolean(pendingRedeemPoints && pendingRedeemPoints > 0 && summary.availablePoints > 0);
  const effectiveQueued = hasQueued
    ? Math.min(pendingRedeemPoints ?? 0, summary.availablePoints)
    : 0;

  return (
    <section
      aria-labelledby="loyalty-points-heading"
      data-testid="loyalty-points-tracker"
      className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-xl p-6 bg-white dark:bg-[#151515] space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2
            id="loyalty-points-heading"
            className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5] flex items-center gap-2"
          >
            <Award className="w-5 h-5 text-[#111111] dark:text-[#B7F500]" aria-hidden="true" />
            <span>Loyalty Points</span>
          </h2>
          <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
            Earn 1 pt per {formatBDT(summary.bdtPerPointEarned)} spent · Redeem 1 pt ={' '}
            {formatBDT(summary.bdtPerPointRedeemed)} checkout discount
          </p>
        </div>

        {summary.availablePoints > 0 ? (
          <form onSubmit={handleRedeemSubmit} className="flex flex-wrap items-center gap-2">
            <label htmlFor="loyalty-redeem-input" className="sr-only">
              Points to redeem at checkout
            </label>
            <input
              id="loyalty-redeem-input"
              data-testid="loyalty-redeem-input"
              type="number"
              min={1}
              max={summary.availablePoints}
              step={1}
              value={pointsInput}
              onChange={(e) => {
                setPointsInput(e.target.value);
                if (inputError) setInputError(null);
              }}
              className="w-24 border border-[#D4D4D4] dark:border-[#3A3A3A] rounded-md px-2.5 py-2 text-xs font-mono-num font-bold bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] focus:outline-none focus:border-[#111111] dark:focus:border-[#B7F500]"
            />
            <button
              type="submit"
              data-testid="loyalty-redeem-btn"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#B7F500] text-[#111111] text-xs font-display font-bold hover:bg-[#a6df00] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Redeem for Checkout</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={onNavigateToShop}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] hover:border-[#111111] dark:hover:border-[#B7F500] whitespace-nowrap shrink-0"
          >
            <span>Shop Gear to Earn</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {inputError && (
        <p role="alert" className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
          {inputError}
        </p>
      )}

      {hasQueued && (
        <div
          data-testid="loyalty-queued-banner"
          className="p-3.5 rounded-lg bg-[#FAFAFA] dark:bg-[#1B1B1B] border border-[#166534]/35 dark:border-[#B7F500]/40 flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2 text-[#111111] dark:text-[#F5F5F5]">
            <CheckCircle2 className="w-4 h-4 text-[#166534] dark:text-[#B7F500] shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-mono-num">{effectiveQueued} pts</strong> (
              <strong className="font-mono-num">{formatBDT(effectiveQueued * summary.bdtPerPointRedeemed)}</strong>{' '}
              discount) ready to apply at checkout.
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            {cartCount > 0 ? (
              <button
                type="button"
                onClick={onNavigateToCheckout}
                className="px-3 py-1.5 rounded bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] font-semibold whitespace-nowrap shrink-0"
              >
                Go to Checkout
              </button>
            ) : (
              <button
                type="button"
                onClick={onNavigateToShop}
                className="px-3 py-1.5 rounded bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] font-semibold whitespace-nowrap shrink-0"
              >
                Browse Gear
              </button>
            )}
            <button
              type="button"
              data-testid="loyalty-clear-queue-btn"
              onClick={onClearQueuedRedemption}
              aria-label="Cancel queued loyalty redemption"
              className="inline-flex items-center gap-1 text-[#525252] dark:text-[#A3A3A3] hover:text-[#111111] dark:hover:text-white whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      )}

      {/* 3-Column Metrics Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E5E5] dark:divide-[#2A2A2A] border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-[#FAFAFA] dark:bg-[#191919]">
        <div className="p-4 space-y-1">
          <p className="text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">Available Balance</p>
          <p
            data-testid="loyalty-available-points"
            className="font-mono-num text-2xl font-extrabold text-[#111111] dark:text-[#B7F500]"
          >
            {summary.availablePoints.toLocaleString('en-US')} pts
          </p>
          <p className="font-mono-num text-xs text-[#166534] dark:text-[#4ADE80] font-semibold">
            Worth {formatBDT(summary.availableDiscountBdt)} off
          </p>
        </div>

        <div className="p-4 space-y-1">
          <p className="text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">Lifetime Earned</p>
          <p
            data-testid="loyalty-total-earned"
            className="font-mono-num text-2xl font-extrabold text-[#111111] dark:text-[#F5F5F5]"
          >
            {summary.totalEarned.toLocaleString('en-US')} pts
          </p>
          <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
            {summary.tier} Tier
          </p>
        </div>

        <div className="p-4 space-y-1">
          <p className="text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">Points Redeemed</p>
          <p
            data-testid="loyalty-total-redeemed"
            className="font-mono-num text-2xl font-extrabold text-[#111111] dark:text-[#F5F5F5]"
          >
            {summary.totalRedeemed.toLocaleString('en-US')} pts
          </p>
          <p className="font-mono-num text-xs text-[#525252] dark:text-[#A3A3A3]">
            {formatBDT(summary.totalRedeemed * summary.bdtPerPointRedeemed)} saved
          </p>
        </div>
      </div>

      {/* Tier Progress */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#111111] dark:text-[#F5F5F5]">
            {summary.tier}
            {summary.nextTier ? (
              <span className="font-normal text-[#525252] dark:text-[#A3A3A3]">
                {' '}
                · <span className="font-mono-num">{summary.pointsToNextTier}</span> pts to {summary.nextTier}
              </span>
            ) : (
              <span className="font-normal text-[#166534] dark:text-[#4ADE80]"> · Top Loyalty Tier</span>
            )}
          </span>
          <span className="font-mono-num text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
            {summary.tierProgressPct}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Loyalty tier progress"
          aria-valuenow={summary.tierProgressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="w-full h-1.5 rounded-full bg-[#E5E5E5] dark:bg-[#2A2A2A] overflow-hidden"
        >
          <div
            className="h-full bg-[#B7F500] transition-all duration-300"
            style={{ width: `${summary.tierProgressPct}%` }}
          />
        </div>
      </div>

      {/* Per-Order Points Ledger */}
      <div className="pt-2 border-t border-[#E5E5E5] dark:border-[#2A2A2A] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">
            Points Earned Per Order ({summary.perOrder.length})
          </h3>
          <span className="text-[11px] text-[#525252] dark:text-[#A3A3A3]">
            Cancelled or refunded orders earn 0 pts
          </span>
        </div>

        {summary.perOrder.length === 0 ? (
          <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
            Place your first order to earn loyalty points automatically on every purchase.
          </p>
        ) : (
          <div
            data-testid="loyalty-order-breakdown"
            className="divide-y divide-[#E5E5E5] dark:divide-[#2A2A2A] border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg px-4"
          >
            {summary.perOrder.map((entry) => (
              <div
                key={entry.orderId}
                data-testid={`loyalty-order-row-${entry.orderNumber}`}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-mono-num font-bold text-[#111111] dark:text-[#F5F5F5]">
                    {entry.orderNumber}
                    <span className="font-sans font-normal text-[#525252] dark:text-[#A3A3A3]">
                      {' '}
                      · {formatShortDate(entry.createdAt)} · {entry.status}
                    </span>
                  </p>
                  <p className="text-[11px] text-[#525252] dark:text-[#A3A3A3] font-mono-num">
                    Eligible spend: {formatBDT(entry.eligibleSpend)} · Order total: {formatBDT(entry.totalAmount)}
                  </p>
                </div>

                <div className="text-right shrink-0 space-y-0.5">
                  {entry.isVoided ? (
                    <p className="font-mono-num font-semibold text-[#737373] dark:text-[#8A8A8A]">
                      0 pts ({entry.status})
                    </p>
                  ) : (
                    <p className="font-mono-num font-bold text-[#166534] dark:text-[#4ADE80]">
                      +{entry.pointsEarned.toLocaleString('en-US')} pts
                    </p>
                  )}
                  {entry.pointsRedeemed > 0 && !entry.isVoided && (
                    <p className="font-mono-num text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                      −{entry.pointsRedeemed.toLocaleString('en-US')} pts redeemed (−
                      {formatBDT(entry.loyaltyDiscountAmount)})
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
