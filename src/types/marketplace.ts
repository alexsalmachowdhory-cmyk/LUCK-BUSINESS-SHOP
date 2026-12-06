export type ProductType =
  | 'physical'
  | 'digital'
  | 'ai_subscription'
  | 'online_course';

export type ProductStatus = 'active' | 'draft' | 'sold_out';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentStatus =
  | 'Advance Unpaid'
  | 'Payment Submitted'
  | 'Advance Verified'
  | 'COD Pending'
  | 'Fully Paid'
  | 'Refunded';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  iconName: string;
  order: number;
  active: boolean;
  createdAt: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  productType: ProductType;
  price: number;
  discountPrice?: number;
  costPrice?: number; // Optional; profit only calculated when explicitly set
  stock: number;
  images: string[];
  featured: boolean;
  isNewArrival?: boolean;
  isSpecialOffer?: boolean;
  status: ProductStatus;
  sku?: string;
  // AI Subscription specific
  serviceName?: string;
  planName?: string;
  duration?: string;
  deliveryInstructions?: string;
  complianceNote?: string;
  // Course specific
  instructorName?: string;
  courseDuration?: string;
  courseLanguage?: string;
  courseDetails?: string[];
  // Digital Product specific (public metadata only; protectedStoragePath stays server-only)
  digitalFormat?: string;
  fileSizeLabel?: string;
  hasProtectedDownload?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  productType: ProductType;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  image?: string;
  duration?: string;
}

export interface OrderHistoryEntry {
  status: OrderStatus;
  paymentStatus?: PaymentStatus;
  note: string;
  updatedBy: string;
  timestamp: number;
}

export interface Order {
  orderId: string;
  customerName: string;
  phone: string;
  district: string;
  upazila: string;
  fullAddress: string;
  instructions: string;
  paymentMethodId: string;
  paymentMethodName: string;
  items: OrderItem[];
  subtotal: number;
  couponCode?: string;
  couponDiscount: number;
  deliveryFee: number;
  codFee: number;
  advancePaymentRequired: number;
  remainingCodAmount: number;
  totalCost: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  transactionId?: string;
  paymentSenderNumber?: string;
  paymentProofUrl?: string;
  adminNotes?: string;
  whatsappUrl: string;
  history: OrderHistoryEntry[];
  createdAt: number;
  updatedAt: number;
}

export interface CustomerSummary {
  phone: string;
  name: string;
  district: string;
  upazila: string;
  fullAddress: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: number;
}

export interface PaymentTransaction {
  id: string;
  orderId: string;
  customerName: string;
  phone: string;
  methodId: string;
  methodName: string;
  amount: number;
  transactionId: string;
  senderNumber: string;
  proofUrl?: string;
  status: 'Pending Verification' | 'Verified' | 'Rejected';
  verifiedBy?: string;
  verifiedAt?: number;
  note?: string;
  createdAt: number;
}

export interface PaymentMethodConfig {
  id: string;
  name: string;
  type: 'mobile_wallet' | 'bank' | 'cod';
  accountNumber: string; // Empty until configured by admin
  accountType?: string;
  instructions: string;
  active: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'fixed' | 'percent';
  discountValue: number;
  minOrderAmount: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt?: number;
  createdAt: number;
}

export interface ActivityLog {
  id: string;
  actor: string;
  action: string;
  target: string;
  details: string;
  timestamp: number;
}

export interface StoreBanner {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  imageUrl: string;
  ctaLabel: string;
  ctaTarget: string;
  active: boolean;
}

export interface PublicSettings {
  storeName: string;
  tagline: string;
  ownerName: string;
  topAnnouncement: string;
  deliveryPolicy: {
    outsideDhakaFee: number;
    insideDhakaFee: number;
    codFee: number;
    lowStockThreshold: number;
  };
  whatsappNumber: string;
  socialLinks: {
    facebook: string;
    telegram: string;
    youtube: string;
  };
  contactEmail: string;
  contactLocation: string;
  heroBanner: StoreBanner;
  twoFactorEnabled: boolean;
  whatsappCloudConfigured: boolean;
}

export interface AdminStats {
  totalOrders: number;
  pendingOrders: number;
  confirmedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  totalSales: number;
  advancePaymentsVerified: number;
  advancePaymentsPending: number;
  outstandingCod: number;
  totalProducts: number;
  lowStockProducts: number;
  salesByDay: Array<{ date: string; sales: number; orders: number }>;
  ordersByStatus: Array<{ status: OrderStatus; count: number }>;
}

export interface TrackedOrderView {
  orderId: string;
  customerName: string;
  district: string;
  upazila: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethodName: string;
  items: OrderItem[];
  subtotal: number;
  couponDiscount: number;
  deliveryFee: number;
  codFee: number;
  advancePaymentRequired: number;
  remainingCodAmount: number;
  totalCost: number;
  transactionId?: string;
  whatsappUrl: string;
  history: Array<{ status: OrderStatus; note: string; timestamp: number }>;
  digitalAccess: Array<{
    productId: string;
    name: string;
    productType: ProductType;
    unlocked: boolean;
    downloadUrl?: string;
    deliveryInstructions?: string;
  }>;
  createdAt: number;
  updatedAt: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
}
