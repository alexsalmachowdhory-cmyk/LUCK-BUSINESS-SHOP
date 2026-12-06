import React, { useState } from 'react';
import {
  Baby,
  Bot,
  ChevronRight,
  Cpu,
  Dumbbell,
  FileArchive,
  GraduationCap,
  Headphones,
  Home,
  Package,
  ShieldCheck,
  Shirt,
  Sparkles,
  Truck,
  Wallet,
} from 'lucide-react';
import type { Category, PublicSettings } from '../types/marketplace';
import { sanitizeExternalUrl } from '../lib/formatters';
import { FacebookIcon, TelegramIcon, YouTubeIcon } from './SocialIcons';
import type { AppView } from './StoreHeader';

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Cpu,
  Baby,
  Shirt,
  Home,
  Sparkles,
  Dumbbell,
  FileArchive,
  GraduationCap,
  Bot,
  Package,
};

const BENGALI_CATEGORY_LABELS: Record<string, string> = {
  'cat-electronics': 'ইলেকট্রনিক্স & গ্যাজেট',
  'cat-toys-baby': 'খেলনা ও বেবি প্রোডাক্ট',
  'cat-fashion': 'কাপড় ও পোশাক',
  'cat-home-kitchen': 'হোম & কিচেন',
  'cat-beauty': 'গিফট ও পার্সোনাল কেয়ার',
  'cat-sports': 'ক্রীড়া ও আউটডোর',
  'cat-digital': 'ডিজিটাল পণ্য',
  'cat-courses': 'অনলাইন কোর্স',
  'cat-ai-subs': 'AI সাবস্ক্রিপশন',
  'cat-other': 'অন্যান্য পণ্য',
};

interface HeroBannerProps {
  settings: PublicSettings;
  categories: Category[];
  onNavigate: (view: AppView) => void;
  onSelectCategory: (categoryId: string) => void;
}

