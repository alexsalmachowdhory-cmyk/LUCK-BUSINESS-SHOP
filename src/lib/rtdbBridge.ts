import { get, ref, remove, set, update } from 'firebase/database';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PUBLIC_SETTINGS,
} from '../data/seedData';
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
import { ADMIN_UID, auth, rtdb, uploadProductImageToFirebaseStorage } from './firebase';
import { normalizeProductImages } from '../components/ProductVisual';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function toSortedList<T>(val: Record<string, T> | null | undefined): T[] {
  if (!val || typeof val !== 'object') return [];
  return Object.values(val);
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `item-${Date.now()}`
  );
}

async function ensureRtdbDefaults(): Promise<void> {
  if (!rtdb) return;
  const catsSnap = await get(ref(rtdb, 'categories'));
  if (!catsSnap.exists()) {
    const catMap: Record<string, Category> = {};
    for (const c of DEFAULT_CATEGORIES) catMap[c.id] = c;
    await set(ref(rtdb, 'categories'), catMap);
  }
  const pmSnap = await get(ref(rtdb, 'paymentMethods'));
  if (!pmSnap.exists()) {
    const pmMap: Record<string, PaymentMethodConfig> = {};
    for (const pm of DEFAULT_PAYMENT_METHODS) pmMap[pm.id] = pm;
    await set(ref(rtdb, 'paymentMethods'), pmMap);
  }
  const settingsSnap = await get(ref(rtdb, 'settings/public'));
  if (!settingsSnap.exists()) {
    await set(ref(rtdb, 'settings/public'), DEFAULT_PUBLIC_SETTINGS);
  }
}

