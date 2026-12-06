import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageCircle, Package } from 'lucide-react';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PRODUCTS,
  DEFAULT_PUBLIC_SETTINGS,
} from './data/seedData';
import { getEffectivePrice, safeReadJson, sanitizeExternalUrl } from './lib/formatters';
import { fetchStorefrontFromRtdb } from './lib/rtdbBridge';
import type {
  CartItem,
  Category,
  PaymentMethodConfig,
  Product,
  PublicSettings,
} from './types/marketplace';
import { StoreHeader, type AppView } from './components/StoreHeader';
import { HeroBanner } from './components/HeroBanner';
import { HomepageShowcase } from './components/HomepageShowcase';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { OrderTrackingView } from './components/OrderTrackingView';
import {
  AISubscriptionsView,
  AboutAndContactSection,
  CoursesView,
  DigitalProductsView,
} from './components/SpecializedSections';
import { AdminDashboard } from './components/AdminDashboard';
import { Footer } from './components/Footer';
import { WhatsAppFloatButton } from './components/WhatsAppFloatButton';

function resolveInitialView(): AppView {
  if (typeof window === 'undefined') return 'home';
  if (window.location.pathname.toLowerCase().startsWith('/admin')) {
    return 'admin';
  }
  const params = new URLSearchParams(window.location.search);
  const v = params.get('view') as AppView | null;
  if (
    v &&
    ['home', 'catalog', 'subscriptions', 'courses', 'digital', 'track'].includes(v)
  ) {
    return v;
  }
  return 'home';
}

