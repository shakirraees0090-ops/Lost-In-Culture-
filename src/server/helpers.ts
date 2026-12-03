import { eq, asc, desc } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  categories,
  coupons,
  productImages,
  productReviews,
  products,
  productVariants,
  shippingSettings,
  websiteSettings,
} from '../db/schema.ts';

export function formatINR(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

export function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function computeDiscountPercent(originalPrice: number, sellingPrice: number): number {
  if (!originalPrice || originalPrice <= 0 || sellingPrice >= originalPrice) return 0;
  return Math.round(((originalPrice - sellingPrice) / originalPrice) * 100);
}

export function isValidSafeUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function getHydratedProducts(onlyPublished = true) {
  const [prodRows, catRows, imgRows, varRows, revRows] = await Promise.all([
    onlyPublished
      ? db.select().from(products).where(eq(products.isPublished, true)).orderBy(desc(products.createdAt))
      : db.select().from(products).orderBy(desc(products.createdAt)),
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db.select().from(productImages).orderBy(asc(productImages.sortOrder)),
    db.select().from(productVariants),
    db.select().from(productReviews).orderBy(desc(productReviews.createdAt)),
  ]);

  const catMap = new Map<number, typeof catRows[number]>();
  for (const c of catRows) catMap.set(c.id, c);

  const imgMap = new Map<number, typeof imgRows>();
  for (const img of imgRows) {
    const list = imgMap.get(img.productId) || [];
    list.push(img);
    imgMap.set(img.productId, list);
  }

  const varMap = new Map<number, typeof varRows>();
  for (const v of varRows) {
    const list = varMap.get(v.productId) || [];
    list.push(v);
    varMap.set(v.productId, list);
  }

  const revMap = new Map<number, typeof revRows>();
  for (const r of revRows) {
    if (onlyPublished && !r.isApproved) continue;
    const list = revMap.get(r.productId) || [];
    list.push(r);
    revMap.set(r.productId, list);
  }

  return prodRows.map((p) => {
    const cat = p.categoryId ? catMap.get(p.categoryId) : undefined;
    return {
      ...p,
      categoryName: cat?.name || 'Streetwear',
      categorySlug: cat?.slug || 'streetwear',
      images: imgMap.get(p.id) || [],
      variants: varMap.get(p.id) || [],
      reviews: revMap.get(p.id) || [],
    };
  });
}

export async function validateAndCalculateCoupon(params: {
  code?: string;
  subtotal: number;
  items: Array<{ productId: number; categoryId: number | null; lineTotal: number }>;
}) {
  if (!params.code || !params.code.trim()) {
    return { valid: false, discountAmount: 0, coupon: null, error: '' };
  }
  const normalized = params.code.trim().toUpperCase();
  const rows = await db
    .select()
    .from(coupons)
    .where(eq(coupons.code, normalized))
    .limit(1);
  const coupon = rows[0];
  if (!coupon || !coupon.isActive) {
    return { valid: false, discountAmount: 0, coupon: null, error: 'Coupon code is invalid or inactive.' };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { valid: false, discountAmount: 0, coupon: null, error: 'This coupon has expired.' };
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discountAmount: 0, coupon: null, error: 'Coupon usage limit has been reached.' };
  }
  if (params.subtotal < coupon.minOrderValue) {
    return {
      valid: false,
      discountAmount: 0,
      coupon: null,
      error: `Minimum order value of ${formatINR(coupon.minOrderValue)} required.`,
    };
  }

  let eligibleTotal = params.subtotal;
  if (coupon.productId) {
    eligibleTotal = params.items
      .filter((i) => i.productId === coupon.productId)
      .reduce((acc, i) => acc + i.lineTotal, 0);
    if (eligibleTotal <= 0) {
      return { valid: false, discountAmount: 0, coupon: null, error: 'Coupon is not valid for items in your bag.' };
    }
  } else if (coupon.categoryId) {
    eligibleTotal = params.items
      .filter((i) => i.categoryId === coupon.categoryId)
      .reduce((acc, i) => acc + i.lineTotal, 0);
    if (eligibleTotal <= 0) {
      return { valid: false, discountAmount: 0, coupon: null, error: 'Coupon is not valid for this category.' };
    }
  }

  let discount = 0;
  if (coupon.discountType === 'percentage') {
    discount = Math.round((eligibleTotal * coupon.discountValue) / 100);
    if (coupon.maxDiscountValue !== null && discount > coupon.maxDiscountValue) {
      discount = coupon.maxDiscountValue;
    }
  } else {
    discount = Math.min(eligibleTotal, coupon.discountValue);
  }

  return { valid: true, discountAmount: Math.max(0, discount), coupon, error: '' };
}

