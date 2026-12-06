import React, { useState } from 'react';
import {
  Bot,
  ChevronDown,
  FileArchive,
  GraduationCap,
  Home,
  LayoutGrid,
  Lock,
  Menu,
  MessageCircle,
  Package,
  PhoneCall,
  Search,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Truck,
  Users,
  X,
} from 'lucide-react';
import type { Category, PublicSettings } from '../types/marketplace';
import { sanitizeExternalUrl } from '../lib/formatters';

export type AppView =
  | 'home'
  | 'catalog'
  | 'subscriptions'
  | 'courses'
  | 'digital'
  | 'track'
  | 'admin';

interface StoreHeaderProps {
  settings: PublicSettings;
  categories: Category[];
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onSelectCategory: (categoryId: string) => void;
  onSelectCollection: (collection: 'all' | 'offers' | 'new') => void;
  onScrollToSection: (sectionId: string) => void;
  cartCount: number;
  onOpenCart: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
}

export function StoreHeader({
  settings,
  categories,
  activeView,
  onNavigate,
  onSelectCategory,
  onSelectCollection,
  onScrollToSection,
  cartCount,
  onOpenCart,
  searchQuery,
  onSearchChange,
}: StoreHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [allCatsOpen, setAllCatsOpen] = useState(false);

  const whatsappHref = sanitizeExternalUrl(
    `https://wa.me/${settings.whatsappNumber.replace(/\D/g, '') || '8801871112798'}?text=${encodeURIComponent(
      `Hello ${settings.ownerName}, I need support from LUCK BUSINESS SHOP.`
    )}`
  );

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
    setAllCatsOpen(false);
  };

  return (
    <div className="sticky top-0 z-40 shadow-sm">
      {/* Row 1: Top Delivery Utility Bar (#061A3E) */}
      <div className="bg-[#061A3E] text-white text-xs border-b border-white/10">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 truncate">
            <Truck className="w-4 h-4 text-[#FACC15] shrink-0" aria-hidden="true" />
            <p className="truncate font-medium">
              সারা বাংলাদেশে ডেলিভারি <span className="text-white/40 mx-1">|</span> অগ্রিম ডেলিভারি ফি: ৳
              {settings.deliveryPolicy.outsideDhakaFee} + COD: ৳{settings.deliveryPolicy.codFee}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('track')}
              className="hover:text-yellow-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              Order Tracking
            </button>
            <span className="hidden sm:inline text-white/30">|</span>
            <button
              type="button"
              onClick={() => {
                if (activeView !== 'home') handleNav('home');
                setTimeout(() => onScrollToSection('about-contact'), 80);
              }}
              className="hidden sm:inline hover:text-yellow-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              Support
            </button>
            <span className="text-white/30">|</span>
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className="inline-flex items-center gap-1 text-[#FACC15] hover:text-yellow-200 font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Admin</span>
            </button>
            <span className="text-white/30">|</span>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200 font-semibold whitespace-nowrap"
            >
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#22C55E] text-white">
                <MessageCircle className="w-2.5 h-2.5" aria-hidden="true" />
              </span>
              <span className="font-mono">01871112798</span>
            </a>
          </div>
        </div>
      </div>

      {/* Row 2: White Brand, Pill Search Bar & Cart */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4 sm:gap-6">
          {/* Brand Logo + Wordmark */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center gap-2.5 text-left shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0B2C6F] to-[#1D63DC] flex items-center justify-center text-white shadow-sm shrink-0">
              <ShoppingBag className="w-5 h-5 text-[#FACC15]" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <p className="text-lg sm:text-xl font-display font-extrabold tracking-tight text-[#061A3E] whitespace-nowrap">
                {settings.storeName}
              </p>
              <p className="text-[11px] font-medium text-[#1D4ED8] whitespace-nowrap">
                {settings.tagline}
              </p>
            </div>
          </button>

          {/* Center Pill Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleNav('catalog');
            }}
            className="hidden md:flex flex-1 max-w-2xl"
          >
            <div className="flex w-full rounded-full border-2 border-[#2563EB] bg-white overflow-hidden shadow-xs focus-within:ring-2 focus-within:ring-blue-600/20">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activeView === 'home' && e.target.value.trim().length > 0) {
                    onNavigate('catalog');
                  }
                }}
                placeholder="পণ্য খুঁজুন..."
                className="flex-1 px-5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Search products"
                className="px-5 bg-[#1D63DC] hover:bg-[#1D4ED8] text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Right Controls: Track Order Shortcut + Admin + Cart */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('track')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:border-blue-600 bg-slate-50 hover:bg-blue-50 text-[#061A3E] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              অর্ডার ট্র্যাক
            </button>

            <button
              type="button"
              onClick={() => handleNav('admin')}
              title="Admin Panel Login"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg border border-slate-200 hover:border-[#08245B] bg-white hover:bg-slate-50 text-[#061A3E] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              <span className="hidden sm:inline">Admin</span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open cart with ${cartCount} items`}
              className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-lg hover:bg-slate-100 text-[#061A3E] transition-colors cursor-pointer"
            >
              <div className="relative">
                <ShoppingCart className="w-5 h-5 text-[#061A3E]" aria-hidden="true" />
                <span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              </div>
              <span className="text-sm font-bold">কার্ট</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden px-4 pb-3">
          <div className="flex w-full rounded-full border border-[#2563EB] bg-white overflow-hidden">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (activeView === 'home' && e.target.value.trim().length > 0) {
                  onNavigate('catalog');
                }
              }}
              placeholder="পণ্য খুঁজুন..."
              className="flex-1 px-4 py-1.5 text-sm text-slate-900 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleNav('catalog')}
              aria-label="Search"
              className="px-4 bg-[#1D63DC] text-white flex items-center justify-center"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Row 3: Deep Royal Blue Navigation Bar (#08245B) */}
      <nav className="hidden lg:block bg-[#08245B] text-white border-b border-blue-950">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setAllCatsOpen((o) => !o)}
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-lg bg-[#1D63DC] hover:bg-[#2563EB] text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
              >
                <LayoutGrid className="w-4 h-4" aria-hidden="true" />
                <span>সব ক্যাটাগরি</span>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              {allCatsOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-64 bg-white text-slate-800 rounded-xl border border-slate-200 shadow-xl py-1.5 z-50">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setAllCatsOpen(false);
                        onSelectCategory(cat.id);
                        if (cat.id === 'cat-ai-subs') handleNav('subscriptions');
                        else if (cat.id === 'cat-courses') handleNav('courses');
                        else if (cat.id === 'cat-digital') handleNav('digital');
                        else handleNav('catalog');
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-medium hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 ml-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => handleNav('home')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  activeView === 'home'
                    ? 'bg-[#1D63DC] text-white'
                    : 'text-slate-100 hover:bg-white/10'
                }`}
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span>হোম</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectCategory('all');
                  onSelectCollection('all');
                  handleNav('catalog');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  activeView === 'catalog'
                    ? 'bg-[#1D63DC] text-white'
                    : 'text-slate-100 hover:bg-white/10'
                }`}
              >
                <Package className="w-3.5 h-3.5" aria-hidden="true" />
                <span>প্রোডাক্ট</span>
              </button>

              <button
                type="button"
                onClick={() => handleNav('subscriptions')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  activeView === 'subscriptions'
                    ? 'bg-[#1D63DC] text-white'
                    : 'text-slate-100 hover:bg-white/10'
                }`}
              >
                <Bot className="w-3.5 h-3.5" aria-hidden="true" />
                <span>AI সাবস্ক্রিপশন</span>
              </button>

              <button
                type="button"
                onClick={() => handleNav('courses')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  activeView === 'courses'
                    ? 'bg-[#1D63DC] text-white'
                    : 'text-slate-100 hover:bg-white/10'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>অনলাইন কোর্স</span>
              </button>

              <button
                type="button"
                onClick={() => handleNav('digital')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  activeView === 'digital'
                    ? 'bg-[#1D63DC] text-white'
                    : 'text-slate-100 hover:bg-white/10'
                }`}
              >
                <FileArchive className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ডিজিটাল পণ্য</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectCategory('all');
                  onSelectCollection('offers');
                  handleNav('catalog');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Tag className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
                <span>অফার</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activeView !== 'home') handleNav('home');
                  setTimeout(() => onScrollToSection('about-contact'), 80);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>আমাদের সম্পর্কে</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activeView !== 'home') handleNav('home');
                  setTimeout(() => onScrollToSection('about-contact'), 80);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                <span>যোগাযোগ</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#08245B] text-white px-4 py-3 space-y-1 border-t border-white/10">
          {[
            { id: 'home' as AppView, label: 'হোম (Home)' },
            { id: 'catalog' as AppView, label: 'প্রোডাক্ট (Catalog)' },
            { id: 'subscriptions' as AppView, label: 'AI সাবস্ক্রিপশন' },
            { id: 'courses' as AppView, label: 'অনলাইন কোর্স' },
            { id: 'digital' as AppView, label: 'ডিজিটাল পণ্য' },
            { id: 'track' as AppView, label: 'অর্ডার ট্র্যাকিং (Order Tracking)' },
            { id: 'admin' as AppView, label: 'Admin Panel (Owner Login)' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                activeView === item.id
                  ? 'bg-[#1D63DC] text-white font-semibold'
                  : 'text-slate-100 hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
