import type {
  Category,
  Coupon,
  PaymentMethodConfig,
  Product,
  PublicSettings,
} from '../types/marketplace.ts';

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat-electronics',
    name: 'Electronics & Gadgets',
    slug: 'electronics-gadgets',
    description: 'Smartwatches, ANC audio, power banks, and everyday tech.',
    iconName: 'Cpu',
    order: 1,
    active: true,
    createdAt: 1735689600000,
  },
  {
    id: 'cat-toys-baby',
    name: 'Toys & Baby Products',
    slug: 'toys-baby-products',
    description: 'Educational wooden toys, plush essentials, and baby care.',
    iconName: 'Baby',
    order: 2,
    active: true,
    createdAt: 1735689600000,
  },
  {
    id: 'cat-fashion',
    name: 'Fashion & Clothing',
    slug: 'fashion-clothing',
    description: 'Tailored shirts, everyday apparel, and leather accessories.',
    iconName: 'Shirt',
    order: 3,
    active: true,
    createdAt: 1735689600000,
  },
  {
    id: 'cat-home-kitchen',
    name: 'Home & Kitchen',
    slug: 'home-kitchen',
    description: 'Precision coffee kettles, modern cookware, and living essentials.',
    iconName: 'Home',
    order: 4,
    active: true,
    createdAt: 1735689600000,
  },
  {
    id: 'cat-beauty',
    name: 'Beauty & Personal Care',
    slug: 'beauty-personal-care',
    description: 'Botanical serums, daily hydrators, and grooming sets.',
    iconName: 'Sparkles',
    order: 5,
    active: true,
    createdAt: 1735689600000,
  },
  {
    id: 'cat-sports',
    name: 'Sports & Outdoor',
    slug: 'sports-outdoor',
    description: 'Training gear, match footballs, and outdoor fitness equipment.',
    iconName: 'Dumbbell',
    order: 6,
    active: true,
    createdAt: 1735689600000,
  },
  {
    id: 'cat-digital',
    name: 'Digital Products',
    slug: 'digital-products',
    description: 'Authorized templates, design assets, graphics, and e-books.',
    iconName: 'FileArchive',
    order: 7,
    active: true,
    createdAt: 1735689600000,
  },
  {
    id: 'cat-courses',
    name: 'Online Courses',
    slug: 'online-courses',
    description: 'Practical video courses in animation, AI workflows, and commerce.',
    iconName: 'GraduationCap',
    order: 8,
    active: true,
    createdAt: 1735689600000,
  },
  {
    id: 'cat-ai-subs',
    name: 'AI Subscriptions',
    slug: 'ai-subscriptions',
    description: 'Authorized ChatGPT, Gemini, Claude, and Grok subscription plans.',
    iconName: 'Bot',
    order: 9,
    active: true,
    createdAt: 1735689600000,
  },
  {
    id: 'cat-other',
    name: 'Other Products',
    slug: 'other-products',
    description: 'Seasonal bundles, gift kits, and specialty merchandise.',
    iconName: 'Package',
    order: 10,
    active: true,
    createdAt: 1735689600000,
  },
];

// Production-clean catalog: no demo or placeholder products pre-seeded.
// Owner adds real products, courses, AI subscriptions, and digital items via Admin Dashboard.
export const DEFAULT_PRODUCTS: Product[] = [];

export const DEFAULT_PAYMENT_METHODS: PaymentMethodConfig[] = [
  {
    id: 'pm-bkash',
    name: 'bKash',
    type: 'mobile_wallet',
    accountNumber: '',
    accountType: 'Send Money / Payment',
    instructions:
      'Send the advance payment amount via bKash and enter your Transaction ID below. If the merchant number is not listed yet, confirm directly with Admin on WhatsApp.',
    active: true,
  },
  {
    id: 'pm-nagad',
    name: 'Nagad',
    type: 'mobile_wallet',
    accountNumber: '',
    accountType: 'Send Money / Payment',
    instructions:
      'Send the advance payment amount via Nagad and submit your TrxID for Admin verification.',
    active: true,
  },
  {
    id: 'pm-rocket',
    name: 'Rocket / Bank Transfer',
    type: 'bank',
    accountNumber: '',
    accountType: 'Bank / Mobile Banking',
    instructions:
      'Transfer the advance payment and submit the transaction reference for verification.',
    active: true,
  },
  {
    id: 'pm-cod-whatsapp',
    name: 'Cash on Delivery (Advance via WhatsApp)',
    type: 'cod',
    accountNumber: '',
    accountType: 'Courier COD + Advance Fee',
    instructions:
      'Place order now and pay the advance delivery + COD fee after confirming with Admin on WhatsApp. Remaining product price is paid to the courier.',
    active: true,
  },
];

export const DEFAULT_COUPONS: Coupon[] = [];

export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  storeName: 'LUCK BUSINESS SHOP',
  tagline: 'Shop Smart, Live Better',
  ownerName: 'Akash Mahmud Shuvo',
  topAnnouncement:
    'Nationwide Bangladesh Delivery · Outside Dhaka ৳160 + COD Fee ৳30 (৳190 Advance) · Support: +8801871112798',
  deliveryPolicy: {
    outsideDhakaFee: 160,
    insideDhakaFee: 160,
    codFee: 30,
    lowStockThreshold: 5,
  },
  whatsappNumber: '8801871112798',
  socialLinks: {
    facebook: 'https://www.facebook.com/profile.php?id=61591865617863',
    telegram: 'https://t.me/MrShuvoSir011',
    youtube: 'https://www.youtube.com/@GopalDadaAnimation',
  },
  contactEmail: 'akashmahmudshuvo51@gmail.com',
  contactLocation: 'Dhaka, Bangladesh (Nationwide Courier Delivery)',
  heroBanner: {
    id: 'banner-main',
    title: 'Shop Smart, Live Better',
    subtitle:
      'Your trusted destination for curated electronics, home essentials, fashion, authorized AI subscriptions, online courses, and digital downloads across Bangladesh.',
    badgeText: 'Official Marketplace · Akash Mahmud Shuvo',
    imageUrl: '/assets/aistudio/Luck_Business_Shop_Promotional_Banner_05274d3e.png',
    ctaLabel: 'Browse Marketplace',
    ctaTarget: 'catalog',
    active: true,
  },
  twoFactorEnabled: false,
  whatsappCloudConfigured: false,
};
