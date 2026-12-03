export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductImage {
  id: number;
  productId: number;
  url: string;
  alt: string | null;
  sortOrder: number;
}

export interface ProductVariant {
  id: number;
  productId: number;
  size: string;
  colorName: string;
  colorHex: string;
  stockQty: number;
  lowStockThreshold: number;
  skuSuffix: string | null;
}

export interface ProductReview {
  id: number;
  productId: number;
  authorName: string;
  rating: number;
  title: string | null;
  comment: string;
  isVerifiedPurchase: boolean;
  isApproved: boolean;
  createdAt: string;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string;
  description: string;
  fabricInfo: string;
  washCare: string;
  deliveryInfo: string;
  originalPrice: number;
  sellingPrice: number;
  discountPercent: number;
  categoryId: number | null;
  categoryName?: string;
  categorySlug?: string;
  gender: string;
  tags: string[];
  specifications: Record<string, string>;
  videoUrl: string | null;
  isFeatured: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isLimitedDrop: boolean;
  isPublished: boolean;
  images: ProductImage[];
  variants: ProductVariant[];
  reviews: ProductReview[];
  createdAt: string;
}

export interface HomepageSection {
  id: number;
  key: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
  secondaryCtaLabel: string | null;
  secondaryCtaUrl: string | null;
  desktopBannerUrl: string | null;
  mobileBannerUrl: string | null;
  sortOrder: number;
  isEnabled: boolean;
  config: Record<string, unknown>;
}

export interface WebsiteSettings {
  id: number;
  brandName: string;
  tagline: string;
  logoUrl: string;
  faviconUrl: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  businessAddress: string;
  instagramUrl: string;
  facebookUrl: string;
  youtubeUrl: string;
  seoTitle: string;
  seoDescription: string;
  upiEnabled: boolean;
  codEnabled: boolean;
  upiId: string;
  upiReceiverName: string;
  upiInstructions: string;
  upiQrUrl: string;
  whatsappCloudEnabled: boolean;
  whatsappCloudPhoneId: string;
  privacyPolicy: string;
  termsConditions: string;
  aboutUs: string;
}

export interface ShippingSettings {
  id: number;
  standardFee: number;
  freeShippingThreshold: number;
  expressFee: number;
  codAvailable: boolean;
  serviceablePinPrefixes: string[];
  deliveryEstimate: string;
  shippingPolicy: string;
  returnPolicy: string;
}

export interface CartItem {
  productId: number;
  variantId: number;
  name: string;
  sku: string;
  slug: string;
  size: string;
  colorName: string;
  colorHex: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  imageUrl: string;
  maxStock: number;
}

export interface OrderItemRecord {
  id: number;
  orderId: number;
  productId: number | null;
  variantId: number | null;
  productName: string;
  sku: string;
  size: string;
  colorName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  imageUrl: string | null;
}

export interface OrderHistoryRecord {
  id: number;
  orderId: number;
  status: string;
  note: string | null;
  actor: string | null;
  createdAt: string;
}

export interface PaymentRecord {
  id: number;
  orderId: number;
  amount: number;
  method: string;
  status: string;
  utrNumber: string | null;
  screenshotUrl: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  notes: string | null;
  createdAt: string;
}

export interface OrderRecord {
  id: number;
  orderCode: string;
  customerId: number | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  addressLine: string;
  city: string;
  state: string;
  pinCode: string;
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  trackingNumber: string | null;
  whatsappMessage: string | null;
  whatsappStatus: string;
  internalNotes: string | null;
  createdAt: string;
  updatedAt: string;
  items?: OrderItemRecord[];
  history?: OrderHistoryRecord[];
  payments?: PaymentRecord[];
}