export function HeroBanner({
  settings,
  categories,
  onNavigate,
  onSelectCategory,
}: HeroBannerProps) {
  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const { heroBanner, socialLinks, deliveryPolicy } = settings;

  const whatsappHref = sanitizeExternalUrl(
    `https://wa.me/${settings.whatsappNumber.replace(/\D/g, '') || '8801871112798'}?text=${encodeURIComponent(
      `Hello ${settings.ownerName}, I need support from LUCK BUSINESS SHOP.`
    )}`
  );

  return (
    <section className="max-w-[1400px] mx-auto px-4 sm:px-6 pt-5 pb-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Column: 10-Category Sidebar */}
        <aside className="lg:col-span-3 xl:col-span-2 bg-white border border-slate-200/90 rounded-2xl p-2.5 shadow-xs flex flex-col justify-between">
          <ul className="divide-y divide-slate-100">
            {categories.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.iconName] || Package;
              const label = BENGALI_CATEGORY_LABELS[cat.id] || cat.name;
              return (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat.id);
                      if (cat.id === 'cat-ai-subs') onNavigate('subscriptions');
                      else if (cat.id === 'cat-courses') onNavigate('courses');
                      else if (cat.id === 'cat-digital') onNavigate('digital');
                      else onNavigate('catalog');
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#061A3E] hover:bg-blue-50 hover:text-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="w-4 h-4 text-[#1D63DC] shrink-0" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Center Column: Owner Promotional Banner + Clickable Social Pill Buttons */}
        <div className="lg:col-span-6 xl:col-span-7 flex flex-col">
          <div className="relative flex-1 rounded-2xl overflow-hidden border border-blue-900/20 bg-[#061A3E] shadow-md flex flex-col justify-between">
            <div className="relative flex-1">
              {!bannerImgFailed ? (
                <img
                  src={heroBanner.imageUrl}
                  alt="LUCK BUSINESS SHOP Promotional Banner featuring founder Akash Mahmud Shuvo"
                  referrerPolicy="no-referrer"
                  onError={() => setBannerImgFailed(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="min-h-[260px] w-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#061A3E] to-[#1D63DC] text-white">
                  <p className="text-3xl font-display font-extrabold text-[#FACC15]">
                    {settings.storeName}
                  </p>
                  <p className="text-base text-white mt-1">{settings.tagline}</p>
                </div>
              )}
            </div>

            {/* Interactive Social Media Action Strip Directly Inside Hero Banner */}
            <div className="bg-[#061A3E]/95 border-t border-white/15 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={sanitizeExternalUrl(socialLinks.facebook)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1877F2] hover:bg-[#1465D1] text-white text-xs font-bold shadow-xs transition-transform hover:-translate-y-0.5"
                >
                  <FacebookIcon className="w-3.5 h-3.5" />
                  <span>Facebook</span>
                </a>
                <a
                  href={sanitizeExternalUrl(socialLinks.telegram)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#229ED9] hover:bg-[#1B89BE] text-white text-xs font-bold shadow-xs transition-transform hover:-translate-y-0.5"
                >
                  <TelegramIcon className="w-3.5 h-3.5" />
                  <span>Telegram</span>
                </a>
                <a
                  href={sanitizeExternalUrl(socialLinks.youtube)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FF0000] hover:bg-[#DC0000] text-white text-xs font-bold shadow-xs transition-transform hover:-translate-y-0.5"
                >
                  <YouTubeIcon className="w-3.5 h-3.5" />
                  <span>YouTube</span>
                </a>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('catalog')}
                className="px-4 py-1.5 rounded-full bg-[#FACC15] hover:bg-[#EAB308] text-[#061A3E] text-xs font-extrabold cursor-pointer transition-colors"
              >
                Shop Now →
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: 4 Stacked Policy & Support Feature Cards */}
        <div className="lg:col-span-3 flex flex-col justify-between gap-3">
          <div className="flex-1 bg-gradient-to-br from-[#EAF2FF] to-[#F8FAFF] border border-[#CFE0FF] rounded-2xl p-4 shadow-xs flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#1D4ED8] to-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Truck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#061A3E]">ডেলিভারি চার্জ</p>
              <p className="text-lg font-mono font-extrabold text-[#1D4ED8] tabular-nums leading-tight">
                ৳{deliveryPolicy.outsideDhakaFee}
              </p>
              <p className="text-[11px] text-slate-600">(ঢাকার বাইরে)</p>
            </div>
          </div>

          <div className="flex-1 bg-gradient-to-br from-[#EAF2FF] to-[#F8FAFF] border border-[#CFE0FF] rounded-2xl p-4 shadow-xs flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#08245B] to-[#1D4ED8] text-[#FACC15] flex items-center justify-center shrink-0 shadow-xs">
              <Wallet className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#061A3E]">ক্যাশ অন ডেলিভারি</p>
              <p className="text-xs font-semibold text-slate-700 mt-0.5 tabular-nums">
                অগ্রিম ৳{deliveryPolicy.outsideDhakaFee} + COD ৳{deliveryPolicy.codFee}
              </p>
            </div>
          </div>

          <div className="flex-1 bg-gradient-to-br from-[#EAF2FF] to-[#F8FAFF] border border-[#CFE0FF] rounded-2xl p-4 shadow-xs flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0EA5E9] to-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-xs">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#061A3E]">নিরাপদ ও নির্ভরযোগ্য</p>
              <p className="text-xs text-slate-600 mt-0.5">শপিং অভিজ্ঞতা</p>
            </div>
          </div>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 bg-gradient-to-br from-[#ECFDF5] to-[#F0FDF4] hover:from-[#D1FAE5] hover:to-[#ECFDF5] border border-emerald-200 rounded-2xl p-4 shadow-xs flex items-center gap-3.5 transition-all hover:-translate-y-0.5"
          >
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#10B981] to-[#059669] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Headphones className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#061A3E]">২৪/৭ সাপোর্ট</p>
              <p className="text-xs text-emerald-700 font-semibold mt-0.5">সবসময় আপনার পাশে (WhatsApp)</p>
            </div>
          </a>
        </div>
      </div>
    </section>
  );
}