export async function calculateShipping(params: {
  subtotalAfterDiscount: number;
  pinCode?: string;
  express?: boolean;
}) {
  const rows = await db.select().from(shippingSettings).limit(1);
  const ship = rows[0];
  if (!ship) {
    return { serviceable: true, fee: params.subtotalAfterDiscount >= 2999 ? 0 : 149, estimate: '3–6 Business Days' };
  }

  const prefixes = Array.isArray(ship.serviceablePinPrefixes) ? ship.serviceablePinPrefixes : [];
  if (params.pinCode && prefixes.length > 0) {
    const cleanPin = params.pinCode.trim();
    const ok = prefixes.some((prefix) => cleanPin.startsWith(prefix.trim()));
    if (!ok) {
      return {
        serviceable: false,
        fee: ship.standardFee,
        estimate: ship.deliveryEstimate,
        error: `PIN code ${cleanPin} is currently outside serviceable delivery zones.`,
      };
    }
  }

  if (params.express) {
    return { serviceable: true, fee: ship.expressFee, estimate: '1–3 Business Days (Express)' };
  }

  const fee =
    params.subtotalAfterDiscount >= ship.freeShippingThreshold ? 0 : ship.standardFee;

  return { serviceable: true, fee, estimate: ship.deliveryEstimate };
}

export function buildWhatsAppOrderMessage(params: {
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  addressLine: string;
  city: string;
  state: string;
  pinCode: string;
  items: Array<{
    productName: string;
    size: string;
    colorName: string;
    quantity: number;
    lineTotal: number;
  }>;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatusLabel: string;
}) {
  const first = params.items[0];
  const rest = params.items.slice(1);
  const additionalLines =
    rest.length > 0
      ? `\nAdditional Products:\n${rest
          .map(
            (item, idx) =>
              `${idx + 2}. ${item.productName} (${item.size} / ${item.colorName}) x${item.quantity} — ₹${item.lineTotal.toLocaleString('en-IN')}`
          )
          .join('\n')}\n`
      : '';

  return `NEW ORDER INQUIRY – LOST IN CULTURE

Order ID: #${params.orderCode}

CUSTOMER DETAILS

Name: ${params.customerName}
Phone: ${params.customerPhone}
Email: ${params.customerEmail}

DELIVERY ADDRESS

Address: ${params.addressLine}
City: ${params.city}
State: ${params.state}
PIN Code: ${params.pinCode}

ORDER DETAILS

Product: ${first ? first.productName : ''}
Size: ${first ? first.size : ''}
Colour: ${first ? first.colorName : ''}
Quantity: ${first ? first.quantity : 1}
Price: ₹${first ? first.lineTotal.toLocaleString('en-IN') : 0}
${additionalLines}
PAYMENT DETAILS

Subtotal: ₹${params.subtotal.toLocaleString('en-IN')}
Discount: ₹${params.discountAmount.toLocaleString('en-IN')}
Shipping: ₹${params.shippingFee.toLocaleString('en-IN')}
TOTAL: ₹${params.totalAmount.toLocaleString('en-IN')}

Payment Method: ${params.paymentMethod === 'UPI_QR' ? 'UPI QR' : 'Cash on Delivery'}
Payment Status: ${params.paymentStatusLabel}

Please confirm this order.`;
}

export async function sendWhatsAppCloudNotificationIfConfigured(params: {
  orderCode: string;
  customerName: string;
  totalAmount: number;
}): Promise<{ sent: boolean; reason?: string }> {
  const token = process.env.WHATSAPP_CLOUD_ACCESS_TOKEN;
  const settingsRows = await db.select().from(websiteSettings).limit(1);
  const settings = settingsRows[0];
  if (!token || !settings?.whatsappCloudEnabled || !settings?.whatsappCloudPhoneId) {
    return { sent: false, reason: 'Cloud API not configured; using click-to-WhatsApp flow' };
  }
  try {
    const response = await fetch(
      `https://graph.facebook.com/v19.0/${encodeURIComponent(settings.whatsappCloudPhoneId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: settings.whatsappNumber,
          type: 'template',
          template: {
            name: 'order_alert',
            language: { code: 'en' },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: `#${params.orderCode}` },
                  { type: 'text', text: params.customerName },
                  { type: 'text', text: `₹${params.totalAmount}` },
                ],
              },
            ],
          },
        }),
      }
    );
    if (!response.ok) {
      return { sent: false, reason: 'WhatsApp Cloud API returned non-200 status' };
    }
    return { sent: true };
  } catch {
    return { sent: false, reason: 'WhatsApp Cloud API request failed' };
  }
}
