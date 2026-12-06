import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_COUPONS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PRODUCTS,
  DEFAULT_PUBLIC_SETTINGS,
} from './src/data/seedData.ts';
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
  TrackedOrderView,
} from './src/types/marketplace.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, '.data');
const STORE_FILE = path.resolve(DATA_DIR, 'store.json');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
const PUBLIC_UPLOAD_DIR = path.resolve(UPLOAD_DIR, 'public');
const PROOF_UPLOAD_DIR = path.resolve(UPLOAD_DIR, 'proofs');

const ADMIN_UID = process.env.VITE_ADMIN_UID || 'oDePkDBIg5SpVeR4NeHixjEQkLP2';
const FIREBASE_PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || 'luck-business-shop';
const FIREBASE_WEB_API_KEY =
  process.env.FIREBASE_WEB_API_KEY ||
  process.env.VITE_FIREBASE_API_KEY ||
  'AIzaSyA21n95HUv--WDQb6uNH5biuV_iobFj17o';
for (const dir of [DATA_DIR, UPLOAD_DIR, PUBLIC_UPLOAD_DIR, PROOF_UPLOAD_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function resolveSessionSecret(): string {
  if (process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.trim()) {
    return process.env.ADMIN_SESSION_SECRET.trim();
  }
  const secretFile = path.resolve(DATA_DIR, 'session-secret.key');
  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf-8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, 'utf-8');
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = resolveSessionSecret();

interface StoreDatabase {
  categories: Record<string, Category>;
  products: Record<string, Product>;
  protectedDigitalFiles: Record<string, { storagePath: string; licenseText: string }>;
  orders: Record<string, Order>;
  customers: Record<string, CustomerSummary>;
  transactions: Record<string, PaymentTransaction>;
  coupons: Record<string, Coupon>;
  paymentMethods: Record<string, PaymentMethodConfig>;
  settings: {
    public: PublicSettings;
    private: {
      twoFactorSecret?: string;
      lastBackupAt?: number;
    };
  };
  activityLogs: ActivityLog[];
}

interface AdminAuthRecord {
  email: string;
  passwordHash: string; // scrypt salt:hash
  claimedAt: number;
}

function createInitialStore(): StoreDatabase {
  const categories: Record<string, Category> = {};
  for (const c of DEFAULT_CATEGORIES) categories[c.id] = c;

  const products: Record<string, Product> = {};
  const protectedDigitalFiles: Record<string, { storagePath: string; licenseText: string }> = {};
  for (const p of DEFAULT_PRODUCTS) {
    products[p.id] = p;
    if (p.productType === 'digital') {
      protectedDigitalFiles[p.id] = {
        storagePath: `protected/digital/${p.slug}-verified-package.zip`,
        licenseText: `LUCK BUSINESS SHOP — Authorized Commercial Digital License for ${p.name}`,
      };
    }
  }

  const paymentMethods: Record<string, PaymentMethodConfig> = {};
  for (const pm of DEFAULT_PAYMENT_METHODS) paymentMethods[pm.id] = pm;

  const coupons: Record<string, Coupon> = {};
  for (const cp of DEFAULT_COUPONS) coupons[cp.id] = cp;

  return {
    categories,
    products,
    protectedDigitalFiles,
    orders: {},
    customers: {},
    transactions: {},
    coupons,
    paymentMethods,
    settings: {
      public: {
        ...DEFAULT_PUBLIC_SETTINGS,
        whatsappCloudConfigured: Boolean(
          process.env.WHATSAPP_CLOUD_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
        ),
      },
      private: {},
    },
    activityLogs: [],
  };
}

function loadStore(): StoreDatabase {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as StoreDatabase;
      parsed.settings.public.whatsappCloudConfigured = Boolean(
        process.env.WHATSAPP_CLOUD_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
      );
      return parsed;
    }
  } catch (err) {
    console.error('Failed to read store file, initializing fresh store:', err);
  }
  const initial = createInitialStore();
  saveStore(initial);
  return initial;
}

function saveStore(store: StoreDatabase) {
  const tempFile = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tempFile, STORE_FILE);
}

// Serialized async lock for atomic stock/order mutations
let lockChain = Promise.resolve();
function withStoreLock<T>(fn: (store: StoreDatabase) => Promise<T> | T): Promise<T> {
  const next = lockChain.then(async () => {
    const store = loadStore();
    const result = await fn(store);
    saveStore(store);
    return result;
  });
  lockChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function cleanText(input: string, maxLen = 500): string {
  return input
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeBDPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('880') && digits.length === 13) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('1') && digits.length === 10) {
    return `0${digits}`;
  }
  return digits;
}

function isValidSafeImageUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/') || url.startsWith('/assets/') || url.startsWith('/uploads/')) {
    return true;
  }
  if (/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url) && url.length <= 800_000) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPasswordHash(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function signToken(payload: Record<string, unknown>, ttlMs: number): string {
  const fullPayload = { ...payload, exp: Date.now() + ttlMs };
  const data = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken<T extends { exp: number }>(token: string): T | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf-8')) as T;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

// RFC 6238 TOTP generator/verifier for optional Admin 2FA
function generateBase32Secret(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes = crypto.randomBytes(20);
  let bits = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  let out = '';
  for (let i = 0; i + 5 <= bits.length; i += 5) {
    out += alphabet[parseInt(bits.slice(i, i + 5), 2)];
  }
  return out;
}

function decodeBase32(secret: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (const char of clean) {
    const idx = alphabet.indexOf(char);
    if (idx !== -1) bits += idx.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

function computeTotpCode(secret: string, counterOffset = 0): string {
  const key = decodeBase32(secret);
  const counter = Math.floor(Date.now() / 30000) + counterOffset;
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
}

function verifyTotpCode(secret: string, code: string): boolean {
  const clean = code.replace(/\D/g, '');
  if (clean.length !== 6) return false;
  for (const offset of [-1, 0, 1]) {
    if (computeTotpCode(secret, offset) === clean) return true;
  }
  return false;
}

// Simple in-memory sliding window rate limiter
const rateBuckets = new Map<string, number[]>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const recent = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }
    recent.push(now);
    rateBuckets.set(key, recent);
    next();
  };
}

let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function fetchGoogleFirebaseCerts(): Promise<Record<string, string>> {
  if (cachedGoogleCerts && Date.now() < cachedGoogleCerts.expiresAt) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) return {};
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  cachedGoogleCerts = { certs, expiresAt: Date.now() + ttlMs };
  return certs;
}

async function verifyFirebaseJwtWithGoogleCerts(
  idToken: string
): Promise<{ uid: string; email: string } | null> {
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf-8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf-8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      email?: string;
      exp?: number;
      iat?: number;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (!payload.sub || payload.sub !== ADMIN_UID) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) return null;

    const certs = await fetchGoogleFirebaseCerts();
    const pem = certs[header.kid];
    if (!pem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    const valid = verifier.verify(pem, parts[2], 'base64url');
    if (!valid) return null;

    return { uid: payload.sub, email: payload.email || 'admin@luckbusinessshop' };
  } catch {
    return null;
  }
}

async function verifyFirebaseIdToken(idToken: string): Promise<{ uid: string; email: string } | null> {
  if (FIREBASE_WEB_API_KEY) {
    try {
      const response = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
          FIREBASE_WEB_API_KEY
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );
      if (response.ok) {
        const data = (await response.json()) as {
          users?: Array<{ localId: string; email?: string }>;
        };
        const user = data.users?.[0];
        if (user && user.localId === ADMIN_UID) {
          return { uid: user.localId, email: user.email || 'admin@luckbusinessshop' };
        }
        return null;
      }
    } catch {
      // Fall through to Google X.509 certificate verification
    }
  }
  return verifyFirebaseJwtWithGoogleCerts(idToken);
}

