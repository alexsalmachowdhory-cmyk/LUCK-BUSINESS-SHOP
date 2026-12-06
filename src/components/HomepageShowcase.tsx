import React from 'react';
import {
  ArrowRight,
  Baby,
  Bot,
  Cpu,
  Flame,
  Gift,
  GraduationCap,
  Home,
  Laptop,
  Percent,
  Shirt,
  ShoppingBag,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import type { Product } from '../types/marketplace';
import { formatBDT, getEffectivePrice } from '../lib/formatters';
import { normalizeProductImages, ProductVisual } from './ProductVisual';
import type { AppView } from './StoreHeader';

interface HomepageShowcaseProps {
  products: Product[];
  onNavigate: (view: AppView) => void;
  onSelectCategory: (categoryId: string) => void;
  onSelectCollection: (collection: 'all' | 'offers' | 'new') => void;
  onSelectProduct: (product: Product) => void;
  onBuyNow: (product: Product) => void;
}

// Icon-only colorful category navigation tiles (zero fake product photos)
const POPULAR_CATEGORY_TILES = [
  {
    id: 'cat-toys-baby',
    label: 'খেলনা',
    icon: Baby,
    iconBg: 'from-amber-400 to-orange-500 text-white',
    cardBg: 'from-amber-50 via-orange-50/60 to-white border-amber-200 hover:border-orange-300',
  },
  {
    id: 'cat-electronics',
    label: 'ইলেকট্রনিক্স',
    icon: Cpu,
    iconBg: 'from-blue-600 to-indigo-600 text-white',
    cardBg: 'from-blue-50 via-sky-50/60 to-white border-blue-200 hover:border-blue-400',
  },
  {
    id: 'cat-fashion',
    label: 'পোশাক',
    icon: Shirt,
    iconBg: 'from-indigo-500 to-purple-600 text-white',
    cardBg: 'from-indigo-50 via-purple-50/60 to-white border-indigo-200 hover:border-indigo-400',
  },
  {
    id: 'cat-home-kitchen',
    label: 'হোম & কিচেন',
    icon: Home,
    iconBg: 'from-emerald-500 to-teal-600 text-white',
    cardBg: 'from-emerald-50 via-teal-50/60 to-white border-emerald-200 hover:border-emerald-400',
  },
  {
    id: 'cat-beauty',
    label: 'বিউটি',
    icon: Sparkles,
    iconBg: 'from-rose-500 to-pink-600 text-white',
    cardBg: 'from-rose-50 via-pink-50/60 to-white border-rose-200 hover:border-pink-400',
  },
  {
    id: 'cat-digital',
    label: 'ডিজিটাল',
    icon: Laptop,
    iconBg: 'from-cyan-500 to-blue-600 text-white',
    cardBg: 'from-cyan-50 via-sky-50/60 to-white border-cyan-200 hover:border-cyan-400',
  },
  {
    id: 'cat-sports',
    label: 'খেলাধুলা',
    icon: Trophy,
    iconBg: 'from-slate-800 to-blue-900 text-[#FACC15]',
    cardBg: 'from-slate-100 via-blue-50/60 to-white border-slate-200 hover:border-blue-300',
  },
  {
    id: 'cat-other',
    label: 'গিফট আইটেম',
    icon: Gift,
    iconBg: 'from-fuchsia-500 to-rose-500 text-white',
    cardBg: 'from-fuchsia-50 via-pink-50/60 to-white border-fuchsia-200 hover:border-fuchsia-400',
  },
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
  const realSubs = products.filter((p) => p.productType === 'ai_subscription').slice(0, 4);
  const offerProducts = products.filter((p) => p.isSpecialOffer || p.discountPrice);
  const realOfferPreviewImg = offerProducts
    .map((p) => normalizeProductImages(p.images)[0])
    .find(Boolean);

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 space-y-5 pb-8">
      {/* Row 1: Colorful Popular Categories (Left 8 cols) + AI Subscriptions (Right 4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Popular Categories Card */}
        <section className="lg:col-span-8 bg-white border border-blue-100 rounded-2xl p-4 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onSelectCategory('all');
                onNavigate('catalog');
              }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#0B2C6F] via-[#1545A5] to-[#1D63DC] text-white text-xs font-bold shadow-xs cursor-pointer"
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
            {POPULAR_CATEGORY_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => {
                    onSelectCategory(tile.id);
                    if (tile.id === 'cat-digital') onNavigate('digital');
                    else onNavigate('catalog');
                  }}
                  className={`group bg-gradient-to-b ${tile.cardBg} border rounded-xl px-2 py-3.5 flex flex-col items-center justify-center gap-2.5 transition-all hover:-translate-y-0.5 hover:shadow-md cursor-pointer`}
                >
                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${tile.iconBg} flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform`}
                  >
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <span className="text-[11px] font-bold text-[#061A3E] text-center leading-tight line-clamp-1">
                    {tile.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* AI Subscriptions Card */}
        <section className="lg:col-span-4 bg-white border border-blue-100 rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigate('subscriptions')}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#0B2C6F] via-[#1545A5] to-[#1D63DC] text-white text-xs font-bold shadow-xs cursor-pointer"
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

          {realSubs.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5">
              {realSubs.map((sub) => (
                <div
                  key={sub.id}
                  className="bg-gradient-to-b from-blue-50/70 to-white border border-blue-100 rounded-xl p-2.5 flex flex-col justify-between gap-2 hover:shadow-md transition-shadow"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(sub)}
                    className="aspect-[16/10] w-full rounded-lg overflow-hidden bg-slate-100 cursor-pointer"
                  >
                    <ProductVisual product={sub} className="w-full h-full" />
                  </button>
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold text-[#061A3E] line-clamp-1">
                      {sub.name}
                    </p>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-mono font-extrabold text-[#1D4ED8] tabular-nums">
                        {formatBDT(getEffectivePrice(sub.price, sub.discountPrice))}
                      </span>
                      <button
                        type="button"
                        onClick={() => onBuyNow(sub)}
                        className="px-2 py-0.5 rounded bg-gradient-to-r from-[#0B2C6F] to-[#1D63DC] text-white text-[10px] font-bold cursor-pointer"
                      >
                        Buy
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 rounded-xl bg-gradient-to-br from-[#0B2C6F] via-[#1D4ED8] to-[#7C3AED] text-white p-4 flex items-center justify-between gap-3">
              <div className="space-y-1.5">
                <p className="text-sm font-display font-extrabold text-[#FACC15]">
                  অফিসিয়াল AI সাবস্ক্রিপশন
                </p>
                <p className="text-[11px] text-blue-100 leading-relaxed">
                  নতুন সাবস্ক্রিপশন প্ল্যান যুক্ত হলে সরাসরি এখানে দেখাবে।
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('subscriptions')}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FACC15] hover:bg-[#FDE047] text-[#061A3E] text-[11px] font-extrabold cursor-pointer mt-1"
                >
                  <span>বিস্তারিত দেখুন</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <Bot className="w-6 h-6 text-[#FACC15]" aria-hidden="true" />
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Row 2: Online Courses (Left 6 cols) + Special Offer (3 cols) + Order Now Banner (3 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Online Courses Card */}
        <section className="lg:col-span-6 bg-white border border-blue-100 rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#0B2C6F] via-[#1545A5] to-[#1D63DC] text-white text-xs font-bold shadow-xs cursor-pointer"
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
                  className="bg-gradient-to-b from-blue-50/60 to-white border border-blue-100 rounded-xl overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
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
                        className="px-2 py-0.5 rounded bg-gradient-to-r from-[#08245B] to-[#1D63DC] text-white text-[10px] font-bold cursor-pointer"
                      >
                        Buy
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 rounded-xl bg-gradient-to-r from-[#061A3E] via-[#1D4ED8] to-[#06B6D4] text-white p-4 sm:p-5 flex items-center justify-between gap-4">
              <div className="space-y-1.5">
                <h3 className="text-base font-display font-extrabold text-[#FACC15]">
                  অনলাইন কোর্স প্ল্যাটফর্ম
                </h3>
                <p className="text-xs text-blue-100 leading-relaxed max-w-md">
                  অ্যাডমিন প্যানেল থেকে নতুন কোর্স প্রকাশিত হলে এখানে সরাসরি এনরোল করতে পারবেন।
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('courses')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FACC15] hover:bg-[#FDE047] text-[#061A3E] text-xs font-extrabold cursor-pointer mt-1"
                >
                  <span>কোর্স সেকশন দেখুন</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-white/15 border border-yellow-300/30 flex items-center justify-center shrink-0">
                <GraduationCap className="w-7 h-7 text-[#FACC15]" aria-hidden="true" />
              </div>
            </div>
          )}
        </section>

        {/* Special Offer Vibrant Promo Card (no fake smartwatch photo when no offer products exist) */}
        <button
          type="button"
          onClick={() => {
            onSelectCategory('all');
            onSelectCollection('offers');
            onNavigate('catalog');
          }}
          className="lg:col-span-3 rounded-2xl overflow-hidden bg-gradient-to-br from-[#FDE047] via-[#FB923C] to-[#EC4899] p-4 text-left flex flex-col justify-between shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer relative"
        >
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DC2626] text-white text-xs font-bold self-start shadow-xs">
            <Flame className="w-3.5 h-3.5 text-yellow-300" aria-hidden="true" />
            <span>স্পেশাল অফার</span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-3">
            <div>
              <p className="text-3xl font-display font-extrabold text-[#DC2626] drop-shadow-xs leading-none">
                OFFER
              </p>
              <p className="text-xs font-extrabold text-[#061A3E] mt-1">
                {offerProducts.length > 0
                  ? `${offerProducts.length}টি ডিসকাউন্ট পণ্য`
                  : 'বিশেষ ডিসকাউন্ট কালেকশন'}
              </p>
            </div>
            {realOfferPreviewImg ? (
              <img
                src={realOfferPreviewImg}
                alt="Special Offer Product"
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-xl object-cover border-2 border-white shadow-md shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#DC2626] to-[#B91C1C] border-2 border-white/90 shadow-md flex items-center justify-center text-[#FACC15] shrink-0">
                <Percent className="w-8 h-8" aria-hidden="true" />
              </div>
            )}
          </div>
        </button>

        {/* Order Today CTA Banner */}
        <div className="lg:col-span-3 rounded-2xl overflow-hidden bg-gradient-to-br from-[#061A3E] via-[#0B2C6F] to-[#2563EB] text-white p-5 flex flex-col justify-between shadow-sm">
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#FACC15] to-[#F59E0B] hover:from-[#FDE047] hover:to-[#FACC15] text-[#061A3E] text-xs font-extrabold cursor-pointer transition-all shadow-sm whitespace-nowrap"
            >
              <span>Shop Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div className="w-14 h-14 rounded-xl bg-white/15 border border-yellow-300/30 flex items-center justify-center text-[#FACC15] shrink-0">
              <ShoppingBag className="w-7 h-7" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
