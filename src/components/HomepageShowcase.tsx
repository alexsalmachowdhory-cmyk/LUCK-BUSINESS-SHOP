import React from 'react';
import {
  ArrowRight,
  Bot,
  Flame,
  Gift,
  GraduationCap,
  ShoppingBag,
  Sparkles,
  Star,
} from 'lucide-react';
import type { Product } from '../types/marketplace';
import { formatBDT, getEffectivePrice } from '../lib/formatters';
import {
  COURSE_DEFAULT_IMAGE,
  ProductVisual,
} from './ProductVisual';
import type { AppView } from './StoreHeader';

interface HomepageShowcaseProps {
  products: Product[];
  onNavigate: (view: AppView) => void;
  onSelectCategory: (categoryId: string) => void;
  onSelectCollection: (collection: 'all' | 'offers' | 'new') => void;
  onSelectProduct: (product: Product) => void;
  onBuyNow: (product: Product) => void;
}

const POPULAR_CATEGORY_TILES = [
  {
    id: 'cat-toys-baby',
    label: 'খেলনা',
    image: '/src/assets/images/product_baby_wooden_toys_1796535217692.jpg',
  },
  {
    id: 'cat-electronics',
    label: 'ইলেকট্রনিক্স',
    image: '/src/assets/images/product_wireless_anc_headphones_1796535218929.jpg',
  },
  {
    id: 'cat-fashion',
    label: 'পোশাক',
    image: '/src/assets/images/product_mens_linen_shirt_1796535217117.jpg',
  },
  {
    id: 'cat-home-kitchen',
    label: 'হোম & কিচেন',
    image: '/src/assets/images/product_espresso_kitchen_kettle_1796535218975.jpg',
  },
  {
    id: 'cat-beauty',
    label: 'বিউটি প্রোডাক্ট',
    image: '/src/assets/images/product_botanical_skincare_set_1796535218457.jpg',
  },
  {
    id: 'cat-digital',
    label: 'ডিজিটাল ও ল্যাপটপ',
    image: '/src/assets/images/digital_bundle_preview_1796536180926.jpg',
  },
  {
    id: 'cat-sports',
    label: 'খেলাধুলা',
    image: '',
  },
  {
    id: 'cat-other',
    label: 'গিফট আইটেম',
    image: '',
  },
];

const AI_SHOWCASE_SLOTS = [
  { key: 'chatgpt', name: 'ChatGPT', tag: 'Official Plan', color: 'text-[#10A37F]', bg: 'bg-emerald-50' },
  { key: 'grok', name: 'Grok', tag: 'Official Plan', color: 'text-slate-900', bg: 'bg-slate-100' },
  { key: 'gemini', name: 'Gemini', tag: 'Official Plan', color: 'text-[#2563EB]', bg: 'bg-blue-50' },
  { key: 'claude', name: 'Claude', tag: 'Official Plan', color: 'text-[#D97706]', bg: 'bg-amber-50' },
];

const COURSE_CATEGORY_SHOWCASE = [
  { title: 'ওয়েব ডেভেলপমেন্ট', image: '/src/assets/images/ai_workspace_banner_1796536181088.jpg' },
  { title: 'ডিজিটাল মার্কেটিং', image: '/src/assets/images/digital_bundle_preview_1796536180926.jpg' },
  { title: 'গ্রাফিক ও এনিমেশন', image: COURSE_DEFAULT_IMAGE },
  { title: 'ফ্রিল্যান্সিং কোর্স', image: '/src/assets/images/product_wireless_anc_headphones_1796535218929.jpg' },
];

