import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  Boxes,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  FileArchive,
  FolderTree,
  Globe,
  GraduationCap,
  Image,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  RefreshCw,
  Search,
  Share2,
  Shield,
  ShoppingCart,
  Tag,
  Truck,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ActivityLog,
  AdminStats,
  Category,
  Coupon,
  CustomerSummary,
  Order,
  OrderStatus,
  PaymentMethodConfig,
  PaymentStatus,
  PaymentTransaction,
  Product,
  PublicSettings,
} from '../types/marketplace';
import { formatBDT, formatDateTime, safeReadJson } from '../lib/formatters';
import { getFreshAdminFirebaseToken, signOutAdminFirebase } from '../lib/firebase';
import { prepareProductImageUrl } from '../lib/imageUploadHelper';
import { executeAdminRtdbFallback, fetchStorefrontFromRtdb } from '../lib/rtdbBridge';
import { AdminLogin, type AdminSession } from './AdminLogin';
import {
  AdminCategoryManager,
  AdminCouponManager,
  AdminProductManager,
} from './AdminCatalogManagers';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'transactions'
  | 'subscriptions'
  | 'courses'
  | 'digital'
  | 'coupons'
  | 'inventory'
  | 'delivery'
  | 'payments'
  | 'whatsapp'
  | 'social'
  | 'banner'
  | 'website'
  | 'logs'
  | 'backup';

interface AdminOverviewData {
  stats: AdminStats;
  orders: Order[];
  products: Product[];
  categories: Category[];
  customers: CustomerSummary[];
  transactions: PaymentTransaction[];
  coupons: Coupon[];
  paymentMethods: PaymentMethodConfig[];
  settings: PublicSettings;
  lastBackupAt: number | null;
  activityLogs: ActivityLog[];
}

interface AdminDashboardProps {
  onExit: () => void;
  onStorefrontDataChanged: () => void;
}

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Dashboard Overview', icon: BarChart3 },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'categories', label: 'Categories', icon: FolderTree },
  { id: 'orders', label: 'Orders', icon: ShoppingCart },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'transactions', label: 'Transactions', icon: CreditCard },
  { id: 'subscriptions', label: 'AI Subscriptions', icon: Bot },
  { id: 'courses', label: 'Online Courses', icon: GraduationCap },
  { id: 'digital', label: 'Digital Products', icon: FileArchive },
  { id: 'coupons', label: 'Coupons', icon: Tag },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'delivery', label: 'Delivery Settings', icon: Truck },
  { id: 'payments', label: 'Payment Settings', icon: CreditCard },
  { id: 'whatsapp', label: 'WhatsApp Settings', icon: MessageCircle },
  { id: 'social', label: 'Social Links', icon: Share2 },
  { id: 'banner', label: 'Homepage Banner', icon: Image },
  { id: 'website', label: 'Website & 2FA', icon: Globe },
  { id: 'logs', label: 'Activity Logs', icon: Activity },
  { id: 'backup', label: 'Database Backup', icon: Database },
];

const ADMIN_SESSION_STORAGE_KEY = 'lbs_admin_session_v1';

