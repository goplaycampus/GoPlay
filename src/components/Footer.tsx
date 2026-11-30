import type { StoreSettings } from '../types';
import type { NewsletterSubscriber } from '../utils/commerce';
import type { AppPage } from './Header';
import { BrandMark } from './BrandMark';
import {
  NewsletterSubscription,
  type NewsletterSubmitResponse,
} from './NewsletterSubscription';

interface FooterProps {
  onNavigate: (page: AppPage, opts?: { category?: string }) => void;
  settings: StoreSettings;
  newsletterSubscribers: NewsletterSubscriber[];
  onSubscribeNewsletter: (email: string) => NewsletterSubmitResponse;
  onUnsubscribeNewsletter: (email: string) => void;
}

export function Footer({
  onNavigate,
  settings,
  newsletterSubscribers,
  onSubscribeNewsletter,
  onUnsubscribeNewsletter,
}: FooterProps) {

  return (
    <footer className="bg-[#111111] dark:bg-[#090909] text-white border-t border-[#292929] dark:border-[#242424] print:hidden">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-4">
          <BrandMark variant="dark" size="md" />
          <p className="text-sm text-white/75 leading-relaxed">
            Gear Up. Get Out. Go Play. Bangladesh&apos;s multi-sport retail, pre-order, and custom gear sourcing store.
          </p>
          <p className="text-xs text-white/60">
            Support: {settings.supportEmail} · {settings.supportPhone}
          </p>
          <p className="text-xs text-white/75">
            Facebook Page:{' '}
            <a
              href="https://www.facebook.com/GoPlayBangladesh"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#B7F500] hover:underline underline-offset-4"
            >
              @GoPlayBangladesh
            </a>
          </p>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-white mb-4">Sports &amp; Services</h3>
          <ul className="space-y-2.5 text-sm text-white/75">
            <li>
              <button type="button" onClick={() => onNavigate('shop')} className="hover:text-[#B7F500]">
                Shop All Equipment
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('shop', { category: 'cricket' })}
                className="hover:text-[#B7F500]"
              >
                Cricket &amp; Football
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('shop', { category: 'badminton-tennis' })}
                className="hover:text-[#B7F500]"
              >
                Badminton, Tennis &amp; Fitness
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('request')} className="hover:text-[#B7F500]">
                Special Product Sourcing
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('preorder')} className="hover:text-[#B7F500]">
                Pre-Order Information
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('b2b')} className="hover:text-[#B7F500]">
                Clubs &amp; Institutional B2B
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-white mb-4">Customer Care &amp; Policies</h3>
          <ul className="space-y-2.5 text-sm text-white/75">
            <li>
              <button type="button" onClick={() => onNavigate('track')} className="hover:text-[#B7F500]">
                Order &amp; Request Tracking
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('help')} className="hover:text-[#B7F500]">
                Help Centre &amp; Buying Guides
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#B7F500]">
                About GoPlay
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('contact')} className="hover:text-[#B7F500]">
                Contact Us
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('policies')} className="hover:text-[#B7F500]">
                Shipping, Returns, Privacy &amp; Terms
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('admin')} className="hover:text-[#B7F500]">
                Operations Control Centre
              </button>
            </li>
          </ul>
        </div>

        <div>
          <NewsletterSubscription
            subscribers={newsletterSubscribers}
            onSubscribe={onSubscribeNewsletter}
            onUnsubscribe={onUnsubscribeNewsletter}
          />
          <p className="text-[11px] text-white/50 mt-4 leading-relaxed">
            Development MVP build: sample catalog listings, demo payment workflow (COD &amp; manual verification), and pending merchant gateway/courier integrations.
          </p>
        </div>
      </div>

      <div className="border-t border-[#292929] px-4 sm:px-6 py-5">
        <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/60">
          <p>© {new Date().getFullYear()} GoPlay Bangladesh (Working Brand Selection). All rights reserved.</p>
          <p>Currency: BDT (৳) · Serving Bangladesh Nationwide</p>
        </div>
      </div>
    </footer>
  );
}