export default function App() {
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodConfig[]>(
    DEFAULT_PAYMENT_METHODS
  );
  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_PUBLIC_SETTINGS);
  const [loadingStore, setLoadingStore] = useState(true);

  const [activeView, setActiveView] = useState<AppView>(resolveInitialView);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [catalogCollection, setCatalogCollection] = useState<'all' | 'offers' | 'new'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [searchQuery, setSearchQuery] = useState('');

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('lbs_cart_v1');
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [trackOrderId, setTrackOrderId] = useState('');
  const [cartNotice, setCartNotice] = useState('');

  const navigate = useCallback((view: AppView) => {
    setActiveView(view);
    if (typeof window !== 'undefined') {
      const targetUrl = view === 'admin' ? '/admin' : view === 'home' ? '/' : `/?view=${view}`;
      window.history.pushState({ view }, '', targetUrl);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const scrollToSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setActiveView(resolveInitialView());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const fetchStorefront = useCallback(async () => {
    try {
      const [apiRes, rtdbData] = await Promise.all([
        fetch('/api/storefront')
          .then((r) =>
            safeReadJson<{
              categories?: Category[];
              products?: Product[];
              paymentMethods?: PaymentMethodConfig[];
              settings?: PublicSettings;
            }>(r)
          )
          .catch(() => null),
        fetchStorefrontFromRtdb().catch(() => null),
      ]);

      const apiData = apiRes && apiRes.ok && apiRes.data ? apiRes.data : null;

      if (apiData || rtdbData) {
        const mergedCats = new Map<string, Category>();
        for (const c of apiData?.categories || []) mergedCats.set(c.id, c);
        for (const c of rtdbData?.categories || []) mergedCats.set(c.id, c);
        if (mergedCats.size > 0) {
          setCategories(
            Array.from(mergedCats.values()).sort((a, b) => a.order - b.order)
          );
        }

        const mergedProds = new Map<string, Product>();
        for (const p of apiData?.products || []) mergedProds.set(p.id, p);
        for (const p of rtdbData?.products || []) mergedProds.set(p.id, p);
        setProducts(
          Array.from(mergedProds.values()).sort(
            (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
          )
        );

        const mergedPms = new Map<string, PaymentMethodConfig>();
        for (const m of apiData?.paymentMethods || []) mergedPms.set(m.id, m);
        for (const m of rtdbData?.paymentMethods || []) mergedPms.set(m.id, m);
        if (mergedPms.size > 0) {
          setPaymentMethods(Array.from(mergedPms.values()));
        }

        if (rtdbData?.settings) {
          setSettings(rtdbData.settings);
        } else if (apiData?.settings) {
          setSettings(apiData.settings);
        }
      }
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    void fetchStorefront();
  }, [fetchStorefront]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pId = params.get('product');
    if (pId) {
      const found = products.find((p) => p.id === pId);
      if (found) setSelectedProduct(found);
    }
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem('lbs_cart_v1', JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const addToCart = (product: Product, quantity = 1) => {
    if (product.status === 'sold_out' || product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: Math.min(product.stock, i.quantity + quantity), product }
            : i
        );
      }
      return [...prev, { product, quantity: Math.min(product.stock, quantity) }];
    });
    setCartNotice(`Added "${product.name}" to cart`);
    setTimeout(() => setCartNotice(''), 2500);
  };

  const handleBuyNow = (product: Product, quantity = 1) => {
    if (product.status === 'sold_out' || product.stock <= 0) return;
    addToCart(product, quantity);
    setSelectedProduct(null);
    setCartOpen(false);
    setCheckoutOpen(true);
  };

  const updateCartQty = (productId: string, quantity: number) => {
    setCart((prev) =>
      prev.map((i) => (i.product.id === productId ? { ...i, quantity } : i))
    );
  };

  const removeCartItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) return false;
      if (catalogCollection === 'offers' && !p.isSpecialOffer && !p.discountPrice) return false;
      if (catalogCollection === 'new' && !p.isNewArrival) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (categoryMap.get(p.categoryId)?.name || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') {
        return (
          getEffectivePrice(a.price, a.discountPrice) -
          getEffectivePrice(b.price, b.discountPrice)
        );
      }
      if (sortBy === 'price_desc') {
        return (
          getEffectivePrice(b.price, b.discountPrice) -
          getEffectivePrice(a.price, a.discountPrice)
        );
      }
      return Number(b.featured) - Number(a.featured) || b.createdAt - a.createdAt;
    });
  }, [products, selectedCategoryId, catalogCollection, searchQuery, sortBy, categoryMap]);

  const featuredProducts = useMemo(() => {
    const featured = products.filter((p) => p.featured);
    return (featured.length > 0 ? featured : products).slice(0, 8);
  }, [products]);

  const totalCartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const whatsappSupportUrl = sanitizeExternalUrl(
    `https://wa.me/${settings.whatsappNumber.replace(/\D/g, '') || '8801871112798'}?text=${encodeURIComponent(
      'Hello, I would like to inquire about products at LUCK BUSINESS SHOP.'
    )}`
  );

  // Admin Dashboard is ONLY accessible via direct /admin route
  if (activeView === 'admin') {
    return (
      <AdminDashboard
        onExit={() => navigate('home')}
        onStorefrontDataChanged={() => void fetchStorefront()}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#EEF4FC] text-slate-900">
      <StoreHeader
        settings={settings}
        categories={categories}
        activeView={activeView}
        onNavigate={navigate}
        onSelectCategory={setSelectedCategoryId}
        onSelectCollection={setCatalogCollection}
        onScrollToSection={scrollToSection}
        cartCount={totalCartCount}
        onOpenCart={() => setCartOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {cartNotice && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-40 px-4 py-2.5 rounded-lg bg-[#061A3E] text-white text-xs font-semibold shadow-lg border border-yellow-400/50 flex items-center gap-3"
        >
          <span>{cartNotice}</span>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="text-yellow-300 underline cursor-pointer"
          >
            View Cart
          </button>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'home' && (
          <>
            <HeroBanner
              settings={settings}
              categories={categories}
              onNavigate={navigate}
              onSelectCategory={setSelectedCategoryId}
            />

            <HomepageShowcase
              products={products}
              onNavigate={navigate}
              onSelectCategory={setSelectedCategoryId}
              onSelectCollection={setCatalogCollection}
              onSelectProduct={setSelectedProduct}
              onBuyNow={(p) => handleBuyNow(p, 1)}
            />

            {/* Live Store Products Section (only shown when products are published by admin) */}
            {!loadingStore && featuredProducts.length > 0 && (
              <section className="max-w-[1400px] mx-auto px-4 sm:px-6 pb-10">
                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#0B2C6F] to-[#1D63DC] text-white text-xs font-bold">
                      <Package className="w-3.5 h-3.5 text-[#FACC15]" />
                      <span>আমাদের পণ্য কালেকশন</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategoryId('all');
                        setCatalogCollection('all');
                        navigate('catalog');
                      }}
                      className="text-xs font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      সব প্রোডাক্ট দেখুন →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {featuredProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        category={categoryMap.get(product.categoryId)}
                        onSelect={setSelectedProduct}
                        onAddToCart={(p) => addToCart(p, 1)}
                        onBuyNow={(p) => handleBuyNow(p, 1)}
                      />
                    ))}
                  </div>
                </div>
              </section>
            )}

            <AboutAndContactSection settings={settings} />
          </>
        )}

        {activeView === 'catalog' && (
          <section className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <h2 className="font-display font-bold text-sm text-[#061A3E] pb-2 border-b border-slate-100">
                  সব ক্যাটাগরি
                </h2>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId('all')}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      selectedCategoryId === 'all'
                        ? 'bg-[#08245B] text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    All Categories
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                        selectedCategoryId === cat.id
                          ? 'bg-[#1D63DC] text-white font-semibold'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </aside>

              <div className="lg:col-span-9 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    {[
                      { id: 'all', label: 'All Products' },
                      { id: 'offers', label: 'Special Offers' },
                      { id: 'new', label: 'New Arrivals' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() =>
                          setCatalogCollection(tab.id as 'all' | 'offers' | 'new')
                        }
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                          catalogCollection === tab.id
                            ? 'bg-white text-[#061A3E] font-semibold shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500">Sort by:</span>
                    <select
                      value={sortBy}
                      onChange={(e) =>
                        setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')
                      }
                      className="px-3 py-1.5 border border-slate-300 rounded-lg bg-white text-slate-800 font-medium"
                    >
                      <option value="featured">Featured</option>
                      <option value="price_asc">Price: Low to High</option>
                      <option value="price_desc">Price: High to Low</option>
                    </select>
                  </div>
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
                    <p className="font-display font-bold text-[#061A3E]">
                      {products.length === 0
                        ? 'এই ক্যাটাগরিতে নতুন পণ্য শীঘ্রই যুক্ত হচ্ছে'
                        : 'কোনো প্রোডাক্ট পাওয়া যায়নি'}
                    </p>
                    <p className="text-sm text-slate-500 max-w-md mx-auto">
                      {products.length === 0
                        ? 'পছন্দের পণ্য অর্ডার বা তথ্যের জন্য সরাসরি WhatsApp-এ মেসেজ করতে পারেন।'
                        : 'অন্য ক্যাটাগরি নির্বাচন করুন অথবা সার্চ ফিল্টার রিসেট করুন।'}
                    </p>
                    {products.length === 0 ? (
                      <a
                        href={whatsappSupportUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>WhatsApp Live Chat</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategoryId('all');
                          setCatalogCollection('all');
                          setSearchQuery('');
                        }}
                        className="px-4 py-2 rounded-lg bg-[#08245B] text-white text-xs font-semibold cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        category={categoryMap.get(product.categoryId)}
                        onSelect={setSelectedProduct}
                        onAddToCart={(p) => addToCart(p, 1)}
                        onBuyNow={(p) => handleBuyNow(p, 1)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {activeView === 'subscriptions' && (
          <AISubscriptionsView
            products={products}
            settings={settings}
            onSelectProduct={setSelectedProduct}
            onAddToCart={(p) => addToCart(p, 1)}
            onBuyNow={(p) => handleBuyNow(p, 1)}
          />
        )}

        {activeView === 'courses' && (
          <CoursesView
            products={products}
            settings={settings}
            onSelectProduct={setSelectedProduct}
            onAddToCart={(p) => addToCart(p, 1)}
            onBuyNow={(p) => handleBuyNow(p, 1)}
          />
        )}

        {activeView === 'digital' && (
          <DigitalProductsView
            products={products}
            settings={settings}
            onSelectProduct={setSelectedProduct}
            onAddToCart={(p) => addToCart(p, 1)}
            onBuyNow={(p) => handleBuyNow(p, 1)}
          />
        )}

        {activeView === 'track' && (
          <OrderTrackingView
            initialOrderId={trackOrderId}
            paymentMethods={paymentMethods}
            settings={settings}
          />
        )}
      </main>

      <Footer settings={settings} onNavigate={navigate} />

      <WhatsAppFloatButton
        whatsappNumber={settings.whatsappNumber}
        ownerName={settings.ownerName}
      />

      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          category={categoryMap.get(selectedProduct.categoryId)}
          settings={settings}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={addToCart}
          onBuyNow={handleBuyNow}
        />
      )}

      <CartDrawer
        open={cartOpen}
        items={cart}
        settings={settings}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      {checkoutOpen && (
        <CheckoutModal
          items={cart}
          paymentMethods={paymentMethods}
          settings={settings}
          onClose={() => setCheckoutOpen(false)}
          onOrderCompleted={(newOrderId) => {
            setCart([]);
            setTrackOrderId(newOrderId);
            void fetchStorefront();
          }}
          onNavigateTrack={(orderId) => {
            setCheckoutOpen(false);
            setTrackOrderId(orderId);
            navigate('track');
          }}
        />
      )}
    </div>
  );
}