interface AdminRequest extends Request {
  adminActor?: string;
}

async function requireAdmin(req: AdminRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();

  // Check HMAC server session token first
  const session = verifyToken<{ role: string; email: string; twoFactorVerified: boolean; exp: number }>(
    token
  );
  if (session && session.role === 'admin') {
    const store = loadStore();
    if (store.settings.public.twoFactorEnabled && !session.twoFactorVerified) {
      res.status(403).json({ error: 'Two-factor authentication verification required.' });
      return;
    }
    req.adminActor = session.email;
    next();
    return;
  }

  // Otherwise verify Firebase Auth ID token
  const fbUser = await verifyFirebaseIdToken(token);
  if (fbUser) {
    const store = loadStore();
    if (store.settings.public.twoFactorEnabled) {
      const twoFaHeader = String(req.headers['x-admin-2fa-token'] || '');
      const verified2Fa = verifyToken<{ uid: string; twoFactorVerified: boolean; exp: number }>(
        twoFaHeader
      );
      if (!verified2Fa || verified2Fa.uid !== fbUser.uid || !verified2Fa.twoFactorVerified) {
        res.status(403).json({ error: 'Two-factor authentication verification required.' });
        return;
      }
    }
    req.adminActor = fbUser.email;
    next();
    return;
  }

  res.status(401).json({ error: 'Invalid or expired administrator credentials.' });
}

function logActivity(store: StoreDatabase, actor: string, action: string, target: string, details: string) {
  const entry: ActivityLog = {
    id: `log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    actor,
    action,
    target,
    details,
    timestamp: Date.now(),
  };
  store.activityLogs.unshift(entry);
  if (store.activityLogs.length > 300) {
    store.activityLogs = store.activityLogs.slice(0, 300);
  }
}

function buildWhatsAppOrderUrl(order: Order, whatsappNumber: string): string {
  const cleanNum = whatsappNumber.replace(/\D/g, '') || '8801871112798';
  const itemLines = order.items
    .map((item) => `- ${item.name} x${item.quantity} (৳${item.lineTotal.toLocaleString('en-US')})`)
    .join('\n');

  const lines = [
    `*LUCK BUSINESS SHOP — New Order*`,
    `Order ID: ${order.orderId}`,
    `Customer Name: ${order.customerName}`,
    `Phone Number: ${order.phone}`,
    `Address: ${order.fullAddress}, ${order.upazila}, ${order.district}`,
    `Payment Method: ${order.paymentMethodName}`,
    order.transactionId ? `Advance TrxID: ${order.transactionId}` : null,
    ``,
    `*Items Ordered:*`,
    itemLines,
    ``,
    `Product Price: ৳${order.subtotal.toLocaleString('en-US')}`,
    order.couponDiscount > 0
      ? `Coupon Discount (${order.couponCode}): -৳${order.couponDiscount.toLocaleString('en-US')}`
      : null,
    `Delivery Fee: ৳${order.deliveryFee.toLocaleString('en-US')}`,
    `COD Fee: ৳${order.codFee.toLocaleString('en-US')}`,
    `Advance Payment: ৳${order.advancePaymentRequired.toLocaleString('en-US')}`,
    `Remaining COD Amount: ৳${order.remainingCodAmount.toLocaleString('en-US')}`,
    `Total Customer Cost: ৳${order.totalCost.toLocaleString('en-US')}`,
    order.instructions ? `Instructions: ${order.instructions}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  return `https://wa.me/${cleanNum}?text=${encodeURIComponent(lines)}`;
}

async function notifyWhatsAppBusinessCloud(order: Order) {
  const token = process.env.WHATSAPP_CLOUD_API_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const adminPhone = (process.env.ADMIN_WHATSAPP_NUMBER || '8801871112798').replace(/\D/g, '');
  if (!token || !phoneNumberId) return;

  try {
    await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: adminPhone,
        type: 'text',
        text: {
          body: `New Order ${order.orderId} from ${order.customerName} (${order.phone}). Total: ৳${order.totalCost}, Advance: ৳${order.advancePaymentRequired}, Remaining COD: ৳${order.remainingCodAmount}.`,
        },
      }),
    });
  } catch (err) {
    console.error('WhatsApp Cloud API notification failed (non-blocking):', err);
  }
}

function getEffectiveProductPrice(product: Product): number {
  if (
    typeof product.discountPrice === 'number' &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price
  ) {
    return product.discountPrice;
  }
  return product.price;
}

function getAdminAuthRecord(): AdminAuthRecord | null {
  try {
    if (fs.existsSync(ADMIN_AUTH_FILE)) {
      return JSON.parse(fs.readFileSync(ADMIN_AUTH_FILE, 'utf-8')) as AdminAuthRecord;
    }
  } catch {
    return null;
  }
  return null;
}

// Validation schemas
const OrderSubmitSchema = z.object({
  customerName: z.string().min(2).max(100),
  phone: z.string().min(10).max(16),
  district: z.string().min(2).max(60),
  upazila: z.string().min(2).max(80),
  fullAddress: z.string().min(5).max(300),
  instructions: z.string().max(300).optional().default(''),
  paymentMethodId: z.string().min(1).max(60),
  transactionId: z.string().max(80).optional().default(''),
  paymentSenderNumber: z.string().max(20).optional().default(''),
  paymentProofUrl: z.string().max(300).optional().default(''),
  couponCode: z.string().max(40).optional().default(''),
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(80),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1)
    .max(30),
});

const TrackOrderSchema = z.object({
  orderId: z.string().min(4).max(40),
  phone: z.string().min(8).max(18),
});

const PaymentSubmitSchema = z.object({
  orderId: z.string().min(4).max(40),
  phone: z.string().min(8).max(18),
  methodId: z.string().min(1).max(60),
  transactionId: z.string().min(3).max(80),
  senderNumber: z.string().min(8).max(18),
  proofUrl: z.string().max(300).optional().default(''),
});