async function appendRtdbLog(actor: string, action: string, target: string, details: string) {
  if (!rtdb) return;
  const id = `log-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  const entry: ActivityLog = {
    id,
    actor,
    action,
    target,
    details,
    timestamp: Date.now(),
  };
  await set(ref(rtdb, `activityLogs/${id}`), entry);
}

function computeStats(
  orders: Order[],
  products: Product[],
  settings: PublicSettings
): AdminStats {
  const nonCancelled = orders.filter((o) => o.status !== 'Cancelled');
  const totalSales = nonCancelled.reduce((s, o) => s + (o.totalCost || 0), 0);
  const advancePaymentsVerified = nonCancelled
    .filter((o) => o.paymentStatus === 'Advance Verified' || o.paymentStatus === 'Fully Paid')
    .reduce((s, o) => s + (o.advancePaymentRequired || 0), 0);
  const advancePaymentsPending = nonCancelled
    .filter((o) => o.paymentStatus === 'Advance Unpaid' || o.paymentStatus === 'Payment Submitted')
    .reduce((s, o) => s + (o.advancePaymentRequired || 0), 0);
  const outstandingCod = nonCancelled
    .filter((o) => o.status !== 'Delivered')
    .reduce((s, o) => s + (o.remainingCodAmount || 0), 0);

  const threshold = settings.deliveryPolicy?.lowStockThreshold ?? 5;
  const lowStockProducts = products.filter(
    (p) => p.productType === 'physical' && p.stock <= threshold
  ).length;

  const statuses: OrderStatus[] = [
    'Pending',
    'Confirmed',
    'Processing',
    'Shipped',
    'Delivered',
    'Cancelled',
  ];
  const ordersByStatus = statuses.map((status) => ({
    status,
    count: orders.filter((o) => o.status === status).length,
  }));

  const dayMap = new Map<string, { sales: number; orders: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
    dayMap.set(d, { sales: 0, orders: 0 });
  }
  for (const o of nonCancelled) {
    const d = new Date(o.createdAt || Date.now()).toISOString().slice(0, 10);
    if (dayMap.has(d)) {
      const cur = dayMap.get(d)!;
      cur.sales += o.totalCost || 0;
      cur.orders += 1;
    }
  }
  const salesByDay = Array.from(dayMap.entries()).map(([date, v]) => ({
    date,
    sales: v.sales,
    orders: v.orders,
  }));

  return {
    totalOrders: orders.length,
    pendingOrders: orders.filter((o) => o.status === 'Pending').length,
    confirmedOrders: orders.filter((o) => o.status === 'Confirmed').length,
    deliveredOrders: orders.filter((o) => o.status === 'Delivered').length,
    cancelledOrders: orders.filter((o) => o.status === 'Cancelled').length,
    totalSales,
    advancePaymentsVerified,
    advancePaymentsPending,
    outstandingCod,
    totalProducts: products.length,
    lowStockProducts,
    salesByDay,
    ordersByStatus,
  };
}

export async function fetchStorefrontFromRtdb(): Promise<{
  categories: Category[];
  products: Product[];
  paymentMethods: PaymentMethodConfig[];
  settings: PublicSettings;
} | null> {
  if (!rtdb) return null;
  try {
    const [catsSnap, prodsSnap, pmSnap, setSnap] = await Promise.all([
      get(ref(rtdb, 'categories')),
      get(ref(rtdb, 'products')),
      get(ref(rtdb, 'paymentMethods')),
      get(ref(rtdb, 'settings/public')),
    ]);

    const rawCats = toSortedList<Category>(catsSnap.val());
    const categories = (rawCats.length > 0 ? rawCats : DEFAULT_CATEGORIES)
      .filter((c) => c.active !== false)
      .sort((a, b) => a.order - b.order);

    const products = toSortedList<Product>(prodsSnap.val())
      .map((p) => ({ ...p, images: normalizeProductImages(p.images) }))
      .filter((p) => p.status !== 'draft')
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    const rawPms = toSortedList<PaymentMethodConfig>(pmSnap.val());
    const paymentMethods = (rawPms.length > 0 ? rawPms : DEFAULT_PAYMENT_METHODS).filter(
      (m) => m.active !== false
    );

    const settings: PublicSettings = setSnap.exists()
      ? { ...DEFAULT_PUBLIC_SETTINGS, ...(setSnap.val() as Partial<PublicSettings>) }
      : DEFAULT_PUBLIC_SETTINGS;

    return { categories, products, paymentMethods, settings };
  } catch {
    return null;
  }
}

export async function executeAdminRtdbFallback(
  url: string,
  init: RequestInit | undefined,
  actorEmail: string
): Promise<Response> {
  if (auth) {
    await auth.authStateReady();
  }
  if (!rtdb || !auth?.currentUser || auth.currentUser.uid !== ADMIN_UID) {
    return jsonResponse(
      {
        error:
          'Backend API server is unreachable. Please sign in with your Firebase Administrator account.',
      },
      401
    );
  }

  const db = rtdb;

  const method = (init?.method || 'GET').toUpperCase();
  const body =
    typeof init?.body === 'string' && init.body.trim()
      ? (JSON.parse(init.body) as Record<string, unknown>)
      : {};

  try {
    await ensureRtdbDefaults();

    if (url === '/api/admin/overview' && method === 'GET') {
      const [catsSnap, prodsSnap, ordersSnap, custSnap, trxSnap, coupSnap, pmSnap, setSnap, logsSnap, privSnap] =
        await Promise.all([
          get(ref(rtdb, 'categories')),
          get(ref(rtdb, 'products')),
          get(ref(rtdb, 'orders')),
          get(ref(rtdb, 'customers')),
          get(ref(rtdb, 'transactions')),
          get(ref(rtdb, 'coupons')),
          get(ref(rtdb, 'paymentMethods')),
          get(ref(rtdb, 'settings/public')),
          get(ref(rtdb, 'activityLogs')),
          get(ref(rtdb, 'settings/private/lastBackupAt')),
        ]);

      const categories = toSortedList<Category>(catsSnap.val()).sort((a, b) => a.order - b.order);
      const products = toSortedList<Product>(prodsSnap.val())
        .map((p) => ({ ...p, images: normalizeProductImages(p.images) }))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      const orders = toSortedList<Order>(ordersSnap.val()).sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
      );
      const customers = toSortedList<CustomerSummary>(custSnap.val()).sort(
        (a, b) => (b.lastOrderAt || 0) - (a.lastOrderAt || 0)
      );
      const transactions = toSortedList<PaymentTransaction>(trxSnap.val()).sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
      );
      const coupons = toSortedList<Coupon>(coupSnap.val()).sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
      );
      const paymentMethods = toSortedList<PaymentMethodConfig>(pmSnap.val());
      const settings: PublicSettings = setSnap.exists()
        ? { ...DEFAULT_PUBLIC_SETTINGS, ...(setSnap.val() as Partial<PublicSettings>) }
        : DEFAULT_PUBLIC_SETTINGS;
      const activityLogs = toSortedList<ActivityLog>(logsSnap.val())
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
        .slice(0, 100);

      return jsonResponse({
        stats: computeStats(orders, products, settings),
        orders,
        products,
        categories,
        customers,
        transactions,
        coupons,
        paymentMethods,
        settings,
        lastBackupAt: privSnap.exists() ? Number(privSnap.val()) : null,
        activityLogs,
      });
    }

    if (url === '/api/admin/upload' && method === 'POST') {
      const dataUrl = String(body.dataUrl || '');
      const fileName = String(body.fileName || 'image.jpg');
      try {
        const resFetch = await fetch(dataUrl);
        const blob = await resFetch.blob();
        const file = new File([blob], fileName, { type: blob.type || 'image/jpeg' });
        const uploadedUrl = await uploadProductImageToFirebaseStorage(file, 'public/products');
        return jsonResponse({ url: uploadedUrl || dataUrl });
      } catch {
        return jsonResponse({ url: dataUrl });
      }
    }

    if (url === '/api/admin/products' && method === 'POST') {
      const now = Date.now();
      const id =
        typeof body.id === 'string' && body.id
          ? body.id
          : `prod-${now}-${Math.random().toString(16).slice(2, 6)}`;
      const existingSnap = await get(ref(db, `products/${id}`));
      const existing = existingSnap.exists() ? (existingSnap.val() as Product) : null;
      const rawSaved: Product = {
        ...(existing || {}),
        ...(body as unknown as Product),
        id,
        images: normalizeProductImages(body.images ?? existing?.images),
        slug: existing?.slug || slugify(String(body.name || id)),
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      const saved = JSON.parse(JSON.stringify(rawSaved)) as Product;
      await set(ref(db, `products/${id}`), saved);
      await appendRtdbLog(actorEmail, existing ? 'Updated Product' : 'Added Product', id, saved.name);
      return jsonResponse(saved);
    }

    if (url.startsWith('/api/admin/products/') && method === 'DELETE') {
      const id = url.split('/').pop() || '';
      await remove(ref(rtdb, `products/${id}`));
      await appendRtdbLog(actorEmail, 'Deleted Product', id, id);
      return jsonResponse({ deleted: true });
    }

    if (url === '/api/admin/categories' && method === 'POST') {
      const now = Date.now();
      const id =
        typeof body.id === 'string' && body.id
          ? body.id
          : `cat-${now}-${Math.random().toString(16).slice(2, 6)}`;
      const existingSnap = await get(ref(rtdb, `categories/${id}`));
      const existing = existingSnap.exists() ? (existingSnap.val() as Category) : null;
      const saved: Category = {
        id,
        name: String(body.name || ''),
        slug: existing?.slug || slugify(String(body.name || id)),
        description: String(body.description || ''),
        iconName: String(body.iconName || 'Package'),
        order: Number(body.order ?? existing?.order ?? 99),
        active: body.active !== undefined ? Boolean(body.active) : true,
        createdAt: existing?.createdAt || now,
      };
      await set(ref(rtdb, `categories/${id}`), saved);
      await appendRtdbLog(actorEmail, 'Saved Category', id, saved.name);
      return jsonResponse(saved);
    }

    if (url === '/api/admin/categories/reorder' && method === 'POST') {
      const orderedIds = Array.isArray(body.orderedIds) ? (body.orderedIds as string[]) : [];
      await Promise.all(
        orderedIds.map((cid, idx) => update(ref(db, `categories/${cid}`), { order: idx + 1 }))
      );
      return jsonResponse({ ok: true });
    }

    if (url.startsWith('/api/admin/categories/') && method === 'DELETE') {
      const id = url.split('/').pop() || '';
      await remove(ref(rtdb, `categories/${id}`));
      await appendRtdbLog(actorEmail, 'Deleted Category', id, id);
      return jsonResponse({ deleted: true });
    }

    if (url.startsWith('/api/admin/orders/') && method === 'PATCH') {
      const orderId = url.split('/').pop() || '';
      const orderSnap = await get(ref(rtdb, `orders/${orderId}`));
      if (!orderSnap.exists()) return jsonResponse({ error: 'Order not found.' }, 404);
      const order = orderSnap.val() as Order;
      const patch: Partial<Order> = { updatedAt: Date.now() };
      if (body.status) patch.status = body.status as OrderStatus;
      if (body.paymentStatus) patch.paymentStatus = body.paymentStatus as PaymentStatus;
      if (body.adminNotes !== undefined) patch.adminNotes = String(body.adminNotes);
      const nextHistory = [
        ...(order.history || []),
        {
          status: (body.status as OrderStatus) || order.status,
          paymentStatus: (body.paymentStatus as PaymentStatus) || order.paymentStatus,
          note: String(body.note || 'Updated from Admin Dashboard'),
          updatedBy: actorEmail,
          timestamp: Date.now(),
        },
      ];
      patch.history = nextHistory;
      await update(ref(rtdb, `orders/${orderId}`), patch);
      await appendRtdbLog(actorEmail, 'Updated Order', orderId, String(patch.status || order.status));
      return jsonResponse({ ...order, ...patch });
    }

    if (url.startsWith('/api/admin/transactions/') && url.endsWith('/verify') && method === 'POST') {
      const trxId = url.split('/')[4] || '';
      const trxSnap = await get(ref(rtdb, `transactions/${trxId}`));
      if (!trxSnap.exists()) return jsonResponse({ error: 'Transaction not found.' }, 404);
      const trx = trxSnap.val() as PaymentTransaction;
      const decision = body.decision === 'Rejected' ? 'Rejected' : 'Verified';
      await update(ref(rtdb, `transactions/${trxId}`), {
        status: decision,
        verifiedBy: actorEmail,
        verifiedAt: Date.now(),
      });
      await update(ref(rtdb, `orders/${trx.orderId}`), {
        paymentStatus: decision === 'Verified' ? 'Advance Verified' : 'Advance Unpaid',
        status: decision === 'Verified' ? 'Confirmed' : 'Pending',
        updatedAt: Date.now(),
      });
      return jsonResponse({ ok: true, decision });
    }

    if (url === '/api/admin/coupons' && method === 'POST') {
      const id =
        typeof body.id === 'string' && body.id
          ? body.id
          : `coup-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
      const saved: Coupon = {
        id,
        code: String(body.code || '').toUpperCase(),
        discountType: body.discountType === 'percent' ? 'percent' : 'fixed',
        discountValue: Number(body.discountValue || 0),
        minOrderAmount: Number(body.minOrderAmount || 0),
        maxUses: Number(body.maxUses || 100),
        usedCount: Number(body.usedCount || 0),
        active: body.active !== undefined ? Boolean(body.active) : true,
        createdAt: Number(body.createdAt || Date.now()),
      };
      await set(ref(rtdb, `coupons/${id}`), saved);
      return jsonResponse(saved);
    }

    if (url.startsWith('/api/admin/coupons/') && method === 'DELETE') {
      const id = url.split('/').pop() || '';
      await remove(ref(rtdb, `coupons/${id}`));
      return jsonResponse({ deleted: true });
    }

    if (url === '/api/admin/payment-methods' && method === 'POST') {
      const id =
        typeof body.id === 'string' && body.id
          ? body.id
          : `pm-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
      const saved: PaymentMethodConfig = {
        id,
        name: String(body.name || ''),
        type: body.type === 'bank' || body.type === 'cod' ? body.type : 'mobile_wallet',
        accountNumber: String(body.accountNumber || ''),
        accountType: String(body.accountType || ''),
        instructions: String(body.instructions || ''),
        active: body.active !== undefined ? Boolean(body.active) : true,
      };
      await set(ref(rtdb, `paymentMethods/${id}`), saved);
      return jsonResponse(saved);
    }

    if (url === '/api/admin/settings' && method === 'PUT') {
      const currentSnap = await get(ref(rtdb, 'settings/public'));
      const current = currentSnap.exists()
        ? { ...DEFAULT_PUBLIC_SETTINGS, ...(currentSnap.val() as Partial<PublicSettings>) }
        : DEFAULT_PUBLIC_SETTINGS;
      const merged = { ...current, ...(body as Partial<PublicSettings>) };
      await set(ref(rtdb, 'settings/public'), merged);
      await appendRtdbLog(actorEmail, 'Updated Store Settings', 'settings', 'Saved via Firebase RTDB');
      return jsonResponse(merged);
    }

    if (url === '/api/admin/backup' && method === 'GET') {
      const rootSnap = await get(ref(rtdb, '/'));
      await set(ref(rtdb, 'settings/private/lastBackupAt'), Date.now());
      return jsonResponse({
        exportedAt: new Date().toISOString(),
        projectId: 'luck-business-shop',
        data: rootSnap.val() || {},
      });
    }

    return jsonResponse({ error: 'Unsupported endpoint in static mode.' }, 404);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Firebase RTDB error.';
    return jsonResponse(
      {
        error: `${msg} — Check that database.rules.json is deployed to luck-business-shop Realtime Database.`,
      },
      500
    );
  }
}
