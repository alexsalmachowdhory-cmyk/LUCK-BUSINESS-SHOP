import React from 'react';
import {
  CheckCircle2,
  Clock,
  Globe,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
  ShoppingCart,
  User,
  Zap,
} from 'lucide-react';
import type { Product, PublicSettings } from '../types/marketplace';
import {
  formatBDT,
  getDiscountPercent,
  getEffectivePrice,
  sanitizeExternalUrl,
} from '../lib/formatters';
import {
  AI_DEFAULT_IMAGE,
  COURSE_DEFAULT_IMAGE,
  DIGITAL_DEFAULT_IMAGE,
  ProductVisual,
} from './ProductVisual';
import { SocialButtonsBar } from './SocialIcons';

interface SpecializedStoreProps {
  products: Product[];
  settings: PublicSettings;
  onSelectProduct: (p: Product) => void;
  onAddToCart: (p: Product) => void;
  onBuyNow: (p: Product) => void;
}

export function AISubscriptionsView({
  products,
  settings,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
}: SpecializedStoreProps) {
  const subs = products.filter((p) => p.productType === 'ai_subscription');
  const whatsappUrl = sanitizeExternalUrl(
    `https://wa.me/${settings.whatsappNumber.replace(/\D/g, '') || '8801871112798'}?text=${encodeURIComponent(
      'Hello, I would like to inquire about AI Subscription plans.'
    )}`
  );

  return (
    <section className="max-w-[1400px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-[#061224] text-white">
        <img
          src={AI_DEFAULT_IMAGE}
          alt="Authorized AI Subscriptions Workspace"
          referrerPolicy="no-referrer"
          className="w-full h-56 sm:h-64 object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#061224]/95 via-[#0B1E3D]/80 to-transparent p-6 sm:p-10 flex flex-col justify-center gap-2.5">
          <p className="text-xs font-mono text-yellow-300">AUTHORIZED AI SUBSCRIPTION STORE</p>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold max-w-xl">
            Official AI Productivity Plans
          </h2>
          <p className="text-sm text-slate-200 max-w-xl">
            Term-bound official subscriptions for ChatGPT, Gemini, Claude, and Grok provisioned in compliance with provider terms.
          </p>
        </div>
      </div>

      {subs.length === 0 ? (
        <div className="p-10 text-center bg-white border border-slate-200 rounded-2xl space-y-3">
          <p className="font-display font-bold text-[#061A3E]">
            নতুন AI সাবস্ক্রিপশন প্ল্যান শীঘ্রই যুক্ত হচ্ছে
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            ChatGPT, Gemini, Claude বা Grok প্ল্যান সম্পর্কে সরাসরি জানতে WhatsApp-এ মেসেজ করুন।
          </p>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp-এ জিজ্ঞাসা করুন</span>
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {subs.map((sub) => {
            const price = getEffectivePrice(sub.price, sub.discountPrice);
            const discount = getDiscountPercent(sub.price, sub.discountPrice);
            const soldOut = sub.status === 'sold_out' || sub.stock <= 0;
            return (
              <div
                key={sub.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:shadow-lg transition-shadow"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(sub)}
                  className="aspect-[16/10] w-full bg-slate-100 overflow-hidden cursor-pointer"
                >
                  <ProductVisual product={sub} className="w-full h-full" />
                </button>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono font-semibold text-blue-700">
                        {sub.serviceName || 'AI Service'} · {sub.duration || 'Monthly'}
                      </span>
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    </div>
                    <h3 className="text-base font-display font-bold text-[#0B1E3D]">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(sub)}
                        className="text-left hover:text-blue-700 cursor-pointer"
                      >
                        {sub.name}
                      </button>
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2">{sub.description}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-mono font-bold text-[#0B1E3D] tabular-nums">
                        {formatBDT(price)}
                      </span>
                      {discount > 0 && (
                        <span className="text-xs font-mono text-slate-400 line-through tabular-nums">
                          {formatBDT(sub.price)}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={soldOut}
                        onClick={() => onAddToCart(sub)}
                        className="py-2 px-3 rounded-lg border border-[#0B1E3D] text-[#0B1E3D] hover:bg-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                      <button
                        type="button"
                        disabled={soldOut}
                        onClick={() => onBuyNow(sub)}
                        className="py-2 px-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>{soldOut ? 'Sold Out' : 'Buy Now'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function CoursesView({
  products,
  settings,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
}: SpecializedStoreProps) {
  const courses = products.filter((p) => p.productType === 'online_course');
  const whatsappUrl = sanitizeExternalUrl(
    `https://wa.me/${settings.whatsappNumber.replace(/\D/g, '') || '8801871112798'}?text=${encodeURIComponent(
      'Hello, I would like information about your Online Courses.'
    )}`
  );

  return (
    <section className="max-w-[1400px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-[#061224] text-white">
        <img
          src={COURSE_DEFAULT_IMAGE}
          alt="Creative Animation and Online Course Production Studio"
          referrerPolicy="no-referrer"
          className="w-full h-56 sm:h-64 object-cover opacity-60"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#061224]/95 via-[#0B1E3D]/75 to-transparent p-6 sm:p-10 flex flex-col justify-center gap-2.5">
          <p className="text-xs font-mono text-yellow-300">ONLINE COURSE MARKETPLACE</p>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold max-w-xl">
            Practical Skills & Creator Courses
          </h2>
          <p className="text-sm text-slate-200 max-w-xl">
            Structured video training led by {settings.ownerName}. Enrollment unlocks in Order Tracking once payment is verified.
          </p>
        </div>
      </div>

      {courses.length === 0 ? (
        <div className="p-10 text-center bg-white border border-slate-200 rounded-2xl space-y-3">
          <p className="font-display font-bold text-[#061A3E]">
            নতুন অনলাইন কোর্স শীঘ্রই প্রকাশিত হবে
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            আগামী ব্যাচ বা কোর্স সিলেবাস সম্পর্কে জানতে WhatsApp-এ সরাসরি কথা বলুন।
          </p>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp-এ যোগাযোগ করুন</span>
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {courses.map((course) => {
            const price = getEffectivePrice(course.price, course.discountPrice);
            const discount = getDiscountPercent(course.price, course.discountPrice);
            return (
              <div
                key={course.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col sm:flex-row hover:shadow-lg transition-shadow"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(course)}
                  className="sm:w-60 aspect-[16/10] sm:aspect-auto bg-slate-100 overflow-hidden shrink-0 cursor-pointer"
                >
                  <ProductVisual product={course} className="w-full h-full" />
                </button>

                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3.5 h-3.5" />
                        {course.instructorName || settings.ownerName}
                      </span>
                      {course.courseDuration && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {course.courseDuration}
                          </span>
                        </>
                      )}
                      {course.courseLanguage && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Globe className="w-3.5 h-3.5" />
                            {course.courseLanguage}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-lg font-display font-bold text-[#0B1E3D]">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(course)}
                        className="text-left hover:text-blue-700 cursor-pointer"
                      >
                        {course.name}
                      </button>
                    </h3>
                    <p className="text-sm text-slate-600 line-clamp-2">{course.description}</p>
                    {course.courseDetails && course.courseDetails.length > 0 && (
                      <ul className="space-y-1 pt-1">
                        {course.courseDetails.slice(0, 2).map((d, i) => (
                          <li key={i} className="text-xs text-slate-600 flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                            <span>{d}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-mono font-bold text-[#0B1E3D] tabular-nums">
                        {formatBDT(price)}
                      </span>
                      {discount > 0 && (
                        <span className="text-xs font-mono text-slate-400 line-through tabular-nums">
                          {formatBDT(course.price)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onAddToCart(course)}
                        className="px-3 py-2 rounded-lg border border-[#0B1E3D] text-[#0B1E3D] hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                      >
                        Add to Cart
                      </button>
                      <button
                        type="button"
                        onClick={() => onBuyNow(course)}
                        className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer"
                      >
                        Buy Now
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function DigitalProductsView({
  products,
  settings,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
}: SpecializedStoreProps) {
  const digitalItems = products.filter((p) => p.productType === 'digital');
  const whatsappUrl = sanitizeExternalUrl(
    `https://wa.me/${settings.whatsappNumber.replace(/\D/g, '') || '8801871112798'}?text=${encodeURIComponent(
      'Hello, I would like to inquire about Digital Products.'
    )}`
  );

  return (
    <section className="max-w-[1400px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-[#061224] text-white">
        <img
          src={DIGITAL_DEFAULT_IMAGE}
          alt="Digital Design Assets and Creator Templates"
          referrerPolicy="no-referrer"
          className="w-full h-56 sm:h-64 object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#061224]/95 via-[#0B1E3D]/80 to-transparent p-6 sm:p-10 flex flex-col justify-center gap-2.5">
          <p className="text-xs font-mono text-yellow-300">PROTECTED DIGITAL DOWNLOADS</p>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold max-w-xl">
            Templates, Design Kits & E-Books
          </h2>
          <p className="text-sm text-slate-200 max-w-xl">
            Protected digital packages unlock in Order Tracking immediately after Admin verifies your advance payment.
          </p>
        </div>
      </div>

      {digitalItems.length === 0 ? (
        <div className="p-10 text-center bg-white border border-slate-200 rounded-2xl space-y-3">
          <p className="font-display font-bold text-[#061A3E]">
            নতুন ডিজিটাল পণ্য শীঘ্রই যুক্ত হবে
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            টেমপ্লেট, ডিজাইন অ্যাসেট বা ই-বুক সম্পর্কে জানতে WhatsApp-এ যোগাযোগ করুন।
          </p>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp-এ যোগাযোগ করুন</span>
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {digitalItems.map((item) => {
            const price = getEffectivePrice(item.price, item.discountPrice);
            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:shadow-lg transition-shadow"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(item)}
                  className="aspect-[4/3] w-full bg-slate-100 overflow-hidden cursor-pointer"
                >
                  <ProductVisual product={item} className="w-full h-full" />
                </button>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                      <span>{item.digitalFormat || 'Digital Archive'}</span>
                      <span>{item.fileSizeLabel || 'Verified'}</span>
                    </div>
                    <h3 className="text-base font-display font-bold text-[#0B1E3D]">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(item)}
                        className="text-left hover:text-blue-700 cursor-pointer"
                      >
                        {item.name}
                      </button>
                    </h3>
                    <p className="text-sm text-slate-600 line-clamp-2">{item.description}</p>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-blue-700" />
                      <span>Protected download · Verified payment required</span>
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-lg font-mono font-bold text-[#0B1E3D] tabular-nums">
                      {formatBDT(price)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onAddToCart(item)}
                        className="px-3 py-2 rounded-lg border border-[#0B1E3D] text-[#0B1E3D] hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => onBuyNow(item)}
                        className="px-3.5 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer"
                      >
                        Buy Now
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function AboutAndContactSection({ settings }: { settings: PublicSettings }) {
  const whatsappHref = `https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}`;

  return (
    <section id="about-contact" className="bg-white border-t border-slate-200">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* About Section */}
        <div className="lg:col-span-6 p-6 sm:p-8 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
          <p className="text-xs font-mono text-blue-700">ABOUT LUCK BUSINESS SHOP</p>
          <h2 className="text-2xl font-display font-bold text-[#0B1E3D]">
            Founded by {settings.ownerName}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            LUCK BUSINESS SHOP is built around one principle: <strong>{settings.tagline}</strong>. From everyday physical electronics, fashion, and family goods to authorized AI productivity plans, animation training, and creator digital assets, every order is backed by transparent pricing and human support.
          </p>
          <div className="pt-2 space-y-2">
            <p className="text-xs font-semibold text-slate-700">Official Owner Channels:</p>
            <SocialButtonsBar socialLinks={settings.socialLinks} variant="light" />
          </div>
        </div>

        {/* Contact & Support Section */}
        <div className="lg:col-span-6 p-6 sm:p-8 rounded-2xl bg-[#0B1E3D] text-white space-y-5">
          <div className="space-y-1.5">
            <p className="text-xs font-mono text-yellow-300">24/7 CUSTOMER SUPPORT</p>
            <h2 className="text-2xl font-display font-bold">Contact & Live WhatsApp Support</h2>
            <p className="text-sm text-blue-100">
              Have a question about delivery coverage, advance verification, or AI plan setup? Message directly on WhatsApp or follow our official channels.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-lg bg-white/10 border border-white/15 flex items-start gap-2.5">
              <MessageCircle className="w-4 h-4 text-yellow-300 shrink-0 mt-0.5" />
              <div>
                <p className="text-blue-200">WhatsApp Live Chat</p>
                <p className="font-mono font-semibold text-white mt-0.5">
                  +{settings.whatsappNumber}
                </p>
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-white/10 border border-white/15 flex items-start gap-2.5">
              <Mail className="w-4 h-4 text-yellow-300 shrink-0 mt-0.5" />
              <div>
                <p className="text-blue-200">Support Email</p>
                <p className="font-mono font-semibold text-white mt-0.5 break-all">
                  {settings.contactEmail}
                </p>
              </div>
            </div>
            <div className="sm:col-span-2 p-3.5 rounded-lg bg-white/10 border border-white/15 flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-yellow-300 shrink-0 mt-0.5" />
              <div>
                <p className="text-blue-200">Service Coverage</p>
                <p className="font-semibold text-white mt-0.5">{settings.contactLocation}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/15">
            <a
              href={sanitizeExternalUrl(whatsappHref)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-bold text-xs transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Start WhatsApp Live Chat</span>
            </a>

            <SocialButtonsBar socialLinks={settings.socialLinks} variant="hero" />
          </div>
        </div>
      </div>
    </section>
  );
}