export function HomepageShowcase({
  products,
  onNavigate,
  onSelectCategory,
  onSelectCollection,
  onSelectProduct,
  onBuyNow,
}: HomepageShowcaseProps) {
  const realCourses = products.filter((p) => p.productType === 'online_course').slice(0, 4);
  const realSubs = products.filter((p) => p.productType === 'ai_subscription');

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 space-y-5 pb-8">
      {/* Row 1: Popular Categories (Left 8 cols) + AI Subscriptions (Right 4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Popular Categories Card */}
        <section className="lg:col-span-8 bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onSelectCategory('all');
                onNavigate('catalog');
              }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#0B2C6F] to-[#1D63DC] text-white text-xs font-bold cursor-pointer"
            >
              <Star className="w-3.5 h-3.5 text-[#FACC15] fill-[#FACC15]" aria-hidden="true" />
              <span>জনপ্রিয় ক্যাটাগরি</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectCategory('all');
                onNavigate('catalog');
              }}
              className="text-xs font-bold text-[#1D4ED8] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>সব দেখুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2.5">
            {POPULAR_CATEGORY_TILES.map((tile) => (
              <button
                key={tile.id}
                type="button"
                onClick={() => {
                  onSelectCategory(tile.id);
                  if (tile.id === 'cat-digital') onNavigate('digital');
                  else onNavigate('catalog');
                }}
                className="group bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200/80 hover:border-blue-300 rounded-xl p-2 flex flex-col items-center gap-2 transition-all cursor-pointer"
              >
                <div className="w-full aspect-square rounded-lg bg-white overflow-hidden border border-slate-100 flex items-center justify-center">
                  {tile.image ? (
                    <img
                      src={tile.image}
                      alt={tile.label}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  ) : tile.id === 'cat-sports' ? (
                    <div className="w-11 h-11 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs">
                      ⚽
                    </div>
                  ) : (
                    <Gift className="w-8 h-8 text-rose-500" aria-hidden="true" />
                  )}
                </div>
                <span className="text-[11px] font-bold text-[#061A3E] text-center leading-tight line-clamp-1">
                  {tile.label}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* AI Subscriptions Card */}
        <section className="lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigate('subscriptions')}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#0B2C6F] to-[#1D63DC] text-white text-xs font-bold cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
              <span>AI সাবস্ক্রিপশন</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('subscriptions')}
              className="text-xs font-bold text-[#1D4ED8] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>সব দেখুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {AI_SHOWCASE_SLOTS.map((slot) => {
              const matched = realSubs.find((p) =>
                (p.serviceName || p.name).toLowerCase().includes(slot.key)
              );
              const matchedPrice = matched
                ? formatBDT(getEffectivePrice(matched.price, matched.discountPrice))
                : 'প্ল্যান দেখুন';

              return (
                <button
                  key={slot.key}
                  type="button"
                  onClick={() =>
                    matched ? onSelectProduct(matched) : onNavigate('subscriptions')
                  }
                  className="bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200/80 hover:border-blue-300 rounded-xl p-2.5 flex flex-col items-center justify-between gap-2 text-center transition-all cursor-pointer"
                >
                  <div
                    className={`w-11 h-11 rounded-xl ${slot.bg} ${slot.color} flex items-center justify-center font-display font-extrabold text-base`}
                  >
                    <Sparkles className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-display font-bold text-[#061A3E]">{slot.name}</p>
                    <p className="text-[11px] font-mono text-slate-600 tabular-nums mt-0.5">
                      {matchedPrice}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Row 2: Online Courses (Left 6 cols) + Special Offer 50% OFF (3 cols) + Order Now Banner (3 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Online Courses Card */}
        <section className="lg:col-span-6 bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#0B2C6F] to-[#1D63DC] text-white text-xs font-bold cursor-pointer"
            >
              <GraduationCap className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
              <span>অনলাইন কোর্স</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="text-xs font-bold text-[#1D4ED8] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>সব দেখুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {realCourses.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {realCourses.map((course) => (
                <div
                  key={course.id}
                  className="bg-[#F8FAFC] border border-slate-200/80 rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(course)}
                    className="aspect-[16/10] w-full bg-slate-100 overflow-hidden cursor-pointer"
                  >
                    <ProductVisual product={course} className="w-full h-full" />
                  </button>
                  <div className="p-2 space-y-1.5">
                    <p className="text-[11px] font-bold text-[#061A3E] line-clamp-1">
                      {course.name}
                    </p>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-mono font-bold text-[#1D4ED8] tabular-nums">
                        {formatBDT(getEffectivePrice(course.price, course.discountPrice))}
                      </span>
                      <button
                        type="button"
                        onClick={() => onBuyNow(course)}
                        className="px-2 py-0.5 rounded bg-[#08245B] text-white text-[10px] font-bold cursor-pointer"
                      >
                        Buy
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {COURSE_CATEGORY_SHOWCASE.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => onNavigate('courses')}
                  className="group bg-[#F8FAFC] hover:bg-blue-50 border border-slate-200/80 rounded-xl overflow-hidden text-left transition-colors cursor-pointer"
                >
                  <div className="aspect-[16/10] w-full bg-slate-100 overflow-hidden">
                    <img
                      src={item.image}
                      alt={item.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  </div>
                  <div className="p-2">
                    <p className="text-[11px] font-bold text-[#061A3E] line-clamp-1">
                      {item.title}
                    </p>
                    <p className="text-[11px] font-semibold text-[#1D4ED8] mt-0.5">
                      কোর্স দেখুন →
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Special Offer Promo Card */}
        <button
          type="button"
          onClick={() => {
            onSelectCategory('all');
            onSelectCollection('offers');
            onNavigate('catalog');
          }}
          className="lg:col-span-3 rounded-2xl overflow-hidden bg-gradient-to-br from-[#FDE047] via-[#F59E0B] to-[#EC4899] p-4 text-left flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow cursor-pointer relative"
        >
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DC2626] text-white text-xs font-bold self-start">
            <Flame className="w-3.5 h-3.5 text-yellow-300" aria-hidden="true" />
            <span>স্পেশাল অফার</span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2">
            <div>
              <p className="text-3xl font-display font-extrabold text-[#DC2626] leading-none">
                OFFER
              </p>
              <p className="text-xs font-bold text-[#061A3E] mt-1">
                বিশেষ ডিসকাউন্ট কালেকশন
              </p>
            </div>
            <img
              src="/src/assets/images/product_smartwatch_pro_1796535219635.jpg"
              alt="Special Offer Gadgets"
              referrerPolicy="no-referrer"
              className="w-24 h-20 rounded-xl object-cover border-2 border-white/70 shadow-sm shrink-0"
            />
          </div>
        </button>

        {/* Order Today CTA Banner */}
        <div className="lg:col-span-3 rounded-2xl overflow-hidden bg-gradient-to-br from-[#061A3E] via-[#0B2C6F] to-[#1D63DC] text-white p-5 flex flex-col justify-between shadow-xs">
          <div className="space-y-1.5">
            <h3 className="text-lg font-display font-extrabold text-[#FACC15]">
              আজই অর্ডার করুন!
            </h3>
            <p className="text-xs text-blue-100 leading-relaxed">
              আপনার পছন্দের পণ্য এখন আরও সহজে ও দ্রুত
            </p>
          </div>

          <div className="flex items-end justify-between gap-3 pt-3">
            <button
              type="button"
              onClick={() => {
                onSelectCategory('all');
                onSelectCollection('all');
                onNavigate('catalog');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FACC15] hover:bg-[#EAB308] text-[#061A3E] text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>Shop Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div className="w-14 h-14 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-[#FACC15] shrink-0">
              <ShoppingBag className="w-7 h-7" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
