import { sql } from 'drizzle-orm';
import { db, pglite, pool } from './index.ts';

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id serial PRIMARY KEY,
    uid text NOT NULL UNIQUE,
    email text NOT NULL,
    name text,
    phone text,
    created_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS admin_users (
    id serial PRIMARY KEY,
    uid text,
    email text NOT NULL UNIQUE,
    name text NOT NULL,
    role text DEFAULT 'super_admin' NOT NULL,
    password_hash text,
    is_active boolean DEFAULT true NOT NULL,
    last_login_at timestamp,
    created_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id serial PRIMARY KEY,
    name text NOT NULL,
    slug text NOT NULL UNIQUE,
    description text DEFAULT '',
    image_url text DEFAULT '',
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id serial PRIMARY KEY,
    name text NOT NULL,
    slug text NOT NULL UNIQUE,
    sku text NOT NULL UNIQUE,
    description text NOT NULL,
    fabric_info text DEFAULT '100% Combed French Terry Cotton · 280 GSM Heavyweight' NOT NULL,
    wash_care text DEFAULT 'Machine wash cold inside out. Do not bleach. Tumble dry low or hang dry in shade.' NOT NULL,
    delivery_info text DEFAULT 'Dispatched within 24-48 hours. Pan-India tracked delivery in 3-6 business days.' NOT NULL,
    original_price integer NOT NULL,
    selling_price integer NOT NULL,
    discount_percent integer DEFAULT 0 NOT NULL,
    category_id integer REFERENCES categories(id) ON DELETE SET NULL,
    gender text DEFAULT 'unisex' NOT NULL,
    tags jsonb DEFAULT '[]'::jsonb NOT NULL,
    specifications jsonb DEFAULT '{}'::jsonb NOT NULL,
    video_url text DEFAULT '',
    is_featured boolean DEFAULT false NOT NULL,
    is_trending boolean DEFAULT false NOT NULL,
    is_best_seller boolean DEFAULT false NOT NULL,
    is_new_arrival boolean DEFAULT false NOT NULL,
    is_limited_drop boolean DEFAULT false NOT NULL,
    is_published boolean DEFAULT true NOT NULL,
    created_at timestamp DEFAULT now() NOT NULL,
    updated_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS product_images (
    id serial PRIMARY KEY,
    product_id integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    url text NOT NULL,
    alt text DEFAULT '',
    sort_order integer DEFAULT 0 NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS product_variants (
    id serial PRIMARY KEY,
    product_id integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    size text NOT NULL,
    color_name text NOT NULL,
    color_hex text DEFAULT '#050505' NOT NULL,
    stock_qty integer DEFAULT 0 NOT NULL,
    low_stock_threshold integer DEFAULT 5 NOT NULL,
    sku_suffix text DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS inventory_logs (
    id serial PRIMARY KEY,
    variant_id integer REFERENCES product_variants(id) ON DELETE CASCADE,
    product_id integer REFERENCES products(id) ON DELETE CASCADE,
    change_qty integer NOT NULL,
    previous_qty integer NOT NULL,
    new_qty integer NOT NULL,
    reason text NOT NULL,
    order_id integer,
    actor_email text DEFAULT 'system',
    created_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS customers (
    id serial PRIMARY KEY,
    name text NOT NULL,
    phone text NOT NULL UNIQUE,
    email text DEFAULT '' NOT NULL,
    total_spent integer DEFAULT 0 NOT NULL,
    orders_count integer DEFAULT 0 NOT NULL,
    created_at timestamp DEFAULT now() NOT NULL,
    updated_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS customer_addresses (
    id serial PRIMARY KEY,
    customer_id integer NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    address_line text NOT NULL,
    city text NOT NULL,
    state text NOT NULL,
    pin_code text NOT NULL,
    is_default boolean DEFAULT true NOT NULL,
    created_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id serial PRIMARY KEY,
    order_code text NOT NULL UNIQUE,
    customer_id integer REFERENCES customers(id) ON DELETE SET NULL,
    customer_name text NOT NULL,
    customer_phone text NOT NULL,
    customer_email text NOT NULL,
    address_line text NOT NULL,
    city text NOT NULL,
    state text NOT NULL,
    pin_code text NOT NULL,
    subtotal integer NOT NULL,
    discount_amount integer DEFAULT 0 NOT NULL,
    coupon_code text,
    shipping_fee integer DEFAULT 0 NOT NULL,
    total_amount integer NOT NULL,
    payment_method text NOT NULL,
    payment_status text DEFAULT 'AWAITING_PAYMENT' NOT NULL,
    order_status text DEFAULT 'PENDING CONFIRMATION' NOT NULL,
    tracking_number text DEFAULT '',
    whatsapp_message text DEFAULT '',
    whatsapp_status text DEFAULT 'INQUIRY_OPENED' NOT NULL,
    internal_notes text DEFAULT '',
    created_at timestamp DEFAULT now() NOT NULL,
    updated_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id serial PRIMARY KEY,
    order_id integer NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id integer REFERENCES products(id) ON DELETE SET NULL,
    variant_id integer REFERENCES product_variants(id) ON DELETE SET NULL,
    product_name text NOT NULL,
    sku text NOT NULL,
    size text NOT NULL,
    color_name text NOT NULL,
    quantity integer NOT NULL,
    unit_price integer NOT NULL,
    line_total integer NOT NULL,
    image_url text DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS order_history (
    id serial PRIMARY KEY,
    order_id integer NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    status text NOT NULL,
    note text DEFAULT '',
    actor text DEFAULT 'system',
    created_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS payments (
    id serial PRIMARY KEY,
    order_id integer NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    amount integer NOT NULL,
    method text NOT NULL,
    status text DEFAULT 'AWAITING_PAYMENT' NOT NULL,
    utr_number text DEFAULT '',
    screenshot_url text DEFAULT '',
    verified_by text,
    verified_at timestamp,
    notes text DEFAULT '',
    created_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coupons (
    id serial PRIMARY KEY,
    code text NOT NULL UNIQUE,
    discount_type text NOT NULL,
    discount_value integer NOT NULL,
    min_order_value integer DEFAULT 0 NOT NULL,
    max_discount_value integer,
    expires_at timestamp,
    usage_limit integer,
    used_count integer DEFAULT 0 NOT NULL,
    product_id integer REFERENCES products(id) ON DELETE SET NULL,
    category_id integer REFERENCES categories(id) ON DELETE SET NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coupon_usage (
    id serial PRIMARY KEY,
    coupon_id integer NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
    order_id integer NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    customer_phone text NOT NULL,
    discount_applied integer NOT NULL,
    created_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS shipping_settings (
    id serial PRIMARY KEY,
    standard_fee integer DEFAULT 149 NOT NULL,
    free_shipping_threshold integer DEFAULT 2999 NOT NULL,
    express_fee integer DEFAULT 299 NOT NULL,
    cod_available boolean DEFAULT true NOT NULL,
    serviceable_pin_prefixes jsonb DEFAULT '[]'::jsonb NOT NULL,
    delivery_estimate text DEFAULT '3–6 Business Days across India' NOT NULL,
    shipping_policy text DEFAULT 'All orders are dispatched from our Mumbai studio within 24-48 hours with end-to-end tracking.' NOT NULL,
    return_policy text DEFAULT '7-day size exchange or store credit on unworn garments with original tags intact.' NOT NULL,
    updated_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS product_reviews (
    id serial PRIMARY KEY,
    product_id integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    author_name text NOT NULL,
    rating integer NOT NULL,
    title text DEFAULT '',
    comment text NOT NULL,
    is_verified_purchase boolean DEFAULT false NOT NULL,
    is_approved boolean DEFAULT true NOT NULL,
    created_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS homepage_sections (
    id serial PRIMARY KEY,
    key text NOT NULL UNIQUE,
    title text NOT NULL,
    subtitle text DEFAULT '',
    description text DEFAULT '',
    cta_label text DEFAULT '',
    cta_url text DEFAULT '',
    secondary_cta_label text DEFAULT '',
    secondary_cta_url text DEFAULT '',
    desktop_banner_url text DEFAULT '',
    mobile_banner_url text DEFAULT '',
    sort_order integer DEFAULT 0 NOT NULL,
    is_enabled boolean DEFAULT true NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS website_settings (
    id serial PRIMARY KEY,
    brand_name text DEFAULT 'LOST IN CULTURE' NOT NULL,
    tagline text DEFAULT 'WEAR THE DIFFERENCE.' NOT NULL,
    logo_url text DEFAULT '/assets/aistudio/Lost_in_Culture_Gothic_Streetwear_Emblem_e3a9c5ca.png' NOT NULL,
    favicon_url text DEFAULT '/assets/aistudio/Lost_in_Culture_Gothic_Streetwear_Emblem_e3a9c5ca.png' NOT NULL,
    contact_email text DEFAULT 'concierge@lostinculture.in' NOT NULL,
    contact_phone text DEFAULT '+91 93246 23604' NOT NULL,
    whatsapp_number text DEFAULT '919324623604' NOT NULL,
    whatsapp_display text DEFAULT '+91 93246 23604' NOT NULL,
    business_address text DEFAULT 'Lower Parel Atelier, Mumbai 400013, Maharashtra, India' NOT NULL,
    instagram_url text DEFAULT 'https://instagram.com/lostinculture' NOT NULL,
    facebook_url text DEFAULT 'https://facebook.com/lostinculture' NOT NULL,
    youtube_url text DEFAULT 'https://youtube.com/@lostinculture' NOT NULL,
    seo_title text DEFAULT 'LOST IN CULTURE — WEAR THE DIFFERENCE.' NOT NULL,
    seo_description text DEFAULT 'Luxury dark streetwear crafted in India. Oversized tees, heavyweight hoodies, and limited edition drops.' NOT NULL,
    upi_enabled boolean DEFAULT true NOT NULL,
    cod_enabled boolean DEFAULT true NOT NULL,
    upi_id text DEFAULT 'lostinculture@okicici' NOT NULL,
    upi_receiver_name text DEFAULT 'LOST IN CULTURE APPAREL' NOT NULL,
    upi_instructions text DEFAULT 'Scan the QR code with any UPI app (GPay, PhonePe, Paytm), complete payment, and submit your 12-digit UTR number and screenshot below.' NOT NULL,
    upi_qr_url text DEFAULT '' NOT NULL,
    whatsapp_cloud_enabled boolean DEFAULT false NOT NULL,
    whatsapp_cloud_phone_id text DEFAULT '' NOT NULL,
    privacy_policy text DEFAULT 'We collect customer contact and shipping details strictly to process your orders and coordinate delivery via WhatsApp and courier partners.' NOT NULL,
    terms_conditions text DEFAULT 'All orders placed through LOST IN CULTURE are subject to stock verification and order confirmation.' NOT NULL,
    about_us text DEFAULT 'Born in Mumbai for those who refuse conformity. LOST IN CULTURE blends heavyweight architectural silhouettes with gothic-inspired typography and artisanal dyeing.' NOT NULL,
    updated_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS whatsapp_inquiries (
    id serial PRIMARY KEY,
    order_id integer REFERENCES orders(id) ON DELETE SET NULL,
    product_id integer REFERENCES products(id) ON DELETE SET NULL,
    customer_phone text DEFAULT '',
    customer_name text DEFAULT '',
    message_preview text NOT NULL,
    inquiry_type text DEFAULT 'cart_order' NOT NULL,
    status text DEFAULT 'INQUIRY_OPENED' NOT NULL,
    created_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id serial PRIMARY KEY,
    email text NOT NULL UNIQUE,
    created_at timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS uploaded_assets (
    id serial PRIMARY KEY,
    filename text NOT NULL,
    mime_type text NOT NULL,
    data_base64 text NOT NULL,
    created_at timestamp DEFAULT now() NOT NULL
  )`,
];

let schemaReadyPromise: Promise<void> | null = null;

export async function ensureSchema(): Promise<void> {
  if (schemaReadyPromise) return schemaReadyPromise;
  schemaReadyPromise = (async () => {
    const batchSql = SCHEMA_STATEMENTS.join(';\n') + ';';
    if (pglite) {
      await pglite.exec(batchSql);
      return;
    }
    if (pool) {
      await pool.query(batchSql);
      return;
    }
    for (const stmt of SCHEMA_STATEMENTS) {
      await db.execute(sql.raw(stmt));
    }
  })().catch((err) => {
    schemaReadyPromise = null;
    throw err;
  });
  return schemaReadyPromise;
}
