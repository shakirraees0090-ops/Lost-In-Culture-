import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name'),
  phone: text('phone'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminUsers = pgTable('admin_users', {
  id: serial('id').primaryKey(),
  uid: text('uid'),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  role: text('role').notNull().default('super_admin'), // super_admin | product_manager | order_manager | content_manager
  passwordHash: text('password_hash'),
  isActive: boolean('is_active').default(true).notNull(),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description').default(''),
  imageUrl: text('image_url').default(''),
  sortOrder: integer('sort_order').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  sku: text('sku').notNull().unique(),
  description: text('description').notNull(),
  fabricInfo: text('fabric_info').default('100% Combed French Terry Cotton · 280 GSM Heavyweight').notNull(),
  washCare: text('wash_care').default('Machine wash cold inside out. Do not bleach. Tumble dry low or hang dry in shade.').notNull(),
  deliveryInfo: text('delivery_info').default('Dispatched within 24-48 hours. Pan-India tracked delivery in 3-6 business days.').notNull(),
  originalPrice: integer('original_price').notNull(),
  sellingPrice: integer('selling_price').notNull(),
  discountPercent: integer('discount_percent').default(0).notNull(),
  categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
  gender: text('gender').default('unisex').notNull(), // men | women | unisex
  tags: jsonb('tags').$type<string[]>().default([]).notNull(),
  specifications: jsonb('specifications').$type<Record<string, string>>().default({}).notNull(),
  videoUrl: text('video_url').default(''),
  isFeatured: boolean('is_featured').default(false).notNull(),
  isTrending: boolean('is_trending').default(false).notNull(),
  isBestSeller: boolean('is_best_seller').default(false).notNull(),
  isNewArrival: boolean('is_new_arrival').default(false).notNull(),
  isLimitedDrop: boolean('is_limited_drop').default(false).notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const productImages = pgTable('product_images', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  url: text('url').notNull(),
  alt: text('alt').default(''),
  sortOrder: integer('sort_order').default(0).notNull(),
});

export const productVariants = pgTable('product_variants', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  size: text('size').notNull(), // S | M | L | XL | XXL | ONE SIZE
  colorName: text('color_name').notNull(),
  colorHex: text('color_hex').default('#050505').notNull(),
  stockQty: integer('stock_qty').default(0).notNull(),
  lowStockThreshold: integer('low_stock_threshold').default(5).notNull(),
  skuSuffix: text('sku_suffix').default(''),
});

export const inventoryLogs = pgTable('inventory_logs', {
  id: serial('id').primaryKey(),
  variantId: integer('variant_id').references(() => productVariants.id, { onDelete: 'cascade' }),
  productId: integer('product_id').references(() => products.id, { onDelete: 'cascade' }),
  changeQty: integer('change_qty').notNull(),
  previousQty: integer('previous_qty').notNull(),
  newQty: integer('new_qty').notNull(),
  reason: text('reason').notNull(),
  orderId: integer('order_id'),
  actorEmail: text('actor_email').default('system'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  phone: text('phone').notNull().unique(),
  email: text('email').default('').notNull(),
  totalSpent: integer('total_spent').default(0).notNull(),
  ordersCount: integer('orders_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const customerAddresses = pgTable('customer_addresses', {
  id: serial('id').primaryKey(),
  customerId: integer('customer_id')
    .references(() => customers.id, { onDelete: 'cascade' })
    .notNull(),
  addressLine: text('address_line').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  pinCode: text('pin_code').notNull(),
  isDefault: boolean('is_default').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(),
  customerId: integer('customer_id').references(() => customers.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  customerEmail: text('customer_email').notNull(),
  addressLine: text('address_line').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  pinCode: text('pin_code').notNull(),
  subtotal: integer('subtotal').notNull(),
  discountAmount: integer('discount_amount').default(0).notNull(),
  couponCode: text('coupon_code'),
  shippingFee: integer('shipping_fee').default(0).notNull(),
  totalAmount: integer('total_amount').notNull(),
  paymentMethod: text('payment_method').notNull(), // UPI_QR | COD
  paymentStatus: text('payment_status').default('AWAITING_PAYMENT').notNull(), // AWAITING_PAYMENT | VERIFICATION_PENDING | VERIFIED | REJECTED | REFUNDED
  orderStatus: text('order_status').default('PENDING CONFIRMATION').notNull(), // PENDING CONFIRMATION | CONFIRMED | PROCESSING | PACKED | SHIPPED | DELIVERED | CANCELLED | REFUNDED
  trackingNumber: text('tracking_number').default(''),
  whatsappMessage: text('whatsapp_message').default(''),
  whatsappStatus: text('whatsapp_status').default('INQUIRY_OPENED').notNull(), // PENDING_SEND | INQUIRY_OPENED | CONFIRMED_ON_WHATSAPP
  internalNotes: text('internal_notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  variantId: integer('variant_id').references(() => productVariants.id, { onDelete: 'set null' }),
  productName: text('product_name').notNull(),
  sku: text('sku').notNull(),
  size: text('size').notNull(),
  colorName: text('color_name').notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: integer('unit_price').notNull(),
  lineTotal: integer('line_total').notNull(),
  imageUrl: text('image_url').default(''),
});

export const orderHistory = pgTable('order_history', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  status: text('status').notNull(),
  note: text('note').default(''),
  actor: text('actor').default('system'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  amount: integer('amount').notNull(),
  method: text('method').notNull(), // UPI_QR | COD
  status: text('status').default('AWAITING_PAYMENT').notNull(),
  utrNumber: text('utr_number').default(''),
  screenshotUrl: text('screenshot_url').default(''),
  verifiedBy: text('verified_by'),
  verifiedAt: timestamp('verified_at'),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  discountType: text('discount_type').notNull(), // percentage | fixed
  discountValue: integer('discount_value').notNull(),
  minOrderValue: integer('min_order_value').default(0).notNull(),
  maxDiscountValue: integer('max_discount_value'),
  expiresAt: timestamp('expires_at'),
  usageLimit: integer('usage_limit'),
  usedCount: integer('used_count').default(0).notNull(),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const couponUsage = pgTable('coupon_usage', {
  id: serial('id').primaryKey(),
  couponId: integer('coupon_id')
    .references(() => coupons.id, { onDelete: 'cascade' })
    .notNull(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  customerPhone: text('customer_phone').notNull(),
  discountApplied: integer('discount_applied').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const shippingSettings = pgTable('shipping_settings', {
  id: serial('id').primaryKey(),
  standardFee: integer('standard_fee').default(149).notNull(),
  freeShippingThreshold: integer('free_shipping_threshold').default(2999).notNull(),
  expressFee: integer('express_fee').default(299).notNull(),
  codAvailable: boolean('cod_available').default(true).notNull(),
  serviceablePinPrefixes: jsonb('serviceable_pin_prefixes').$type<string[]>().default([]).notNull(),
  deliveryEstimate: text('delivery_estimate').default('3–6 Business Days across India').notNull(),
  shippingPolicy: text('shipping_policy').default('All orders are dispatched from our Mumbai studio within 24-48 hours with end-to-end tracking.').notNull(),
  returnPolicy: text('return_policy').default('7-day size exchange or store credit on unworn garments with original tags intact.').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const productReviews = pgTable('product_reviews', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  authorName: text('author_name').notNull(),
  rating: integer('rating').notNull(),
  title: text('title').default(''),
  comment: text('comment').notNull(),
  isVerifiedPurchase: boolean('is_verified_purchase').default(false).notNull(),
  isApproved: boolean('is_approved').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const homepageSections = pgTable('homepage_sections', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(), // hero | new_arrivals | trending | oversized_tees | graphic_tees | hoodies | best_sellers | featured_collections | limited_drops | reviews | instagram | brand_story | newsletter
  title: text('title').notNull(),
  subtitle: text('subtitle').default(''),
  description: text('description').default(''),
  ctaLabel: text('cta_label').default(''),
  ctaUrl: text('cta_url').default(''),
  secondaryCtaLabel: text('secondary_cta_label').default(''),
  secondaryCtaUrl: text('secondary_cta_url').default(''),
  desktopBannerUrl: text('desktop_banner_url').default(''),
  mobileBannerUrl: text('mobile_banner_url').default(''),
  sortOrder: integer('sort_order').default(0).notNull(),
  isEnabled: boolean('is_enabled').default(true).notNull(),
  config: jsonb('config').$type<Record<string, unknown>>().default({}).notNull(),
});

export const websiteSettings = pgTable('website_settings', {
  id: serial('id').primaryKey(),
  brandName: text('brand_name').default('LOST IN CULTURE').notNull(),
  tagline: text('tagline').default('WEAR THE DIFFERENCE.').notNull(),
  logoUrl: text('logo_url').default('/assets/aistudio/Lost_in_Culture_Gothic_Streetwear_Emblem_e3a9c5ca.png').notNull(),
  faviconUrl: text('favicon_url').default('/assets/aistudio/Lost_in_Culture_Gothic_Streetwear_Emblem_e3a9c5ca.png').notNull(),
  contactEmail: text('contact_email').default('concierge@lostinculture.in').notNull(),
  contactPhone: text('contact_phone').default('+91 93246 23604').notNull(),
  whatsappNumber: text('whatsapp_number').default('919324623604').notNull(),
  whatsappDisplay: text('whatsapp_display').default('+91 93246 23604').notNull(),
  businessAddress: text('business_address').default('Lower Parel Atelier, Mumbai 400013, Maharashtra, India').notNull(),
  instagramUrl: text('instagram_url').default('https://instagram.com/lostinculture').notNull(),
  facebookUrl: text('facebook_url').default('https://facebook.com/lostinculture').notNull(),
  youtubeUrl: text('youtube_url').default('https://youtube.com/@lostinculture').notNull(),
  seoTitle: text('seo_title').default('LOST IN CULTURE — WEAR THE DIFFERENCE.').notNull(),
  seoDescription: text('seo_description').default('Luxury dark streetwear crafted in India. Oversized tees, heavyweight hoodies, and limited edition drops.').notNull(),
  upiEnabled: boolean('upi_enabled').default(true).notNull(),
  codEnabled: boolean('cod_enabled').default(true).notNull(),
  upiId: text('upi_id').default('lostinculture@okicici').notNull(),
  upiReceiverName: text('upi_receiver_name').default('LOST IN CULTURE APPAREL').notNull(),
  upiInstructions: text('upi_instructions').default('Scan the QR code with any UPI app (GPay, PhonePe, Paytm), complete payment, and submit your 12-digit UTR number and screenshot below.').notNull(),
  upiQrUrl: text('upi_qr_url').default('').notNull(),
  whatsappCloudEnabled: boolean('whatsapp_cloud_enabled').default(false).notNull(),
  whatsappCloudPhoneId: text('whatsapp_cloud_phone_id').default('').notNull(),
  privacyPolicy: text('privacy_policy').default('We collect customer contact and shipping details strictly to process your orders and coordinate delivery via WhatsApp and courier partners.').notNull(),
  termsConditions: text('terms_conditions').default('All orders placed through LOST IN CULTURE are subject to stock verification and order confirmation.').notNull(),
  aboutUs: text('about_us').default('Born in Mumbai for those who refuse conformity. LOST IN CULTURE blends heavyweight architectural silhouettes with gothic-inspired typography and artisanal dyeing.').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const whatsappInquiries = pgTable('whatsapp_inquiries', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  customerPhone: text('customer_phone').default(''),
  customerName: text('customer_name').default(''),
  messagePreview: text('message_preview').notNull(),
  inquiryType: text('inquiry_type').default('cart_order').notNull(), // cart_order | product_inquiry | support
  status: text('status').default('INQUIRY_OPENED').notNull(), // INQUIRY_OPENED | CONFIRMED | CLOSED
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const uploadedAssets = pgTable('uploaded_assets', {
  id: serial('id').primaryKey(),
  filename: text('filename').notNull(),
  mimeType: text('mime_type').notNull(),
  dataBase64: text('data_base64').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  images: many(productImages),
  variants: many(productVariants),
  reviews: many(productReviews),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, {
    fields: [productImages.productId],
    references: [products.id],
  }),
}));

export const productVariantsRelations = relations(productVariants, ({ one }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
}));

export const productReviewsRelations = relations(productReviews, ({ one }) => ({
  product: one(products, {
    fields: [productReviews.productId],
    references: [products.id],
  }),
}));

export const ordersRelations = relations(orders, ({ many, one }) => ({
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  items: many(orderItems),
  history: many(orderHistory),
  payments: many(payments),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
}));

export const orderHistoryRelations = relations(orderHistory, ({ one }) => ({
  order: one(orders, {
    fields: [orderHistory.orderId],
    references: [orders.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.id],
  }),
}));