const ProductUpsertSchema = z.object({
  id: z.string().max(80).optional(),
  name: z.string().min(2).max(220),
  description: z.string().min(5).max(5000),
  categoryId: z.string().min(1).max(80),
  productType: z.enum(['physical', 'digital', 'ai_subscription', 'online_course']),
  price: z.number().min(0).max(10000000),
  discountPrice: z.number().min(0).max(10000000).optional(),
  costPrice: z.number().min(0).max(10000000).optional(),
  stock: z.number().int().min(0).max(100000),
  images: z.array(z.string().max(800_000)).max(8).default([]),
  featured: z.boolean().default(false),
  isNewArrival: z.boolean().optional().default(false),
  isSpecialOffer: z.boolean().optional().default(false),
  status: z.enum(['active', 'draft', 'sold_out']).default('active'),
  sku: z.string().max(60).optional(),
  serviceName: z.string().max(60).optional(),
  planName: z.string().max(80).optional(),
  duration: z.string().max(60).optional(),
  deliveryInstructions: z.string().max(500).optional(),
  complianceNote: z.string().max(500).optional(),
  instructorName: z.string().max(100).optional(),
  courseDuration: z.string().max(80).optional(),
  courseLanguage: z.string().max(60).optional(),
  courseDetails: z.array(z.string().max(250)).max(20).optional(),
  digitalFormat: z.string().max(80).optional(),
  fileSizeLabel: z.string().max(40).optional(),
  protectedStoragePath: z.string().max(300).optional(),
});

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '8mb' }));

  // Serve safe uploaded images
  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      dotfiles: 'deny',
      index: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      firebaseClientConfigured: Boolean(FIREBASE_WEB_API_KEY),
      databaseUrl:
        process.env.VITE_FIREBASE_DATABASE_URL ||
        'https://luck-business-shop-default-rtdb.firebaseio.com',
      timestamp: Date.now(),
    });
  });

  // Public Storefront Bootstrap (Strictly omits orders, customers, transactions, admin logs, private paths)
  app.get('/api/storefront', (_req, res) => {
    const store = loadStore();
    const categories = Object.values(store.categories)
      .filter((c) => c.active)
      .sort((a, b) => a.order - b.order);

    const products = Object.values(store.products)
      .filter((p) => p.status !== 'draft')
      .sort((a, b) => b.createdAt - a.createdAt);

    const paymentMethods = Object.values(store.paymentMethods).filter((m) => m.active);

    res.json({
      categories,
      products,
      paymentMethods,
      settings: store.settings.public,
      firebaseConfigured: Boolean(FIREBASE_WEB_API_KEY),
    });
  });

  // Validate coupon without exposing all coupons
  app.post('/api/coupons/validate', rateLimit(20, 60_000), (req, res) => {
    const code = cleanText(String(req.body?.code || ''), 40).toUpperCase();
    const subtotal = Number(req.body?.subtotal || 0);
    if (!code) {
      res.status(400).json({ error: 'Please enter a coupon code.' });
      return;
    }
    const store = loadStore();
    const coupon = Object.values(store.coupons).find(
      (c) => c.active && c.code.toUpperCase() === code
    );
    if (!coupon) {
      res.status(404).json({ error: 'Invalid or inactive coupon code.' });
      return;
    }
    if (coupon.expiresAt && Date.now() > coupon.expiresAt) {
      res.status(400).json({ error: 'This coupon has expired.' });
      return;
    }
    if (coupon.usedCount >= coupon.maxUses) {
      res.status(400).json({ error: 'Coupon usage limit has been reached.' });
      return;
    }
    if (subtotal < coupon.minOrderAmount) {
      res.status(400).json({
        error: `Minimum order of ৳${coupon.minOrderAmount.toLocaleString('en-US')} required for ${coupon.code}.`,
      });
      return;
    }
    const discount =
      coupon.discountType === 'percent'
        ? Math.round((subtotal * coupon.discountValue) / 100)
        : Math.min(coupon.discountValue, subtotal);

    res.json({
      valid: true,
      code: coupon.code,
      discount,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
    });
  });

  // Upload payment proof image (public checkout/tracking, strict size & MIME check)
  app.post('/api/payments/upload-proof', rateLimit(15, 60_000), (req, res) => {
    const { dataUrl, fileName } = req.body as { dataUrl?: string; fileName?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Image file data is required.' });
      return;
    }
    const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are allowed.' });
      return;
    }
    const mime = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Payment proof image must be 4MB or smaller.' });
      return;
    }
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const baseName = cleanText(fileName || 'proof', 40).replace(/[^a-zA-Z0-9_-]/g, '') || 'proof';
    const finalName = `proof-${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${baseName}.${ext}`;
    const resolved = path.resolve(PROOF_UPLOAD_DIR, finalName);
    if (!resolved.startsWith(PROOF_UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }
    fs.writeFileSync(resolved, buffer);
    res.json({ url: `/uploads/proofs/${finalName}` });
  });

  // Create order with trusted server-side pricing & atomic stock reservation
  app.post('/api/orders', rateLimit(12, 60_000), async (req, res) => {
    const parsed = OrderSubmitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Please check your checkout details.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }

    const input = parsed.data;
    const phone = normalizeBDPhone(input.phone);
    if (!/^01[3-9]\d{8}$/.test(phone)) {
      res.status(400).json({
        error: 'Please enter a valid 11-digit Bangladesh mobile number (e.g., 018XXXXXXXX).',
      });
      return;
    }

    // Hydrate any products created directly in Firebase RTDB if not yet cached in local store
    const rtdbBase =
      process.env.VITE_FIREBASE_DATABASE_URL || 'https://luck-business-shop-default-rtdb.firebaseio.com';
    const currentStoreSnapshot = loadStore();
    const missingIds = input.items
      .map((i) => i.productId)
      .filter((id) => !currentStoreSnapshot.products[id]);
    const hydratedRtdbProducts: Record<string, Product> = {};
    if (missingIds.length > 0) {
      await Promise.all(
        missingIds.map(async (pid) => {
          try {
            const resp = await fetch(`${rtdbBase.replace(/\/$/, '')}/products/${encodeURIComponent(pid)}.json`);
            if (resp.ok) {
              const p = (await resp.json()) as Product | null;
              if (p && p.id) hydratedRtdbProducts[p.id] = p;
            }
          } catch {
            // Non-blocking fallback
          }
        })
      );
    }

    try {
      const createdOrder = await withStoreLock((store) => {
        for (const [pid, prod] of Object.entries(hydratedRtdbProducts)) {
          if (!store.products[pid]) {
            store.products[pid] = prod;
          }
        }
        const paymentMethod = store.paymentMethods[input.paymentMethodId];
        if (!paymentMethod || !paymentMethod.active) {
          throw new Error('Selected payment method is currently unavailable.');
        }

        const orderItems: Order['items'] = [];
        let subtotal = 0;
        let hasPhysical = false;

        // Validate stock and compute authoritative prices
        for (const reqItem of input.items) {
          const product = store.products[reqItem.productId];
          if (!product || product.status === 'draft') {
            throw new Error('One or more selected products are no longer available.');
          }
          if (product.status === 'sold_out' || product.stock < reqItem.quantity) {
            throw new Error(
              `Insufficient stock for "${product.name}". Available: ${product.stock}.`
            );
          }

          const unitPrice = getEffectiveProductPrice(product);
          const lineTotal = unitPrice * reqItem.quantity;
          subtotal += lineTotal;
          if (product.productType === 'physical') {
            hasPhysical = true;
          }

          orderItems.push({
            productId: product.id,
            name: product.name,
            productType: product.productType,
            quantity: reqItem.quantity,
            unitPrice,
            lineTotal,
            image: product.images[0] || undefined,
            duration: product.duration || product.courseDuration,
          });
        }

        // Coupon calculation
        let couponDiscount = 0;
        let appliedCouponCode: string | undefined;
        if (input.couponCode) {
          const normalizedCode = cleanText(input.couponCode, 40).toUpperCase();
          const coupon = Object.values(store.coupons).find(
            (c) => c.active && c.code.toUpperCase() === normalizedCode
          );
          if (
            coupon &&
            (!coupon.expiresAt || Date.now() <= coupon.expiresAt) &&
            coupon.usedCount < coupon.maxUses &&
            subtotal >= coupon.minOrderAmount
          ) {
            couponDiscount =
              coupon.discountType === 'percent'
                ? Math.round((subtotal * coupon.discountValue) / 100)
                : Math.min(coupon.discountValue, subtotal);
            coupon.usedCount += 1;
            appliedCouponCode = coupon.code;
          }
        }

        // Delivery & COD fee calculation
        const policy = store.settings.public.deliveryPolicy;
        const isDhaka = cleanText(input.district, 60).toLowerCase() === 'dhaka';
        const deliveryFee = hasPhysical
          ? isDhaka
            ? policy.insideDhakaFee
            : policy.outsideDhakaFee
          : 0;
        const codFee = hasPhysical ? policy.codFee : 0;

        const netProductPrice = Math.max(0, subtotal - couponDiscount);
        const totalCost = netProductPrice + deliveryFee + codFee;
        const advancePaymentRequired = hasPhysical ? deliveryFee + codFee : netProductPrice;
        const remainingCodAmount = Math.max(0, totalCost - advancePaymentRequired);

        // Decrement stock atomically
        for (const reqItem of input.items) {
          const product = store.products[reqItem.productId];
          product.stock = Math.max(0, product.stock - reqItem.quantity);
          if (product.stock === 0) {
            product.status = 'sold_out';
          }
          product.updatedAt = Date.now();
        }

        const now = Date.now();
        const year = new Date(now).getFullYear();
        const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
        const orderId = `LBS-${year}-${suffix}`;

        const trxId = cleanText(input.transactionId || '', 80);
        const senderNum = cleanText(input.paymentSenderNumber || '', 20);
        const proofUrl = isValidSafeImageUrl(input.paymentProofUrl || '')
          ? input.paymentProofUrl
          : '';

        const initialPaymentStatus: PaymentStatus = trxId
          ? 'Payment Submitted'
          : 'Advance Unpaid';

        const order: Order = {
          orderId,
          customerName: cleanText(input.customerName, 100),
          phone,
          district: cleanText(input.district, 60),
          upazila: cleanText(input.upazila, 80),
          fullAddress: cleanText(input.fullAddress, 300),
          instructions: cleanText(input.instructions || '', 300),
          paymentMethodId: paymentMethod.id,
          paymentMethodName: paymentMethod.name,
          items: orderItems,
          subtotal,
          couponCode: appliedCouponCode,
          couponDiscount,
          deliveryFee,
          codFee,
          advancePaymentRequired,
          remainingCodAmount,
          totalCost,
          status: 'Pending',
          paymentStatus: initialPaymentStatus,
          transactionId: trxId || undefined,
          paymentSenderNumber: senderNum || undefined,
          paymentProofUrl: proofUrl || undefined,
          history: [
            {
              status: 'Pending',
              paymentStatus: initialPaymentStatus,
              note: trxId
                ? `Order submitted with advance TrxID ${trxId} (awaiting admin verification).`
                : 'Order submitted; awaiting advance payment confirmation.',
              updatedBy: 'Customer Checkout',
              timestamp: now,
            },
          ],
          whatsappUrl: '',
          createdAt: now,
          updatedAt: now,
        };

        order.whatsappUrl = buildWhatsAppOrderUrl(
          order,
          store.settings.public.whatsappNumber
        );

        store.orders[orderId] = order;

        // Upsert customer summary (private)
        const existingCustomer = store.customers[phone];
        store.customers[phone] = {
          phone,
          name: order.customerName,
          district: order.district,
          upazila: order.upazila,
          fullAddress: order.fullAddress,
          totalOrders: (existingCustomer?.totalOrders || 0) + 1,
          totalSpent: (existingCustomer?.totalSpent || 0) + order.totalCost,
          lastOrderAt: now,
        };

        // Record manual payment submission if TrxID provided
        if (trxId) {
          const trxRecordId = `trx-${now}-${crypto.randomBytes(3).toString('hex')}`;
          store.transactions[trxRecordId] = {
            id: trxRecordId,
            orderId,
            customerName: order.customerName,
            phone,
            methodId: paymentMethod.id,
            methodName: paymentMethod.name,
            amount: advancePaymentRequired,
            transactionId: trxId,
            senderNumber: senderNum || phone,
            proofUrl: proofUrl || undefined,
            status: 'Pending Verification',
            createdAt: now,
          };
        }

        return order;
      });

      // Fire optional WhatsApp Cloud API notification asynchronously
      void notifyWhatsAppBusinessCloud(createdOrder);

      res.status(201).json({
        orderId: createdOrder.orderId,
        status: createdOrder.status,
        paymentStatus: createdOrder.paymentStatus,
        subtotal: createdOrder.subtotal,
        couponDiscount: createdOrder.couponDiscount,
        deliveryFee: createdOrder.deliveryFee,
        codFee: createdOrder.codFee,
        advancePaymentRequired: createdOrder.advancePaymentRequired,
        remainingCodAmount: createdOrder.remainingCodAmount,
        totalCost: createdOrder.totalCost,
        whatsappUrl: createdOrder.whatsappUrl,
        createdAt: createdOrder.createdAt,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to submit order.',
      });
    }
  });

  // Customer Order Tracking (Strict verification via Order ID + Phone)
  app.post('/api/orders/track', rateLimit(20, 60_000), (req, res) => {
    const parsed = TrackOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid Order ID and phone number are required.' });
      return;
    }
    const orderId = cleanText(parsed.data.orderId, 40).toUpperCase();
    const phone = normalizeBDPhone(parsed.data.phone);

    const store = loadStore();
    const order = store.orders[orderId];
    if (!order || order.phone !== phone) {
      res.status(404).json({
        error: 'No matching order found. Please verify both your Order ID and mobile number.',
      });
      return;
    }

    const paymentVerified =
      order.paymentStatus === 'Advance Verified' || order.paymentStatus === 'Fully Paid';

    const digitalAccess: TrackedOrderView['digitalAccess'] = order.items
      .filter((item) => item.productType !== 'physical')
      .map((item) => {
        const product = store.products[item.productId];
        let downloadUrl: string | undefined;
        if (paymentVerified && item.productType === 'digital') {
          const token = signToken(
            { orderId: order.orderId, productId: item.productId, phone: order.phone },
            1000 * 60 * 30 // 30-min signed download link
          );
          downloadUrl = `/api/digital/download?token=${encodeURIComponent(token)}`;
        }
        return {
          productId: item.productId,
          name: item.name,
          productType: item.productType,
          unlocked: paymentVerified,
          downloadUrl,
          deliveryInstructions: paymentVerified
            ? product?.deliveryInstructions ||
              'Access verified. Check your WhatsApp or click Download below.'
            : 'Locked until Admin verifies your payment.',
        };
      });

    const view: TrackedOrderView = {
      orderId: order.orderId,
      customerName: order.customerName,
      district: order.district,
      upazila: order.upazila,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethodName: order.paymentMethodName,
      items: order.items,
      subtotal: order.subtotal,
      couponDiscount: order.couponDiscount,
      deliveryFee: order.deliveryFee,
      codFee: order.codFee,
      advancePaymentRequired: order.advancePaymentRequired,
      remainingCodAmount: order.remainingCodAmount,
      totalCost: order.totalCost,
      transactionId: order.transactionId,
      whatsappUrl: order.whatsappUrl,
      history: order.history.map((h) => ({
        status: h.status,
        note: h.note,
        timestamp: h.timestamp,
      })),
      digitalAccess,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };

    res.json(view);
  });

  // Customer submits manual advance payment proof after placing order
  app.post('/api/payments/submit', rateLimit(15, 60_000), async (req, res) => {
    const parsed = PaymentSubmitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all payment submission fields.' });
      return;
    }

    const orderId = cleanText(parsed.data.orderId, 40).toUpperCase();
    const phone = normalizeBDPhone(parsed.data.phone);
    const trxId = cleanText(parsed.data.transactionId, 80);
    const senderNumber = cleanText(parsed.data.senderNumber, 18);
    const proofUrl = isValidSafeImageUrl(parsed.data.proofUrl || '')
      ? parsed.data.proofUrl
      : '';

    try {
      const result = await withStoreLock((store) => {
        const order = store.orders[orderId];
        if (!order || order.phone !== phone) {
          throw new Error('Order not found for this phone number.');
        }
        const method = store.paymentMethods[parsed.data.methodId];
        if (!method) {
          throw new Error('Invalid payment method.');
        }

        const now = Date.now();
        order.paymentMethodId = method.id;
        order.paymentMethodName = method.name;
        order.transactionId = trxId;
        order.paymentSenderNumber = senderNumber;
        if (proofUrl) order.paymentProofUrl = proofUrl;
        order.paymentStatus = 'Payment Submitted';
        order.updatedAt = now;
        order.history.unshift({
          status: order.status,
          paymentStatus: 'Payment Submitted',
          note: `Customer submitted ${method.name} TrxID: ${trxId} (pending admin verification).`,
          updatedBy: 'Customer Payment Portal',
          timestamp: now,
        });

        const trxRecordId = `trx-${now}-${crypto.randomBytes(3).toString('hex')}`;
        store.transactions[trxRecordId] = {
          id: trxRecordId,
          orderId: order.orderId,
          customerName: order.customerName,
          phone: order.phone,
          methodId: method.id,
          methodName: method.name,
          amount: order.advancePaymentRequired,
          transactionId: trxId,
          senderNumber,
          proofUrl: proofUrl || undefined,
          status: 'Pending Verification',
          createdAt: now,
        };

        return {
          paymentStatus: order.paymentStatus,
          transactionId: order.transactionId,
        };
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to submit payment details.',
      });
    }
  });

  // Protected Digital Download Endpoint (Validates signed token + verified payment)
  app.get('/api/digital/download', (req, res) => {
    const token = String(req.query.token || '');
    const payload = verifyToken<{
      orderId: string;
      productId: string;
      phone: string;
      exp: number;
    }>(token);
    if (!payload) {
      res.status(403).send('Download link expired or invalid. Please re-verify via Order Tracking.');
      return;
    }
    const store = loadStore();
    const order = store.orders[payload.orderId];
    const product = store.products[payload.productId];
    if (
      !order ||
      order.phone !== payload.phone ||
      !product ||
      (order.paymentStatus !== 'Advance Verified' && order.paymentStatus !== 'Fully Paid')
    ) {
      res.status(403).send('Access denied: payment has not been verified by an administrator.');
      return;
    }

    const protectedMeta = store.protectedDigitalFiles[product.id];
    const receiptContent = [
      'LUCK BUSINESS SHOP — AUTHORIZED DIGITAL LICENSE & DOWNLOAD PACKAGE',
      '==================================================================',
      `Order ID: ${order.orderId}`,
      `Customer: ${order.customerName}`,
      `Product: ${product.name}`,
      `Format: ${product.digitalFormat || 'Digital Bundle'}`,
      `Package Reference: ${protectedMeta?.storagePath || 'Authorized Fulfillment'}`,
      `Verified At: ${new Date(order.updatedAt).toISOString()}`,
      '',
      'License Terms:',
      protectedMeta?.licenseText || 'Authorized personal & commercial use license.',
      '',
      'Need full archive mirror or assistance? Contact Admin on WhatsApp: +8801871112798',
    ].join('\n');

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${product.slug}-authorized-license.txt"`
    );
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(receiptContent);
  });

  // Admin Auth Status & Local Preview Claim/Login (Only active when Firebase Auth isn't configured or as backup)
  app.get('/api/auth/admin/status', (_req, res) => {
    const envPassConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    const claimedRecord = getAdminAuthRecord();
    const store = loadStore();
    res.json({
      firebaseClientConfigured: Boolean(FIREBASE_WEB_API_KEY),
      adminUid: ADMIN_UID,
      envPassConfigured,
      localAdminClaimed: Boolean(claimedRecord),
      twoFactorEnabled: store.settings.public.twoFactorEnabled,
    });
  });

  app.post('/api/auth/admin/claim', rateLimit(10, 60_000), (req, res) => {
    if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim()) {
      res.status(400).json({ error: 'Admin passcode is configured via environment secret.' });
      return;
    }
    if (getAdminAuthRecord()) {
      res.status(409).json({ error: 'Admin access has already been claimed on this server.' });
      return;
    }
    const email = cleanText(String(req.body?.email || ''), 120).toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !email.includes('@') || password.length < 8) {
      res.status(400).json({
        error: 'Provide a valid admin email and a password of at least 8 characters.',
      });
      return;
    }
    const record: AdminAuthRecord = {
      email,
      passwordHash: hashPassword(password),
      claimedAt: Date.now(),
    };
    fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify(record, null, 2), 'utf-8');

    const store = loadStore();
    const token = signToken(
      { role: 'admin', email, twoFactorVerified: !store.settings.public.twoFactorEnabled },
      1000 * 60 * 60 * 8
    );
    res.json({
      token,
      email,
      requiresTwoFactor: store.settings.public.twoFactorEnabled,
    });
  });

  app.post('/api/auth/admin/login', rateLimit(12, 60_000), (req, res) => {
    const email = cleanText(String(req.body?.email || ''), 120).toLowerCase();
    const password = String(req.body?.password || '');
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const store = loadStore();

    let authenticated = false;
    if (envPass) {
      const a = Buffer.from(password);
      const b = Buffer.from(envPass);
      authenticated = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else {
      const record = getAdminAuthRecord();
      if (record && record.email === email && verifyPasswordHash(password, record.passwordHash)) {
        authenticated = true;
      }
    }

    if (!authenticated) {
      res.status(401).json({ error: 'Invalid admin email or password.' });
      return;
    }

    const token = signToken(
      {
        role: 'admin',
        email: email || 'admin@luckbusinessshop',
        twoFactorVerified: !store.settings.public.twoFactorEnabled,
      },
      1000 * 60 * 60 * 8
    );

    res.json({
      token,
      email: email || 'admin@luckbusinessshop',
      requiresTwoFactor: store.settings.public.twoFactorEnabled,
    });
  });

  // Verify 2FA TOTP code for either server session or Firebase Auth token
  app.post('/api/auth/admin/verify-2fa', rateLimit(15, 60_000), async (req, res) => {
    const code = String(req.body?.code || '');
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication token required.' });
      return;
    }
    const bearer = authHeader.slice(7).trim();
    const store = loadStore();
    const secret = store.settings.private.twoFactorSecret;
    if (!store.settings.public.twoFactorEnabled || !secret) {
      res.json({ verified: true, token: bearer });
      return;
    }

    if (!verifyTotpCode(secret, code)) {
      res.status(401).json({ error: 'Invalid 6-digit authenticator code.' });
      return;
    }

    const session = verifyToken<{ role: string; email: string; exp: number }>(bearer);
    if (session && session.role === 'admin') {
      const upgraded = signToken(
        { role: 'admin', email: session.email, twoFactorVerified: true },
        1000 * 60 * 60 * 8
      );
      res.json({ verified: true, token: upgraded });
      return;
    }

    const fbUser = await verifyFirebaseIdToken(bearer);
    if (fbUser) {
      const twoFaToken = signToken(
        { uid: fbUser.uid, twoFactorVerified: true },
        1000 * 60 * 60 * 8
      );
      res.json({ verified: true, twoFaToken });
      return;
    }

    res.status(401).json({ error: 'Session expired.' });
  });

  // ============================================
  // PROTECTED ADMIN API ENDPOINTS
  // ============================================

  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const store = loadStore();
    const orders = Object.values(store.orders).sort((a, b) => b.createdAt - a.createdAt);
    const products = Object.values(store.products).sort((a, b) => b.createdAt - a.createdAt);
    const categories = Object.values(store.categories).sort((a, b) => a.order - b.order);
    const customers = Object.values(store.customers).sort((a, b) => b.lastOrderAt - a.lastOrderAt);
    const transactions = Object.values(store.transactions).sort(
      (a, b) => b.createdAt - a.createdAt
    );
    const coupons = Object.values(store.coupons).sort((a, b) => b.createdAt - a.createdAt);
    const paymentMethods = Object.values(store.paymentMethods);

    const lowStockThreshold = store.settings.public.deliveryPolicy.lowStockThreshold || 5;
    const activeOrders = orders.filter((o) => o.status !== 'Cancelled');

    const totalSales = activeOrders.reduce((sum, o) => sum + o.totalCost, 0);
    const advancePaymentsVerified = activeOrders
      .filter((o) => o.paymentStatus === 'Advance Verified' || o.paymentStatus === 'Fully Paid')
      .reduce((sum, o) => sum + o.advancePaymentRequired, 0);
    const advancePaymentsPending = activeOrders
      .filter(
        (o) => o.paymentStatus === 'Advance Unpaid' || o.paymentStatus === 'Payment Submitted'
      )
      .reduce((sum, o) => sum + o.advancePaymentRequired, 0);
    const outstandingCod = activeOrders
      .filter((o) => o.status !== 'Delivered' && o.paymentStatus !== 'Fully Paid')
      .reduce((sum, o) => sum + o.remainingCodAmount, 0);

    // Last 7 days chart series
    const salesByDayMap = new Map<string, { sales: number; orders: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const label = d.toISOString().slice(5, 10);
      salesByDayMap.set(label, { sales: 0, orders: 0 });
    }
    for (const o of activeOrders) {
      const label = new Date(o.createdAt).toISOString().slice(5, 10);
      const entry = salesByDayMap.get(label);
      if (entry) {
        entry.sales += o.totalCost;
        entry.orders += 1;
      }
    }

    const statusList: OrderStatus[] = [
      'Pending',
      'Confirmed',
      'Processing',
      'Shipped',
      'Delivered',
      'Cancelled',
    ];

    const stats: AdminStats = {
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
      lowStockProducts: products.filter(
        (p) => p.productType === 'physical' && p.stock <= lowStockThreshold
      ).length,
      salesByDay: Array.from(salesByDayMap.entries()).map(([date, val]) => ({
        date,
        sales: val.sales,
        orders: val.orders,
      })),
      ordersByStatus: statusList.map((status) => ({
        status,
        count: orders.filter((o) => o.status === status).length,
      })),
    };

    res.json({
      stats,
      orders,
      products,
      categories,
      customers,
      transactions,
      coupons,
      paymentMethods,
      settings: store.settings.public,
      lastBackupAt: store.settings.private.lastBackupAt || null,
      activityLogs: store.activityLogs,
    });
  });

  // Admin Image Upload (validates MIME & size, confines path)
  app.post('/api/admin/upload', requireAdmin, (req: AdminRequest, res) => {
    const { dataUrl, fileName } = req.body as { dataUrl?: string; fileName?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Image file data is required.' });
      return;
    }
    const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are permitted.' });
      return;
    }
    const mime = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Image file size must be 5MB or less.' });
      return;
    }
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const baseName = cleanText(fileName || 'asset', 40).replace(/[^a-zA-Z0-9_-]/g, '') || 'asset';
    const finalName = `img-${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${baseName}.${ext}`;
    const resolved = path.resolve(PUBLIC_UPLOAD_DIR, finalName);
    if (!resolved.startsWith(PUBLIC_UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(resolved, buffer);
    res.json({ url: `/uploads/public/${finalName}` });
  });

  // Admin: Upsert Product (Physical / Digital / AI Subscription / Online Course)
  app.post('/api/admin/products', requireAdmin, async (req: AdminRequest, res) => {
    const parsed = ProductUpsertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid product fields.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }
    const data = parsed.data;
    const safeImages = data.images.filter(isValidSafeImageUrl);

    const product = await withStoreLock((store) => {
      const now = Date.now();
      const id = data.id && store.products[data.id]
        ? data.id
        : `prod-${now}-${crypto.randomBytes(3).toString('hex')}`;
      const existing = store.products[id];

      const slug = cleanText(data.name, 80)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      const saved: Product = {
        id,
        name: cleanText(data.name, 140),
        slug: slug || id,
        description: cleanText(data.description, 2000),
        categoryId: data.categoryId,
        productType: data.productType,
        price: data.price,
        discountPrice: data.discountPrice,
        costPrice: data.costPrice,
        stock: data.stock,
        images: safeImages,
        featured: data.featured,
        isNewArrival: data.isNewArrival,
        isSpecialOffer: data.isSpecialOffer,
        status: data.stock === 0 && data.productType === 'physical' ? 'sold_out' : data.status,
        sku: data.sku ? cleanText(data.sku, 60) : existing?.sku,
        serviceName: data.serviceName ? cleanText(data.serviceName, 60) : undefined,
        planName: data.planName ? cleanText(data.planName, 80) : undefined,
        duration: data.duration ? cleanText(data.duration, 60) : undefined,
        deliveryInstructions: data.deliveryInstructions
          ? cleanText(data.deliveryInstructions, 500)
          : undefined,
        complianceNote: data.complianceNote ? cleanText(data.complianceNote, 500) : undefined,
        instructorName: data.instructorName ? cleanText(data.instructorName, 100) : undefined,
        courseDuration: data.courseDuration ? cleanText(data.courseDuration, 80) : undefined,
        courseLanguage: data.courseLanguage ? cleanText(data.courseLanguage, 60) : undefined,
        courseDetails: data.courseDetails?.map((d) => cleanText(d, 250)),
        digitalFormat: data.digitalFormat ? cleanText(data.digitalFormat, 80) : undefined,
        fileSizeLabel: data.fileSizeLabel ? cleanText(data.fileSizeLabel, 40) : undefined,
        hasProtectedDownload: data.productType === 'digital',
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      store.products[id] = saved;
      if (saved.productType === 'digital') {
        store.protectedDigitalFiles[id] = {
          storagePath:
            data.protectedStoragePath ||
            store.protectedDigitalFiles[id]?.storagePath ||
            `protected/digital/${saved.slug}.zip`,
          licenseText: `Authorized digital license for ${saved.name}`,
        };
      }

      logActivity(
        store,
        req.adminActor || 'Admin',
        existing ? 'Updated Product' : 'Created Product',
        id,
        `${saved.name} (${saved.productType})`
      );
      return saved;
    });

    res.json(product);
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req: AdminRequest, res) => {
    const id = req.params.id;
    const deleted = await withStoreLock((store) => {
      const target = store.products[id];
      if (!target) return false;
      delete store.products[id];
      delete store.protectedDigitalFiles[id];
      logActivity(store, req.adminActor || 'Admin', 'Deleted Product', id, target.name);
      return true;
    });
    if (!deleted) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  // Admin: Categories CRUD & Reorder
  app.post('/api/admin/categories', requireAdmin, async (req: AdminRequest, res) => {
    const name = cleanText(String(req.body?.name || ''), 80);
    if (!name) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const category = await withStoreLock((store) => {
      const existingId = req.body?.id ? String(req.body.id) : '';
      const id =
        existingId && store.categories[existingId]
          ? existingId
          : `cat-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const existing = store.categories[id];
      const maxOrder = Object.values(store.categories).reduce(
        (m, c) => Math.max(m, c.order),
        0
      );
      const saved: Category = {
        id,
        name,
        slug: name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
        description: cleanText(String(req.body?.description || ''), 240),
        iconName: cleanText(String(req.body?.iconName || existing?.iconName || 'Package'), 30),
        order: Number.isFinite(Number(req.body?.order))
          ? Number(req.body.order)
          : existing?.order || maxOrder + 1,
        active: req.body?.active !== undefined ? Boolean(req.body.active) : true,
        createdAt: existing?.createdAt || Date.now(),
      };
      store.categories[id] = saved;
      logActivity(
        store,
        req.adminActor || 'Admin',
        existing ? 'Updated Category' : 'Created Category',
        id,
        saved.name
      );
      return saved;
    });
    res.json(category);
  });

  app.post('/api/admin/categories/reorder', requireAdmin, async (req: AdminRequest, res) => {
    const orderedIds = Array.isArray(req.body?.orderedIds)
      ? (req.body.orderedIds as string[])
      : [];
    await withStoreLock((store) => {
      orderedIds.forEach((id, index) => {
        if (store.categories[id]) {
          store.categories[id].order = index + 1;
        }
      });
      logActivity(store, req.adminActor || 'Admin', 'Reordered Categories', 'categories', 'Updated sort order');
    });
    res.json({ ok: true });
  });

  app.delete('/api/admin/categories/:id', requireAdmin, async (req: AdminRequest, res) => {
    const id = req.params.id;
    const removed = await withStoreLock((store) => {
      const cat = store.categories[id];
      if (!cat) return false;
      delete store.categories[id];
      logActivity(store, req.adminActor || 'Admin', 'Deleted Category', id, cat.name);
      return true;
    });
    if (!removed) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  // Admin: Order Status & Notes Management
  app.patch('/api/admin/orders/:orderId', requireAdmin, async (req: AdminRequest, res) => {
    const orderId = req.params.orderId;
    const allowedStatuses: OrderStatus[] = [
      'Pending',
      'Confirmed',
      'Processing',
      'Shipped',
      'Delivered',
      'Cancelled',
    ];
    const allowedPayments: PaymentStatus[] = [
      'Advance Unpaid',
      'Payment Submitted',
      'Advance Verified',
      'COD Pending',
      'Fully Paid',
      'Refunded',
    ];

    try {
      const updated = await withStoreLock((store) => {
        const order = store.orders[orderId];
        if (!order) throw new Error('Order not found.');

        const nextStatus = req.body?.status as OrderStatus | undefined;
        const nextPaymentStatus = req.body?.paymentStatus as PaymentStatus | undefined;
        const adminNotes =
          req.body?.adminNotes !== undefined ? cleanText(String(req.body.adminNotes), 1000) : undefined;
        const note = cleanText(String(req.body?.note || ''), 300);

        const now = Date.now();
        const prevStatus = order.status;

        if (nextStatus && allowedStatuses.includes(nextStatus)) {
          // Restore stock if cancelling a previously active order
          if (nextStatus === 'Cancelled' && prevStatus !== 'Cancelled') {
            for (const item of order.items) {
              const p = store.products[item.productId];
              if (p) {
                p.stock += item.quantity;
                if (p.status === 'sold_out' && p.stock > 0) {
                  p.status = 'active';
                }
                p.updatedAt = now;
              }
            }
          }
          order.status = nextStatus;
        }

        if (nextPaymentStatus && allowedPayments.includes(nextPaymentStatus)) {
          order.paymentStatus = nextPaymentStatus;
        }

        if (adminNotes !== undefined) {
          order.adminNotes = adminNotes;
        }

        if (nextStatus || nextPaymentStatus || note) {
          order.history.unshift({
            status: order.status,
            paymentStatus: order.paymentStatus,
            note:
              note ||
              `Status updated to ${order.status} · Payment: ${order.paymentStatus}`,
            updatedBy: req.adminActor || 'Admin',
            timestamp: now,
          });
        }
        order.updatedAt = now;

        logActivity(
          store,
          req.adminActor || 'Admin',
          'Updated Order',
          orderId,
          `Status: ${order.status}, Payment: ${order.paymentStatus}`
        );

        return order;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Update failed.' });
    }
  });

  // Admin: Verify or Reject Manual Payment Transaction
  app.post('/api/admin/transactions/:trxId/verify', requireAdmin, async (req: AdminRequest, res) => {
    const trxId = req.params.trxId;
    const decision = req.body?.decision === 'Rejected' ? 'Rejected' : 'Verified';
    const note = cleanText(String(req.body?.note || ''), 300);

    try {
      const result = await withStoreLock((store) => {
        const trx = store.transactions[trxId];
        if (!trx) throw new Error('Transaction record not found.');
        const now = Date.now();
        trx.status = decision;
        trx.verifiedBy = req.adminActor || 'Admin';
        trx.verifiedAt = now;
        if (note) trx.note = note;

        const order = store.orders[trx.orderId];
        if (order) {
          const hasPhysical = order.items.some((i) => i.productType === 'physical');
          if (decision === 'Verified') {
            order.paymentStatus = hasPhysical && order.remainingCodAmount > 0
              ? 'Advance Verified'
              : 'Fully Paid';
            if (order.status === 'Pending') {
              order.status = 'Confirmed';
            }
          } else {
            order.paymentStatus = 'Advance Unpaid';
          }
          order.updatedAt = now;
          order.history.unshift({
            status: order.status,
            paymentStatus: order.paymentStatus,
            note:
              decision === 'Verified'
                ? `Advance payment verified (TrxID: ${trx.transactionId}).`
                : `Payment verification rejected (${note || 'TrxID mismatch'}).`,
            updatedBy: req.adminActor || 'Admin',
            timestamp: now,
          });
        }

        logActivity(
          store,
          req.adminActor || 'Admin',
          `Payment ${decision}`,
          trx.orderId,
          `TrxID: ${trx.transactionId} (${trx.methodName})`
        );
        return trx;
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Verification failed.' });
    }
  });

  // Admin: Coupons CRUD
  app.post('/api/admin/coupons', requireAdmin, async (req: AdminRequest, res) => {
    const code = cleanText(String(req.body?.code || ''), 40).toUpperCase();
    const discountValue = Number(req.body?.discountValue || 0);
    if (!code || discountValue <= 0) {
      res.status(400).json({ error: 'Valid coupon code and discount value required.' });
      return;
    }
    const coupon = await withStoreLock((store) => {
      const id =
        req.body?.id && store.coupons[String(req.body.id)]
          ? String(req.body.id)
          : `coup-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const saved: Coupon = {
        id,
        code,
        discountType: req.body?.discountType === 'percent' ? 'percent' : 'fixed',
        discountValue,
        minOrderAmount: Math.max(0, Number(req.body?.minOrderAmount || 0)),
        maxUses: Math.max(1, Number(req.body?.maxUses || 100)),
        usedCount: store.coupons[id]?.usedCount || 0,
        active: req.body?.active !== undefined ? Boolean(req.body.active) : true,
        expiresAt: req.body?.expiresAt ? Number(req.body.expiresAt) : undefined,
        createdAt: store.coupons[id]?.createdAt || Date.now(),
      };
      store.coupons[id] = saved;
      logActivity(store, req.adminActor || 'Admin', 'Saved Coupon', id, saved.code);
      return saved;
    });
    res.json(coupon);
  });

  app.delete('/api/admin/coupons/:id', requireAdmin, async (req: AdminRequest, res) => {
    const id = req.params.id;
    await withStoreLock((store) => {
      if (store.coupons[id]) {
        const code = store.coupons[id].code;
        delete store.coupons[id];
        logActivity(store, req.adminActor || 'Admin', 'Deleted Coupon', id, code);
      }
    });
    res.json({ deleted: true });
  });

  // Admin: Payment Methods Config (bKash, Nagad, Rocket, COD)
  app.post('/api/admin/payment-methods', requireAdmin, async (req: AdminRequest, res) => {
    const id = cleanText(String(req.body?.id || ''), 60);
    const name = cleanText(String(req.body?.name || ''), 80);
    if (!name) {
      res.status(400).json({ error: 'Payment method name is required.' });
      return;
    }
    const method = await withStoreLock((store) => {
      const targetId =
        id && store.paymentMethods[id]
          ? id
          : `pm-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const saved: PaymentMethodConfig = {
        id: targetId,
        name,
        type:
          req.body?.type === 'bank' || req.body?.type === 'cod'
            ? req.body.type
            : 'mobile_wallet',
        accountNumber: cleanText(String(req.body?.accountNumber || ''), 60),
        accountType: cleanText(String(req.body?.accountType || ''), 60),
        instructions: cleanText(String(req.body?.instructions || ''), 400),
        active: req.body?.active !== undefined ? Boolean(req.body.active) : true,
      };
      store.paymentMethods[targetId] = saved;
      logActivity(
        store,
        req.adminActor || 'Admin',
        'Updated Payment Method',
        targetId,
        `${saved.name} (${saved.active ? 'Active' : 'Inactive'})`
      );
      return saved;
    });
    res.json(method);
  });

  // Admin: Update Settings (Delivery, WhatsApp, Social Links, Banner, Site Info)
  app.put('/api/admin/settings', requireAdmin, async (req: AdminRequest, res) => {
    const body = req.body as Partial<PublicSettings>;
    const updated = await withStoreLock((store) => {
      const current = store.settings.public;
      if (body.storeName) current.storeName = cleanText(body.storeName, 80);
      if (body.tagline) current.tagline = cleanText(body.tagline, 120);
      if (body.ownerName) current.ownerName = cleanText(body.ownerName, 80);
      if (body.topAnnouncement !== undefined) {
        current.topAnnouncement = cleanText(body.topAnnouncement, 220);
      }
      if (body.whatsappNumber) {
        current.whatsappNumber = cleanText(body.whatsappNumber.replace(/\D/g, ''), 20);
      }
      if (body.contactEmail) current.contactEmail = cleanText(body.contactEmail, 120);
      if (body.contactLocation) current.contactLocation = cleanText(body.contactLocation, 160);

      if (body.deliveryPolicy) {
        current.deliveryPolicy = {
          outsideDhakaFee: Math.max(0, Number(body.deliveryPolicy.outsideDhakaFee ?? current.deliveryPolicy.outsideDhakaFee)),
          insideDhakaFee: Math.max(0, Number(body.deliveryPolicy.insideDhakaFee ?? current.deliveryPolicy.insideDhakaFee)),
          codFee: Math.max(0, Number(body.deliveryPolicy.codFee ?? current.deliveryPolicy.codFee)),
          lowStockThreshold: Math.max(1, Number(body.deliveryPolicy.lowStockThreshold ?? current.deliveryPolicy.lowStockThreshold)),
        };
      }

      if (body.socialLinks) {
        if (body.socialLinks.facebook && isValidSafeImageUrl(body.socialLinks.facebook)) {
          current.socialLinks.facebook = body.socialLinks.facebook.trim();
        }
        if (body.socialLinks.telegram && isValidSafeImageUrl(body.socialLinks.telegram)) {
          current.socialLinks.telegram = body.socialLinks.telegram.trim();
        }
        if (body.socialLinks.youtube && isValidSafeImageUrl(body.socialLinks.youtube)) {
          current.socialLinks.youtube = body.socialLinks.youtube.trim();
        }
      }

      if (body.heroBanner) {
        current.heroBanner = {
          ...current.heroBanner,
          title: cleanText(body.heroBanner.title || current.heroBanner.title, 120),
          subtitle: cleanText(body.heroBanner.subtitle || current.heroBanner.subtitle, 360),
          badgeText: cleanText(body.heroBanner.badgeText || current.heroBanner.badgeText, 80),
          ctaLabel: cleanText(body.heroBanner.ctaLabel || current.heroBanner.ctaLabel, 40),
          imageUrl: isValidSafeImageUrl(body.heroBanner.imageUrl)
            ? body.heroBanner.imageUrl
            : current.heroBanner.imageUrl,
          active: body.heroBanner.active ?? true,
        };
      }

      logActivity(store, req.adminActor || 'Admin', 'Updated Store Settings', 'settings', 'Saved configuration updates');
      return current;
    });
    res.json(updated);
  });

  // Admin: Setup / Toggle 2FA Authenticator
  app.post('/api/admin/security/2fa', requireAdmin, async (req: AdminRequest, res) => {
    const action = req.body?.action as 'generate' | 'enable' | 'disable';
    if (action === 'generate') {
      const secret = generateBase32Secret();
      await withStoreLock((store) => {
        store.settings.private.twoFactorSecret = secret;
      });
      const otpauthUrl = `otpauth://totp/LUCK%20BUSINESS%20SHOP:${encodeURIComponent(
        req.adminActor || 'Admin'
      )}?secret=${secret}&issuer=LUCK%20BUSINESS%20SHOP`;
      res.json({ secret, otpauthUrl });
      return;
    }

    if (action === 'enable') {
      const code = String(req.body?.code || '');
      try {
        await withStoreLock((store) => {
          const secret = store.settings.private.twoFactorSecret;
          if (!secret || !verifyTotpCode(secret, code)) {
            throw new Error('Invalid 6-digit code. Please verify from your authenticator app.');
          }
          store.settings.public.twoFactorEnabled = true;
          logActivity(store, req.adminActor || 'Admin', 'Enabled 2FA', 'security', 'Two-Factor Authentication activated');
        });
        res.json({ twoFactorEnabled: true });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : '2FA activation failed.' });
      }
      return;
    }

    if (action === 'disable') {
      await withStoreLock((store) => {
        store.settings.public.twoFactorEnabled = false;
        logActivity(store, req.adminActor || 'Admin', 'Disabled 2FA', 'security', 'Two-Factor Authentication turned off');
      });
      res.json({ twoFactorEnabled: false });
      return;
    }

    res.status(400).json({ error: 'Invalid 2FA action.' });
  });

  // Admin: Database Backup Export
  app.get('/api/admin/backup', requireAdmin, async (req: AdminRequest, res) => {
    const snapshot = await withStoreLock((store) => {
      store.settings.private.lastBackupAt = Date.now();
      logActivity(store, req.adminActor || 'Admin', 'Exported Database Backup', 'backup', 'Full JSON snapshot downloaded');
      return {
        exportedAt: new Date().toISOString(),
        projectId: 'luck-business-shop',
        databaseUrl: 'https://luck-business-shop-default-rtdb.firebaseio.com/',
        data: {
          categories: store.categories,
          products: store.products,
          orders: store.orders,
          customers: store.customers,
          transactions: store.transactions,
          coupons: store.coupons,
          paymentMethods: store.paymentMethods,
          settings: store.settings.public,
          activityLogs: store.activityLogs,
        },
      };
    });
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="luck-business-shop-backup-${Date.now()}.json"`
    );
    res.json(snapshot);
  });

  // Dynamic robots.txt and sitemap.xml
  app.get('/robots.txt', (req, res) => {
    const hostUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${hostUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const store = loadStore();
    const productUrls = Object.values(store.products)
      .filter((p) => p.status !== 'draft')
      .map(
        (p) =>
          `<url><loc>${baseUrl}/?product=${encodeURIComponent(p.id)}</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>`
      )
      .join('\n  ');

    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${baseUrl}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>
  <url><loc>${baseUrl}/?view=subscriptions</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${baseUrl}/?view=courses</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${baseUrl}/?view=digital</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>
  <url><loc>${baseUrl}/?view=track</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>
  ${productUrls}
</urlset>`);
  });

  // Ensure unknown /api/* routes and API errors always return JSON (never empty body or HTML)
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const message = err instanceof Error ? err.message : 'Internal server error.';
    if (req.path.startsWith('/api/')) {
      res.status(500).json({ error: message });
      return;
    }
    next(err);
  });

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LUCK BUSINESS SHOP server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
