import { Check, Navigation, PackageCheck, Truck, X } from 'lucide-react';
import type { Order } from '../types';
import { buildAccountOrderProgress } from '../utils/commerce';

interface OrderProgressBarProps {
  order: Order;
  justUpdated?: boolean;
}

function formatMilestoneDate(timestamp?: string): string | null {
  if (!timestamp) return null;
  const ms = Date.parse(timestamp);
  if (!Number.isFinite(ms)) return null;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Dhaka',
  }).format(new Date(ms));
}

function renderStageIcon(stepKey: string) {
  switch (stepKey) {
    case 'Processing':
      return <PackageCheck className="w-3.5 h-3.5" strokeWidth={2.25} aria-hidden="true" />;
    case 'Shipped':
      return <Truck className="w-3.5 h-3.5" strokeWidth={2.25} aria-hidden="true" />;
    case 'Out for Delivery':
      return <Navigation className="w-3.5 h-3.5" strokeWidth={2.25} aria-hidden="true" />;
    default:
      return <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />;
  }
}

export function OrderProgressBar({ order, justUpdated = false }: OrderProgressBarProps) {
  const plan = buildAccountOrderProgress(order);

  const trackFillClass = plan.isHalted
    ? 'bg-[#DC2626] dark:bg-[#F87171]'
    : 'bg-[#111111] dark:bg-[#B7F500]';

  const metaParts = [
    plan.preOrderStatus ? `Sourcing: ${plan.preOrderStatus}` : null,
    plan.courierSummary ?? null,
    plan.estimatedDeliveryPeriod ? `Est. ${plan.estimatedDeliveryPeriod}` : null,
  ].filter((part): part is string => Boolean(part));

  return (
    <section
      aria-label={`Order progress for ${order.orderNumber}`}
      data-testid={`order-progress-${order.orderNumber}`}
      className={`mt-3 pt-3 border-t border-[#F0F0F0] dark:border-[#242424] space-y-3 rounded-lg transition-colors duration-500 ${
        justUpdated ? 'bg-[#F7FEE7]/70 dark:bg-[#1B240C]/60 px-3 pb-3 -mx-3' : ''
      }`}
    >
      <div className="space-y-1 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
            {plan.isHalted ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {plan.haltedStatus}
                  {plan.haltedNote ? ` — ${plan.haltedNote}` : ''}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#111111] dark:text-[#F5F5F5]">
                <Truck
                  className="w-3.5 h-3.5 shrink-0 text-[#525252] dark:text-[#B7F500]"
                  aria-hidden="true"
                />
                <span>
                  Stage: {plan.currentStageLabel}
                  {plan.subStatusLabel ? ` (${plan.subStatusLabel})` : ''}
                </span>
              </span>
            )}

            {justUpdated && (
              <span
                data-testid={`order-live-updated-${order.orderNumber}`}
                className="font-mono-num text-[11px] font-bold text-[#3F6212] dark:text-[#B7F500]"
              >
                · Updated just now
              </span>
            )}
          </div>

          <span
            data-testid={`order-progress-pct-${order.orderNumber}`}
            className={`font-mono-num text-[11px] font-bold shrink-0 ${
              plan.isHalted
                ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
                : 'text-[#111111] dark:text-[#B7F500]'
            }`}
          >
            {plan.progressPct}%
          </span>
        </div>

        {metaParts.length > 0 && (
          <p className="font-mono-num text-[11px] text-[#525252] dark:text-[#A3A3A3]">
            {metaParts.join(' · ')}
          </p>
        )}
      </div>

      {/* Compact mobile linear progress bar */}
      <div
        className="sm:hidden h-1.5 w-full rounded-full bg-[#E5E5E5] dark:bg-[#2A2A2A] overflow-hidden"
        role="progressbar"
        aria-valuenow={plan.progressPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Order fulfillment ${plan.progressPct}%`}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${trackFillClass}`}
          style={{ width: `${plan.progressPct}%` }}
        />
      </div>

      {/* Responsive 4-step tracking progress bar */}
      <div className="relative">
        {/* Desktop horizontal connector track aligned between Step 1 center (12.5%) and Step 4 center (87.5%) */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute top-3.5 left-[12.5%] right-[12.5%] h-1 rounded-full bg-[#E5E5E5] dark:bg-[#2A2A2A] overflow-hidden"
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${trackFillClass}`}
            style={{ width: `${plan.connectorPct}%` }}
          />
        </div>

        <ol className="relative flex flex-col gap-2.5 sm:grid sm:grid-cols-4 sm:gap-2">
          {plan.steps.map((step, index) => {
            const isCompleted = step.state === 'completed';
            const isCurrent = step.state === 'current';
            const dateLabel = formatMilestoneDate(step.timestamp);

            const nodeClasses = isCompleted
              ? plan.isHalted
                ? 'bg-[#DC2626] dark:bg-[#F87171] text-white dark:text-[#111111] border border-[#DC2626] dark:border-[#F87171]'
                : 'bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] border border-[#111111] dark:border-[#B7F500]'
              : isCurrent
              ? 'bg-[#B7F500] text-[#111111] border-2 border-[#111111] dark:border-[#F5F5F5]'
              : 'bg-white dark:bg-[#1C1C1C] text-[#737373] dark:text-[#8A8A8A] border border-[#D4D4D4] dark:border-[#3A3A3A]';

            const labelClasses =
              isCompleted || isCurrent
                ? 'font-semibold text-[#111111] dark:text-[#F5F5F5]'
                : 'text-[#737373] dark:text-[#8A8A8A]';

            return (
              <li
                key={step.key}
                data-step-key={step.key}
                data-step-state={step.state}
                aria-current={isCurrent ? 'step' : undefined}
                className="flex items-center justify-between gap-2 sm:flex-col sm:items-center sm:justify-start sm:text-center"
              >
                <div className="flex items-center gap-2.5 sm:flex-col sm:items-center sm:gap-1.5 min-w-0">
                  <div className="relative flex items-center justify-center shrink-0">
                    {isCurrent && plan.isActiveLive && (
                      <span
                        aria-hidden="true"
                        className="absolute -inset-1 rounded-full border border-[#B7F500]/75 dark:border-[#B7F500]/65"
                      />
                    )}
                    <span
                      className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 font-mono-num text-[11px] font-bold transition-colors duration-300 ${nodeClasses}`}
                    >
                      {isCompleted ? (
                        <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
                      ) : isCurrent ? (
                        renderStageIcon(step.key)
                      ) : (
                        <span>{index + 1}</span>
                      )}
                    </span>
                  </div>
                  <span className={`text-xs leading-tight ${labelClasses}`}>{step.label}</span>
                </div>

                {dateLabel ? (
                  <span className="font-mono-num text-[10px] text-[#525252] dark:text-[#A3A3A3] shrink-0">
                    {dateLabel}
                  </span>
                ) : isCurrent ? (
                  <span className="font-mono-num text-[10px] font-semibold text-[#3F6212] dark:text-[#B7F500] shrink-0">
                    In Progress
                  </span>
                ) : (
                  <span className="hidden sm:inline font-mono-num text-[10px] text-[#A3A3A3] dark:text-[#666666]">
                    Pending
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
