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
  Trophy,
} from 'lucide-react';
import type { Product } from '../types/marketplace';
import { formatBDT, getEffectivePrice } from '../lib/formatters';
import aiWorkspaceBannerImg from '../assets/images/ai_workspace_banner_1796536181088.jpg';
import digitalBundlePreviewImg from '../assets/images/digital_bundle_preview_1796536180926.jpg';
import productBabyWoodenToysImg from '../assets/images/product_baby_wooden_toys_1796535217692.jpg';
import productBotanicalSkincareImg from '../assets/images/product_botanical_skincare_set_1796535218457.jpg';
import productEspressoKettleImg from '../assets/images/product_espresso_kitchen_kettle_1796535218975.jpg';
import productMensLinenShirtImg from '../assets/images/product_mens_linen_shirt_1796535217117.jpg';
import productSmartwatchProImg from '../assets/images/product_smartwatch_pro_1796535219635.jpg';
import productAncHeadphonesImg from '../assets/images/product_wireless_anc_headphones_1796535218929.jpg';
import {
  COURSE_DEFAULT_IMAGE,
  normalizeProductImages,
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

// Visual category navigation tiles (matching the colorful homepage layout without fake demo products)
const POPULAR_CATEGORY_TILES = [
  {
    id: 'cat-toys-baby',
    label: 'খেলনা',
    image: productBabyWoodenToysImg,
    ring: 'from-amber-100 to-orange-50 border-amber-200',
  },
  {
    id: 'cat-electronics',
    label: 'ইলেকট্রনিক্স',
    image: productAncHeadphonesImg,
    ring: 'from-blue-100 to-sky-50 border-blue-200',
  },
  {
    id: 'cat-fashion',
    label: 'পোশাক',
    image: productMensLinenShirtImg,
    ring: 'from-indigo-100 to-blue-50 border-indigo-200',
  },
  {
    id: 'cat-home-kitchen',
    label: 'হোম & কিচেন',
    image: productEspressoKettleImg,
    ring: 'from-emerald-100 to-teal-50 border-emerald-200',
  },
  {
    id: 'cat-beauty',
    label: 'বিউটি প্রোডাক্ট',
    image: productBotanicalSkincareImg,
    ring: 'from-rose-100 to-pink-50 border-rose-200',
  },
  {
    id: 'cat-digital',
    label: 'ডিজিটাল ও ল্যাপটপ',
    image: digitalBundlePreviewImg,
    ring: 'from-cyan-100 to-blue-50 border-cyan-200',
  },
  {
    id: 'cat-sports',
    label: 'খেলাধুলা',
    image: '',
    ring: 'from-slate-100 to-blue-50 border-slate-200',
  },
  {
    id: 'cat-other',
    label: 'গিফট আইটেম',
    image: '',
    ring: 'from-pink-100 to-rose-50 border-pink-200',
  },
];

const AI_BRAND_TILES = [
  {
    key: 'chatgpt',
    name: 'ChatGPT',
    badge: 'from-[#10A37F] to-[#059669]',
    cardBg: 'from-emerald-50 to-teal-50/70 border-emerald-200/80',
  },
  {
    key: 'grok',
    name: 'Grok',
    badge: 'from-slate-900 to-slate-700',
    cardBg: 'from-slate-100 to-slate-50 border-slate-200',
  },
  {
    key: 'gemini',
    name: 'Gemini',
    badge: 'from-[#2563EB] via-[#6366F1] to-[#EC4899]',
    cardBg: 'from-blue-50 to-indigo-50/70 border-blue-200/80',
  },
  {
    key: 'claude',
    name: 'Claude',
    badge: 'from-[#EA580C] to-[#F59E0B]',
    cardBg: 'from-amber-50 to-orange-50/70 border-amber-200/80',
  },
];

const COURSE_TRACK_TILES = [
  {
    title: 'ওয়েব ডেভেলপমেন্ট',
    image: aiWorkspaceBannerImg,
    accent: 'from-blue-600 to-indigo-600',
  },
  {
    title: 'ডিজিটাল মার্কেটিং',
    image: digitalBundlePreviewImg,
    accent: 'from-cyan-600 to-blue-600',
  },
  {
    title: 'গ্রাফিক ও এনিমেশন',
    image: COURSE_DEFAULT_IMAGE,
    accent: 'from-violet-600 to-purple-600',
  },
  {
    title: 'ফ্রিল্যান্সিং কোর্স',
    image: productAncHeadphonesImg,
    accent: 'from-emerald-600 to-teal-600',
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
  const realSubs = products.filter((p) => p.productType === 'ai_subscription');
  const offerProducts = products.filter((p) => p.isSpecialOffer || p.discountPrice);
  const offerPreviewImg =
    offerProducts.map((p) => normalizeProductImages(p.images)[0]).find(Boolean) ||
    productSmartwatchProImg;

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 space-y-5 pb-8">
      {/* Row 1: Popular Categories (Left 8 cols) + AI Subscriptions (Right 4 cols) */}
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
            {POPULAR_CATEGORY_TILES.map((tile) => (
              <button
                key={tile.id}
                type="button"
                onClick={() => {
                  onSelectCategory(tile.id);
                  if (tile.id === 'cat-digital') onNavigate('digital');
                  else onNavigate('catalog');
                }}
                className={`group bg-gradient-to-b ${tile.ring} border rounded-xl p-2 flex flex-col items-center gap-2 transition-all hover:-translate-y-0.5 hover:shadow-md cursor-pointer`}
              >
                <div className="w-full aspect-square rounded-lg bg-white overflow-hidden border border-white shadow-xs flex items-center justify-center">
                  {tile.image ? (
                    <img
                      src={tile.image}
                      alt={tile.label}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  ) : tile.id === 'cat-sports' ? (
                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-slate-900 to-blue-900 text-yellow-300 flex items-center justify-center shadow-xs">
                      <Trophy className="w-5 h-5" aria-hidden="true" />
                    </div>
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center shadow-xs">
                      <Gift className="w-5 h-5" aria-hidden="true" />
                    </div>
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
        <section className="lg:col-span-4 bg-white border border-blue-100 rounded-2xl p-4 shadow-sm space-y-4">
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

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {AI_BRAND_TILES.map((brand) => {
              const matched = realSubs.find((p) =>
                (p.serviceName || p.name).toLowerCase().includes(brand.key)
              );
              const priceLabel = matched
                ? formatBDT(getEffectivePrice(matched.price, matched.discountPrice))
                : 'দেখুন →';

              return (
                <button
                  key={brand.key}
                  type="button"
                  onClick={() =>
                    matched ? onSelectProduct(matched) : onNavigate('subscriptions')
                  }
                  className={`group bg-gradient-to-b ${brand.cardBg} border rounded-xl p-2.5 flex flex-col items-center justify-between gap-2 text-center transition-all hover:-translate-y-0.5 hover:shadow-md cursor-pointer`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl bg-gradient-to-br ${brand.badge} text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform`}
                  >
                    <Sparkles className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-display font-extrabold text-[#061A3E]">
                      {brand.name}
                    </p>
                    <p className="text-[11px] font-bold text-[#1D4ED8] tabular-nums mt-0.5">
                      {priceLabel}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Row 2: Online Courses (Left 6 cols) + Special Offer (3 cols) + Order Now Banner (3 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Online Courses Card */}
        <section className="lg:col-span-6 bg-white border border-blue-100 rounded-2xl p-4 shadow-sm space-y-4 flex flex-col justify-between">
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
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {COURSE_TRACK_TILES.map((track) => (
                <button
                  key={track.title}
                  type="button"
                  onClick={() => onNavigate('courses')}
                  className="group bg-gradient-to-b from-blue-50/70 to-white hover:from-blue-100/70 border border-blue-100 hover:border-blue-300 rounded-xl overflow-hidden text-left transition-all hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
                >
                  <div className="aspect-[16/10] w-full bg-slate-100 overflow-hidden relative">
                    <img
                      src={track.image}
                      alt={track.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    <span
                      className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-gradient-to-r ${track.accent} text-white text-[9px] font-bold shadow-xs`}
                    >
                      Course Track
                    </span>
                  </div>
                  <div className="p-2">
                    <p className="text-[11px] font-bold text-[#061A3E] line-clamp-1">
                      {track.title}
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

        {/* Special Offer Vibrant Promo Card */}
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

          <div className="flex items-center justify-between gap-2 pt-2">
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
            <img
              src={offerPreviewImg}
              alt="Special Offer"
              referrerPolicy="no-referrer"
              className="w-24 h-20 rounded-xl object-cover border-2 border-white shadow-md shrink-0"
            />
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
