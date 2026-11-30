import { useState } from 'react';
import { CheckCircle2, Mail, X } from 'lucide-react';
import type { NewsletterSubscriber } from '../utils/commerce';

export interface NewsletterSubmitFeedback {
  ok: true;
  alreadySubscribed: boolean;
  subscriber: NewsletterSubscriber;
}

export type NewsletterSubmitResponse =
  | NewsletterSubmitFeedback
  | { ok: false; error: string };

interface NewsletterSubscriptionProps {
  subscribers: NewsletterSubscriber[];
  onSubscribe: (email: string) => NewsletterSubmitResponse;
  onUnsubscribe: (email: string) => void;
}

export function NewsletterSubscription({
  subscribers,
  onSubscribe,
  onUnsubscribe,
}: NewsletterSubscriptionProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<NewsletterSubmitFeedback | null>(null);
  const [showList, setShowList] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const result = onSubscribe(email);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setFeedback({
      ok: true,
      alreadySubscribed: result.alreadySubscribed,
      subscriber: result.subscriber,
    });
    setEmail('');
  };

  const handleUnsubscribe = (targetEmail: string) => {
    onUnsubscribe(targetEmail);
    if (feedback?.subscriber.email === targetEmail) {
      setFeedback(null);
    }
  };

  return (
    <div
      data-testid="footer-newsletter-widget"
      data-subscriber-count={subscribers.length}
    >
      <h3 className="font-display text-sm font-semibold text-white mb-4">
        Restock &amp; Gear Updates
      </h3>
      <p className="text-xs text-white/70 mb-3 leading-relaxed">
        Receive restock alerts and buying guides. No spam.
      </p>

      <form onSubmit={handleSubmit} noValidate aria-label="Newsletter subscription" className="flex gap-2">
        <label htmlFor="footer-newsletter" className="sr-only">
          Email address for GoPlay updates
        </label>
        <div className="relative flex-1 min-w-0">
          <Mail
            className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="footer-newsletter"
            data-testid="footer-newsletter-input"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            placeholder="you@example.com"
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={error ? 'footer-newsletter-error' : undefined}
            className="w-full min-w-0 bg-[#292929] border border-white/15 rounded-md pl-8 pr-3 py-2 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#B7F500]"
          />
        </div>
        <button
          type="submit"
          data-testid="footer-newsletter-submit"
          className="px-4 py-2 rounded-md bg-[#B7F500] text-[#111111] text-xs font-bold hover:bg-[#a6df00] whitespace-nowrap shrink-0 transition-colors"
        >
          Join
        </button>
      </form>

      {error && (
        <p
          id="footer-newsletter-error"
          role="alert"
          data-testid="footer-newsletter-error"
          className="text-xs text-[#FCA5A5] mt-2"
        >
          {error}
        </p>
      )}

      {feedback && (
        <div
          role="status"
          data-testid="footer-newsletter-confirmation"
          className="mt-2.5 p-2.5 rounded-md bg-[#1C1C1C] border border-[#B7F500]/40 text-xs text-white/90 space-y-1.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-1.5 min-w-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#B7F500] shrink-0 mt-0.5" aria-hidden="true" />
              <span className="break-all">
                {feedback.alreadySubscribed
                  ? `Already subscribed: ${feedback.subscriber.email}`
                  : `Subscribed: ${feedback.subscriber.email}`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss subscription confirmation"
              className="text-white/50 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-3 pl-5 text-[11px]">
            <button
              type="button"
              onClick={() => handleUnsubscribe(feedback.subscriber.email)}
              className="text-white/65 hover:text-[#FCA5A5] underline underline-offset-2"
            >
              Unsubscribe
            </button>
          </div>
        </div>
      )}

      {subscribers.length > 0 && (
        <div className="mt-2.5">
          <button
            type="button"
            onClick={() => setShowList((v) => !v)}
            aria-expanded={showList}
            data-testid="footer-newsletter-toggle-list"
            className="text-[11px] text-white/65 hover:text-[#B7F500] underline underline-offset-2"
          >
            {subscribers.length === 1
              ? '1 email subscribed in this browser'
              : `${subscribers.length} emails subscribed in this browser`}
          </button>

          {showList && (
            <ul
              data-testid="footer-newsletter-list"
              className="mt-2 space-y-1 max-h-28 overflow-y-auto pr-1"
            >
              {subscribers.map((sub) => (
                <li
                  key={sub.id}
                  className="flex items-center justify-between gap-2 text-[11px] text-white/80 bg-[#1B1B1B] border border-white/10 rounded px-2 py-1"
                >
                  <span className="truncate">{sub.email}</span>
                  <button
                    type="button"
                    onClick={() => handleUnsubscribe(sub.email)}
                    aria-label={`Unsubscribe ${sub.email}`}
                    className="text-white/50 hover:text-[#FCA5A5] shrink-0"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