export function AdminDashboard({ onExit, onStorefrontDataChanged }: AdminDashboardProps) {
  const [session, setSessionState] = useState<AdminSession | null>(() => {
    try {
      const saved = sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as AdminSession) : null;
    } catch {
      return null;
    }
  });
  const setSession = useCallback((next: AdminSession | null) => {
    setSessionState(next);
    try {
      if (next) sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(next));
      else sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }, []);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');

  // Orders filter state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [adminNotesDraft, setAdminNotesDraft] = useState('');

  // Settings drafts
  const [settingsDraft, setSettingsDraft] = useState<PublicSettings | null>(null);
  const [pmDrafts, setPmDrafts] = useState<PaymentMethodConfig[]>([]);
  const [twoFaSetup, setTwoFaSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [twoFaVerifyCode, setTwoFaVerifyCode] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const adminFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers || {});
      let authToken = session?.token || '';
      if (session?.mode === 'firebase') {
        const freshToken = await getFreshAdminFirebaseToken();
        if (freshToken) authToken = freshToken;
      }
      if (authToken) {
        headers.set('Authorization', `Bearer ${authToken}`);
      }
      if (session?.twoFaToken) {
        headers.set('x-admin-2fa-token', session.twoFaToken);
      }

      try {
        const response = await fetch(url, { ...init, headers });
        const contentType = response.headers.get('content-type') || '';
        const isBackendApiMissing =
          response.status === 404 ||
          response.status === 405 ||
          !contentType.includes('application/json');

        if (isBackendApiMissing && session?.mode === 'firebase') {
          const rtdbRes = await executeAdminRtdbFallback(url, init, session.email);
          if (rtdbRes.status === 401) setSession(null);
          return rtdbRes;
        }

        // Keep Firebase RTDB mirrored when signed in with Firebase Auth on full-stack server
        const method = (init?.method || 'GET').toUpperCase();
        if (
          response.ok &&
          session?.mode === 'firebase' &&
          method !== 'GET' &&
          !url.includes('/security/2fa') &&
          !url.includes('/upload')
        ) {
          let mirrorInit = init;
          try {
            const cloned = await response.clone().json();
            if (cloned && cloned.id && (url === '/api/admin/products' || url === '/api/admin/categories' || url === '/api/admin/coupons' || url === '/api/admin/payment-methods')) {
              mirrorInit = { ...init, body: JSON.stringify(cloned) };
            }
          } catch {
            // Keep original body if clone isn't JSON
          }
          await executeAdminRtdbFallback(url, mirrorInit, session.email).catch(() => undefined);
        }

        if (response.status === 401) {
          setSession(null);
        }
        return response;
      } catch {
        if (session?.mode === 'firebase') {
          const rtdbRes = await executeAdminRtdbFallback(url, init, session.email);
          if (rtdbRes.status === 401) setSession(null);
          return rtdbRes;
        }
        throw new Error('Network error reaching admin backend.');
      }
    },
    [session, setSession]
  );

  const loadOverview = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/overview');
      if (!res.ok) return;
      const parsed = await safeReadJson<AdminOverviewData>(res);
      if (!parsed.data) return;
      const payload = parsed.data;

      // Merge any products/settings stored in Firebase RTDB so Dev & Deployed stay unified
      const rtdbStorefront = await fetchStorefrontFromRtdb();
      if (rtdbStorefront) {
        const mergedMap = new Map<string, Product>();
        for (const p of payload.products) mergedMap.set(p.id, p);
        for (const p of rtdbStorefront.products) mergedMap.set(p.id, p);
        payload.products = Array.from(mergedMap.values()).sort(
          (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
        );
        payload.stats.totalProducts = payload.products.length;
      }

      setData(payload);
      setSettingsDraft(payload.settings);
      setPmDrafts(payload.paymentMethods);
      onStorefrontDataChanged();
    } finally {
      setLoading(false);
    }
  }, [session, adminFetch, onStorefrontDataChanged]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const filteredOrders = useMemo(() => {
    if (!data) return [];
    const q = orderSearch.trim().toLowerCase();
    return data.orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.orderId.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q)
      );
    });
  }, [data, orderSearch, orderStatusFilter]);

  const handleLogout = async () => {
    await signOutAdminFirebase();
    setSession(null);
    setData(null);
  };

  const handleOrderMutation = async (
    orderId: string,
    body: { status?: OrderStatus; paymentStatus?: PaymentStatus; adminNotes?: string; note?: string }
  ) => {
    const res = await adminFetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      const updated = (await res.json()) as Order;
      if (selectedOrder?.orderId === orderId) setSelectedOrder(updated);
      showToast(`Order ${orderId} updated.`);
      await loadOverview();
    }
  };

  const handleVerifyTransaction = async (trxId: string, decision: 'Verified' | 'Rejected') => {
    const res = await adminFetch(`/api/admin/transactions/${trxId}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision }),
    });
    if (res.ok) {
      showToast(`Payment ${decision.toLowerCase()}.`);
      await loadOverview();
    }
  };

  const handleSaveSettings = async (patch: Partial<PublicSettings>) => {
    const res = await adminFetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      showToast('Settings saved.');
      await loadOverview();
    }
  };

  const handleSavePaymentMethod = async (pm: PaymentMethodConfig) => {
    const res = await adminFetch('/api/admin/payment-methods', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pm),
    });
    if (res.ok) {
      showToast(`${pm.name} settings saved.`);
      await loadOverview();
    }
  };

  const handleDownloadBackup = async () => {
    const res = await adminFetch('/api/admin/backup');
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `luck-business-shop-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    await loadOverview();
  };

  const handleBannerUpload = async (file: File) => {
    try {
      const url = await prepareProductImageUrl(file, 'public/banners');
      if (url && settingsDraft) {
        setSettingsDraft({
          ...settingsDraft,
          heroBanner: { ...settingsDraft.heroBanner, imageUrl: url },
        });
      }
    } catch {
      showToast('Failed to process banner image.');
    }
  };

  if (!session) {
    return <AdminLogin onAuthenticated={setSession} onExit={onExit} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 bg-[#0B1E3D] text-slate-200 shrink-0 flex flex-col border-r border-slate-800">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <p className="font-display font-bold text-sm text-white">LUCK BUSINESS SHOP</p>
            <p className="text-[11px] font-mono text-yellow-300 truncate max-w-[180px]">
              {session.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen((o) => !o)}
            className="lg:hidden p-1.5 rounded bg-white/10 text-white"
            aria-label="Toggle admin menu"
          >
            {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        <nav
          className={`${
            mobileNavOpen ? 'block' : 'hidden'
          } lg:block flex-1 overflow-y-auto p-3 space-y-0.5`}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1D4ED8] text-white font-semibold'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1.5">
          <button
            type="button"
            onClick={onExit}
            className="w-full px-3 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20 text-white text-left cursor-pointer"
          >
            View Live Storefront
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full px-3 py-2 rounded-lg text-xs font-medium text-rose-300 hover:bg-rose-500/20 flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <p className="text-xs font-mono text-slate-500">
            Admin Console / {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
          </p>
          <div className="flex items-center gap-3">
            {toast && (
              <span className="text-xs font-semibold text-emerald-700">{toast}</span>
            )}
            <button
              type="button"
              onClick={() => void loadOverview()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {!data ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading admin workspace...</div>
        ) : (
          <>
            {/* 1. OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* 10 Exact Required Statistics */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  {[
                    { label: 'Total Orders', value: String(data.stats.totalOrders) },
                    { label: 'Pending Orders', value: String(data.stats.pendingOrders) },
                    { label: 'Confirmed Orders', value: String(data.stats.confirmedOrders) },
                    { label: 'Delivered Orders', value: String(data.stats.deliveredOrders) },
                    { label: 'Cancelled Orders', value: String(data.stats.cancelledOrders) },
                    { label: 'Total Sales', value: formatBDT(data.stats.totalSales) },
                    {
                      label: 'Advance Payments',
                      value: formatBDT(data.stats.advancePaymentsVerified),
                    },
                    {
                      label: 'Outstanding COD',
                      value: formatBDT(data.stats.outstandingCod),
                    },
                    { label: 'Total Products', value: String(data.stats.totalProducts) },
                    { label: 'Low Stock Products', value: String(data.stats.lowStockProducts) },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="bg-white border border-slate-200 rounded-xl p-4 space-y-1"
                    >
                      <p className="text-xs text-slate-500">{kpi.label}</p>
                      <p className="text-xl font-mono font-bold text-[#0B1E3D] tabular-nums">
                        {kpi.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Charts Row */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-bold text-sm text-[#0B1E3D]">
                        7-Day Gross Sales Trend
                      </h3>
                      <span className="text-xs text-slate-500">Non-cancelled orders</span>
                    </div>
                    {(() => {
                      const maxSale = Math.max(
                        1000,
                        ...data.stats.salesByDay.map((d) => d.sales)
                      );
                      return (
                        <div className="h-44 flex items-end gap-3 pt-4">
                          {data.stats.salesByDay.map((d) => {
                            const pct = Math.max(4, Math.round((d.sales / maxSale) * 100));
                            return (
                              <div key={d.date} className="flex-1 flex flex-col items-center gap-2">
                                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                                  {d.sales > 0 ? formatBDT(d.sales) : '৳0'}
                                </span>
                                <div className="w-full bg-slate-100 rounded-t-md h-28 flex items-end overflow-hidden">
                                  <div
                                    style={{ height: `${pct}%` }}
                                    className="w-full bg-[#1D4ED8] rounded-t-md transition-all"
                                  />
                                </div>
                                <span className="text-[11px] font-mono text-slate-600">{d.date}</span>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <h3 className="font-display font-bold text-sm text-[#0B1E3D]">
                      Order Status Breakdown
                    </h3>
                    <div className="space-y-2.5">
                      {data.stats.ordersByStatus.map((row) => {
                        const total = Math.max(1, data.stats.totalOrders);
                        const pct = Math.round((row.count / total) * 100);
                        return (
                          <div key={row.status} className="space-y-1 text-xs">
                            <div className="flex justify-between">
                              <span className="font-medium text-slate-700">{row.status}</span>
                              <span className="font-mono text-slate-600 tabular-nums">
                                {row.count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                style={{ width: `${pct}%` }}
                                className="h-full bg-[#0B1E3D] rounded-full"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 2, 7, 8, 9. PRODUCTS / AI SUBS / COURSES / DIGITAL */}
            {activeTab === 'products' && (
              <AdminProductManager
                products={data.products}
                categories={data.categories}
                title="All Marketplace Products"
                adminFetch={adminFetch}
                onRefresh={loadOverview}
              />
            )}
            {activeTab === 'subscriptions' && (
              <AdminProductManager
                products={data.products}
                categories={data.categories}
                filterType="ai_subscription"
                title="AI Subscription Plans"
                adminFetch={adminFetch}
                onRefresh={loadOverview}
              />
            )}
            {activeTab === 'courses' && (
              <AdminProductManager
                products={data.products}
                categories={data.categories}
                filterType="online_course"
                title="Online Courses"
                adminFetch={adminFetch}
                onRefresh={loadOverview}
              />
            )}
            {activeTab === 'digital' && (
              <AdminProductManager
                products={data.products}
                categories={data.categories}
                filterType="digital"
                title="Digital Products"
                adminFetch={adminFetch}
                onRefresh={loadOverview}
              />
            )}

            {/* 3. CATEGORIES */}
            {activeTab === 'categories' && (
              <AdminCategoryManager
                categories={data.categories}
                adminFetch={adminFetch}
                onRefresh={loadOverview}
              />
            )}

            {/* 4. ORDERS */}
            {activeTab === 'orders' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xl font-display font-bold text-[#0B1E3D]">Order Management</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        placeholder="Search Order ID or Phone..."
                        className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <select
                      value={orderStatusFilter}
                      onChange={(e) => setOrderStatusFilter(e.target.value)}
                      className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="all">All Statuses</option>
                      {['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(
                        (s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>

                {selectedOrder && (
                  <div className="bg-white border border-blue-200 rounded-xl p-5 space-y-4">
                    <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
                      <div>
                        <p className="font-mono font-bold text-base text-[#0B1E3D]">
                          {selectedOrder.orderId}
                        </p>
                        <p className="text-xs text-slate-600">
                          {selectedOrder.customerName} · {selectedOrder.phone} ·{' '}
                          {selectedOrder.fullAddress}, {selectedOrder.upazila},{' '}
                          {selectedOrder.district}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(null)}
                        className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                      <div className="space-y-1">
                        <p className="font-semibold text-slate-700">Order Status</p>
                        <select
                          value={selectedOrder.status}
                          onChange={(e) =>
                            void handleOrderMutation(selectedOrder.orderId, {
                              status: e.target.value as OrderStatus,
                            })
                          }
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                        >
                          {[
                            'Pending',
                            'Confirmed',
                            'Processing',
                            'Shipped',
                            'Delivered',
                            'Cancelled',
                          ].map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <p className="font-semibold text-slate-700">Payment Status</p>
                        <select
                          value={selectedOrder.paymentStatus}
                          onChange={(e) =>
                            void handleOrderMutation(selectedOrder.orderId, {
                              paymentStatus: e.target.value as PaymentStatus,
                            })
                          }
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                        >
                          {[
                            'Advance Unpaid',
                            'Payment Submitted',
                            'Advance Verified',
                            'COD Pending',
                            'Fully Paid',
                            'Refunded',
                          ].map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <p className="font-semibold text-slate-700">Pricing Summary</p>
                        <p className="font-mono text-slate-700 tabular-nums">
                          Total: {formatBDT(selectedOrder.totalCost)} · Advance:{' '}
                          {formatBDT(selectedOrder.advancePaymentRequired)} · COD:{' '}
                          {formatBDT(selectedOrder.remainingCodAmount)}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-700">
                        Private Admin Notes
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={adminNotesDraft}
                          onChange={(e) => setAdminNotesDraft(e.target.value)}
                          placeholder="Internal courier or verification note..."
                          className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            void handleOrderMutation(selectedOrder.orderId, {
                              adminNotes: adminNotesDraft,
                            })
                          }
                          className="px-3.5 py-1.5 rounded-lg bg-[#0B1E3D] text-white text-xs font-semibold cursor-pointer"
                        >
                          Save Note
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-slate-700">Order History</p>
                      <div className="max-h-40 overflow-y-auto space-y-1.5">
                        {selectedOrder.history.map((h, i) => (
                          <div
                            key={i}
                            className="px-3 py-2 rounded bg-slate-50 border border-slate-200 text-xs flex justify-between gap-2"
                          >
                            <span>
                              <strong>{h.status}</strong> — {h.note} ({h.updatedBy})
                            </span>
                            <span className="font-mono text-slate-400 shrink-0">
                              {formatDateTime(h.timestamp)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  {filteredOrders.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      No orders found matching your filter.
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Order ID</th>
                          <th className="px-4 py-3 font-semibold">Customer</th>
                          <th className="px-4 py-3 font-semibold text-right">Total</th>
                          <th className="px-4 py-3 font-semibold">Status</th>
                          <th className="px-4 py-3 font-semibold">Payment</th>
                          <th className="px-4 py-3 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredOrders.map((o) => (
                          <tr key={o.orderId} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono font-bold text-[#0B1E3D]">
                              {o.orderId}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-900">{o.customerName}</p>
                              <p className="font-mono text-slate-500">{o.phone}</p>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              {formatBDT(o.totalCost)}
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-800">{o.status}</td>
                            <td className="px-4 py-3 text-blue-700 font-medium">
                              {o.paymentStatus}
                            </td>
                            <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedOrder(o);
                                  setAdminNotesDraft(o.adminNotes || '');
                                }}
                                className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer"
                              >
                                Manage
                              </button>
                              {o.status === 'Pending' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleOrderMutation(o.orderId, { status: 'Confirmed' })
                                  }
                                  className="px-2.5 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                                >
                                  Confirm
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* 5. CUSTOMERS */}
            {activeTab === 'customers' && (
              <div className="space-y-4">
                <h2 className="text-xl font-display font-bold text-[#0B1E3D]">Customers</h2>
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  {data.customers.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Customer records appear automatically when orders are placed.
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Name</th>
                          <th className="px-4 py-3 font-semibold">Phone</th>
                          <th className="px-4 py-3 font-semibold">Location</th>
                          <th className="px-4 py-3 font-semibold text-right">Orders</th>
                          <th className="px-4 py-3 font-semibold text-right">Total Spend</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.customers.map((c) => (
                          <tr key={c.phone}>
                            <td className="px-4 py-3 font-medium text-[#0B1E3D]">{c.name}</td>
                            <td className="px-4 py-3 font-mono">{c.phone}</td>
                            <td className="px-4 py-3 text-slate-600">
                              {c.upazila}, {c.district}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              {c.totalOrders}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                              {formatBDT(c.totalSpent)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* 6. TRANSACTIONS (MANUAL PAYMENT VERIFICATION) */}
            {activeTab === 'transactions' && (
              <div className="space-y-4">
                <h2 className="text-xl font-display font-bold text-[#0B1E3D]">
                  Manual Payment Verification
                </h2>
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  {data.transactions.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      No manual advance transactions submitted yet.
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Order</th>
                          <th className="px-4 py-3 font-semibold">Method & TrxID</th>
                          <th className="px-4 py-3 font-semibold text-right">Amount</th>
                          <th className="px-4 py-3 font-semibold">Proof</th>
                          <th className="px-4 py-3 font-semibold">Status</th>
                          <th className="px-4 py-3 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.transactions.map((t) => (
                          <tr key={t.id}>
                            <td className="px-4 py-3">
                              <p className="font-mono font-bold text-[#0B1E3D]">{t.orderId}</p>
                              <p className="text-slate-500">
                                {t.customerName} · {t.senderNumber}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold">{t.methodName}</p>
                              <p className="font-mono text-blue-700">{t.transactionId}</p>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums font-bold">
                              {formatBDT(t.amount)}
                            </td>
                            <td className="px-4 py-3">
                              {t.proofUrl ? (
                                <a
                                  href={t.proofUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-700 hover:underline"
                                >
                                  View Screenshot
                                </a>
                              ) : (
                                <span className="text-slate-400">None</span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-semibold">{t.status}</td>
                            <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                              {t.status === 'Pending Verification' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleVerifyTransaction(t.id, 'Verified')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Verify</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleVerifyTransaction(t.id, 'Rejected')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                                  >
                                    <XCircle className="w-3 h-3" />
                                    <span>Reject</span>
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* 10. COUPONS */}
            {activeTab === 'coupons' && (
              <AdminCouponManager
                coupons={data.coupons}
                adminFetch={adminFetch}
                onRefresh={loadOverview}
              />
            )}

            {/* 11. INVENTORY */}
            {activeTab === 'inventory' && (
              <div className="space-y-4">
                <h2 className="text-xl font-display font-bold text-[#0B1E3D]">
                  Inventory & Stock Control
                </h2>
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Product</th>
                        <th className="px-4 py-3 font-semibold">SKU</th>
                        <th className="px-4 py-3 font-semibold text-right">Stock</th>
                        <th className="px-4 py-3 font-semibold text-right">Adjust</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.products.map((p) => {
                        const isLow =
                          p.productType === 'physical' &&
                          p.stock <= data.settings.deliveryPolicy.lowStockThreshold;
                        return (
                          <tr key={p.id}>
                            <td className="px-4 py-3 font-medium text-[#0B1E3D]">
                              {p.name}
                              {isLow && (
                                <span className="ml-2 text-rose-600 font-semibold">Low Stock</span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-500">{p.sku || '—'}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums font-bold">
                              {p.stock}
                            </td>
                            <td className="px-4 py-3 text-right space-x-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminFetch('/api/admin/products', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ ...p, stock: p.stock + 5 }),
                                  });
                                  await loadOverview();
                                }}
                                className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer"
                              >
                                +5 Stock
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 12. DELIVERY SETTINGS */}
            {activeTab === 'delivery' && settingsDraft && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-xl space-y-4">
                <h2 className="text-xl font-display font-bold text-[#0B1E3D]">Delivery Settings</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Outside Dhaka Fee (৳)
                    </label>
                    <input
                      type="number"
                      value={settingsDraft.deliveryPolicy.outsideDhakaFee}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          deliveryPolicy: {
                            ...settingsDraft.deliveryPolicy,
                            outsideDhakaFee: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Inside Dhaka Fee (৳)
                    </label>
                    <input
                      type="number"
                      value={settingsDraft.deliveryPolicy.insideDhakaFee}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          deliveryPolicy: {
                            ...settingsDraft.deliveryPolicy,
                            insideDhakaFee: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      COD Fee (৳)
                    </label>
                    <input
                      type="number"
                      value={settingsDraft.deliveryPolicy.codFee}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          deliveryPolicy: {
                            ...settingsDraft.deliveryPolicy,
                            codFee: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Low Stock Alert Threshold
                    </label>
                    <input
                      type="number"
                      value={settingsDraft.deliveryPolicy.lowStockThreshold}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          deliveryPolicy: {
                            ...settingsDraft.deliveryPolicy,
                            lowStockThreshold: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleSaveSettings({ deliveryPolicy: settingsDraft.deliveryPolicy })
                  }
                  className="px-5 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Delivery Policy
                </button>
              </div>
            )}

            {/* 13. PAYMENT SETTINGS */}
            {activeTab === 'payments' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-display font-bold text-[#0B1E3D]">
                    Payment Methods Configuration
                  </h2>
                  <p className="text-xs text-slate-500">
                    Enter your official merchant or personal bKash, Nagad, and bank numbers here.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pmDrafts.map((pm, idx) => (
                    <div
                      key={pm.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-display font-bold text-sm text-[#0B1E3D]">{pm.name}</h3>
                        <label className="inline-flex items-center gap-1.5 text-xs">
                          <input
                            type="checkbox"
                            checked={pm.active}
                            onChange={(e) => {
                              const next = [...pmDrafts];
                              next[idx] = { ...pm, active: e.target.checked };
                              setPmDrafts(next);
                            }}
                          />
                          <span>Active</span>
                        </label>
                      </div>
                      <input
                        type="text"
                        value={pm.accountNumber}
                        onChange={(e) => {
                          const next = [...pmDrafts];
                          next[idx] = { ...pm, accountNumber: e.target.value };
                          setPmDrafts(next);
                        }}
                        placeholder="Merchant / Account Number (leave blank if unconfigured)"
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                      <textarea
                        rows={2}
                        value={pm.instructions}
                        onChange={(e) => {
                          const next = [...pmDrafts];
                          next[idx] = { ...pm, instructions: e.target.value };
                          setPmDrafts(next);
                        }}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSavePaymentMethod(pmDrafts[idx])}
                        className="px-4 py-2 rounded-lg bg-[#0B1E3D] text-white text-xs font-semibold cursor-pointer"
                      >
                        Save {pm.name}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 14. WHATSAPP SETTINGS */}
            {activeTab === 'whatsapp' && settingsDraft && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-xl space-y-4">
                <h2 className="text-xl font-display font-bold text-[#0B1E3D]">
                  WhatsApp Integration Settings
                </h2>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Admin WhatsApp Number (Country code, no +)
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.whatsappNumber}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5 text-slate-700">
                  <p className="font-semibold text-[#0B1E3D]">
                    WhatsApp Business Cloud API Status:{' '}
                    {settingsDraft.whatsappCloudConfigured ? 'Configured' : 'Not Configured'}
                  </p>
                  <p>
                    Standard <code>wa.me</code> checkout opens WhatsApp with the customer&apos;s prefilled order summary so they can press Send. Automated server-side business alerts activate when <code>WHATSAPP_CLOUD_API_TOKEN</code> and <code>WHATSAPP_PHONE_NUMBER_ID</code> are set on the server.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleSaveSettings({ whatsappNumber: settingsDraft.whatsappNumber })
                  }
                  className="px-5 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                >
                  Save WhatsApp Number
                </button>
              </div>
            )}

            {/* 15. SOCIAL LINKS */}
            {activeTab === 'social' && settingsDraft && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-xl space-y-4">
                <h2 className="text-xl font-display font-bold text-[#0B1E3D]">
                  Official Social Media Links
                </h2>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Facebook Profile URL
                    </label>
                    <input
                      type="url"
                      value={settingsDraft.socialLinks.facebook}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          socialLinks: { ...settingsDraft.socialLinks, facebook: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Telegram Channel URL
                    </label>
                    <input
                      type="url"
                      value={settingsDraft.socialLinks.telegram}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          socialLinks: { ...settingsDraft.socialLinks, telegram: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      YouTube Channel URL
                    </label>
                    <input
                      type="url"
                      value={settingsDraft.socialLinks.youtube}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          socialLinks: { ...settingsDraft.socialLinks, youtube: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleSaveSettings({ socialLinks: settingsDraft.socialLinks })
                  }
                  className="px-5 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Social Links
                </button>
              </div>
            )}

            {/* 16. HOMEPAGE BANNER */}
            {activeTab === 'banner' && settingsDraft && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-4">
                <h2 className="text-xl font-display font-bold text-[#0B1E3D]">
                  Homepage Hero Banner
                </h2>
                <div className="space-y-3">
                  <input
                    type="text"
                    value={settingsDraft.heroBanner.badgeText}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        heroBanner: { ...settingsDraft.heroBanner, badgeText: e.target.value },
                      })
                    }
                    placeholder="Kicker label"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={settingsDraft.heroBanner.title}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        heroBanner: { ...settingsDraft.heroBanner, title: e.target.value },
                      })
                    }
                    placeholder="Hero headline"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <textarea
                    rows={3}
                    value={settingsDraft.heroBanner.subtitle}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        heroBanner: { ...settingsDraft.heroBanner, subtitle: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload New Banner Image</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleBannerUpload(f);
                        }}
                      />
                    </label>
                    <span className="text-xs font-mono text-slate-500 truncate">
                      {settingsDraft.heroBanner.imageUrl}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveSettings({ heroBanner: settingsDraft.heroBanner })}
                  className="px-5 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Hero Banner
                </button>
              </div>
            )}

            {/* 17. WEBSITE SETTINGS & 2FA */}
            {activeTab === 'website' && settingsDraft && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-xl font-display font-bold text-[#0B1E3D]">
                    Website Settings
                  </h2>
                  <div className="space-y-3 text-xs">
                    <input
                      type="text"
                      value={settingsDraft.storeName}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, storeName: e.target.value })
                      }
                      placeholder="Store Name"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={settingsDraft.tagline}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, tagline: e.target.value })
                      }
                      placeholder="Tagline"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={settingsDraft.topAnnouncement}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, topAnnouncement: e.target.value })
                      }
                      placeholder="Top delivery bar announcement"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                    <input
                      type="email"
                      value={settingsDraft.contactEmail}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, contactEmail: e.target.value })
                      }
                      placeholder="Contact Email"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSaveSettings(settingsDraft)}
                    className="px-5 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Website Settings
                  </button>
                </div>

                {/* Optional Two-Factor Authentication */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <Shield className="w-5 h-5 text-blue-700" />
                    <h3 className="text-lg font-display font-bold text-[#0B1E3D]">
                      Admin Two-Factor Authentication (2FA)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600">
                    Status:{' '}
                    <strong>
                      {settingsDraft.twoFactorEnabled ? 'Enabled (TOTP Active)' : 'Disabled'}
                    </strong>
                  </p>

                  {!settingsDraft.twoFactorEnabled ? (
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await adminFetch('/api/admin/security/2fa', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'generate' }),
                          });
                          if (res.ok) setTwoFaSetup(await res.json());
                        }}
                        className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                      >
                        Generate 2FA Secret Key
                      </button>

                      {twoFaSetup && (
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
                          <p>Add this key to Google Authenticator or Authy:</p>
                          <p className="font-mono font-bold text-[#0B1E3D] select-all">
                            {twoFaSetup.secret}
                          </p>
                          <div className="flex gap-2 pt-1">
                            <input
                              type="text"
                              maxLength={6}
                              value={twoFaVerifyCode}
                              onChange={(e) => setTwoFaVerifyCode(e.target.value)}
                              placeholder="Enter 6-digit code"
                              className="px-3 py-1.5 font-mono border border-slate-300 rounded"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await adminFetch('/api/admin/security/2fa', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ action: 'enable', code: twoFaVerifyCode }),
                                });
                                if (res.ok) {
                                  setTwoFaSetup(null);
                                  setTwoFaVerifyCode('');
                                  showToast('2FA enabled successfully.');
                                  await loadOverview();
                                } else {
                                  const parsed = await safeReadJson<{ error?: string }>(res);
                                  showToast(parsed.data?.error || 'Invalid code');
                                }
                              }}
                              className="px-3.5 py-1.5 rounded bg-emerald-600 text-white font-semibold cursor-pointer"
                            >
                              Activate 2FA
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await adminFetch('/api/admin/security/2fa', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'disable' }),
                        });
                        showToast('2FA disabled.');
                        await loadOverview();
                      }}
                      className="px-4 py-2 rounded-lg border border-rose-300 text-rose-700 text-xs font-semibold cursor-pointer"
                    >
                      Disable 2FA
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 18. ADMIN ACTIVITY LOGS */}
            {activeTab === 'logs' && (
              <div className="space-y-4">
                <h2 className="text-xl font-display font-bold text-[#0B1E3D]">
                  Admin Activity Logs
                </h2>
                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {data.activityLogs.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      No administrative actions logged yet.
                    </div>
                  ) : (
                    data.activityLogs.map((log) => (
                      <div key={log.id} className="px-4 py-3 flex justify-between gap-4 text-xs">
                        <div>
                          <p className="font-semibold text-[#0B1E3D]">
                            {log.action} · <span className="font-mono">{log.target}</span>
                          </p>
                          <p className="text-slate-600">
                            {log.details} — by {log.actor}
                          </p>
                        </div>
                        <span className="font-mono text-slate-400 shrink-0">
                          {formatDateTime(log.timestamp)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 19. DATABASE BACKUP */}
            {activeTab === 'backup' && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-4">
                <h2 className="text-xl font-display font-bold text-[#0B1E3D]">
                  Database Backup & Recovery
                </h2>
                <p className="text-sm text-slate-600">
                  Export a complete JSON snapshot of categories, products, orders, customers, transactions, coupons, payment configurations, and audit logs.
                </p>
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1 text-slate-700">
                  <p>
                    <strong>Firebase Project:</strong> luck-business-shop
                  </p>
                  <p className="font-mono">
                    <strong>RTDB URL:</strong> https://luck-business-shop-default-rtdb.firebaseio.com/
                  </p>
                  <p>
                    <strong>Last Manual Backup:</strong>{' '}
                    {data.lastBackupAt ? formatDateTime(data.lastBackupAt) : 'Not exported yet'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDownloadBackup()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1E3D] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Full JSON Backup</span>
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
