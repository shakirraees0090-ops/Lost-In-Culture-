import { Router } from 'express';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  categories,
  couponUsage,
  coupons,
  customerAddresses,
  customers,
  homepageSections,
  inventoryLogs,
  newsletterSubscribers,
  orderHistory,
  orderItems,
  orders,
  payments,
  productReviews,
  products,
  productVariants,
  shippingSettings,
  uploadedAssets,
  websiteSettings,
  whatsappInquiries,
} from '../db/schema.ts';
import { ensureSeeded } from '../db/seed.ts';
import {
  buildWhatsAppOrderMessage,
  calculateShipping,
  getHydratedProducts,
  sendWhatsAppCloudNotificationIfConfigured,
  validateAndCalculateCoupon,
} from './helpers.ts';

export const publicRouter = Router();

publicRouter.use(async (_req, _res, next) => {
  await ensureSeeded();
  next();
});

publicRouter.get('/storefront', async (_req, res) => {
  try {
    const [settingsRows, shipRows, sectionRows, catRows, allProducts] = await Promise.all([
      db.select().from(websiteSettings).limit(1),
      db.select().from(shippingSettings).limit(1),
      db.select().from(homepageSections).orderBy(asc(homepageSections.sortOrder)),
      db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sortOrder)),
      getHydratedProducts(true),
    ]);

    res.json({
      websiteSettings: settingsRows[0] || null,
      shippingSettings: shipRows[0] || null,
      homepageSections: sectionRows,
      categories: catRows,
      products: allProducts,
    });
  } catch (err) {
    console.error('Storefront load failed:', err);
    res.status(500).json({ error: 'Unable to load storefront catalog.' });
  }
});

publicRouter.get('/products/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '');
    const allProducts = await getHydratedProducts(true);
    const product = allProducts.find((p) => p.slug === slug);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const related = allProducts
      .filter((p) => p.id !== product.id && (p.categoryId === product.categoryId || p.isFeatured))
      .slice(0, 4);

    res.json({ product, related });
  } catch (err) {
    console.error('Product detail load failed:', err);
    res.status(500).json({ error: 'Unable to load product details.' });
  }
});

publicRouter.post('/products/:id/reviews', async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const { authorName, rating, title, comment } = req.body || {};
    if (!productId || !authorName?.trim() || !comment?.trim()) {
      return res.status(400).json({ error: 'Name and review comment are required.' });
    }
    const numRating = Math.min(5, Math.max(1, Number(rating || 5)));

    const existing = await db.select({ id: products.id }).from(products).where(eq(products.id, productId)).limit(1);
    if (!existing[0]) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const [inserted] = await db
      .insert(productReviews)
      .values({
        productId,
        authorName: String(authorName).trim().slice(0, 80),
        rating: numRating,
        title: String(title || '').trim().slice(0, 120),
        comment: String(comment).trim().slice(0, 1000),
        isVerifiedPurchase: false,
        isApproved: true,
      })
      .returning();

    res.status(201).json({ review: inserted });
  } catch (err) {
    console.error('Review submit failed:', err);
    res.status(500).json({ error: 'Failed to submit review.' });
  }
});

publicRouter.post('/coupons/validate', async (req, res) => {
  try {
    const { code, items } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Shopping bag is empty.' });
    }

    let subtotal = 0;
    const enrichedItems: Array<{ productId: number; categoryId: number | null; lineTotal: number }> = [];

    for (const raw of items) {
      const prodRows = await db
        .select()
        .from(products)
        .where(eq(products.id, Number(raw.productId)))
        .limit(1);
      const prod = prodRows[0];
      if (!prod || !prod.isPublished) continue;
      const qty = Math.max(1, Number(raw.quantity || 1));
      const lineTotal = prod.sellingPrice * qty;
      subtotal += lineTotal;
      enrichedItems.push({
        productId: prod.id,
        categoryId: prod.categoryId,
        lineTotal,
      });
    }

    const result = await validateAndCalculateCoupon({
      code: String(code || ''),
      subtotal,
      items: enrichedItems,
    });

    if (!result.valid) {
      return res.status(400).json({ valid: false, error: result.error });
    }

    res.json({
      valid: true,
      code: result.coupon!.code,
      discountAmount: result.discountAmount,
    });
  } catch (err) {
    console.error('Coupon validate failed:', err);
    res.status(500).json({ error: 'Failed to validate coupon.' });
  }
});

publicRouter.post('/shipping/quote', async (req, res) => {
  try {
    const { subtotalAfterDiscount, pinCode, express } = req.body || {};
    const quote = await calculateShipping({
      subtotalAfterDiscount: Number(subtotalAfterDiscount || 0),
      pinCode: pinCode ? String(pinCode) : undefined,
      express: Boolean(express),
    });
    res.json(quote);
  } catch (err) {
    console.error('Shipping quote failed:', err);
    res.status(500).json({ error: 'Failed to calculate shipping.' });
  }
});

publicRouter.post('/upload-receipt', async (req, res) => {
  try {
    const { filename, mimeType, dataBase64 } = req.body || {};
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(String(mimeType)) || typeof dataBase64 !== 'string') {
      return res.status(400).json({ error: 'Only PNG, JPG, or WebP images are allowed.' });
    }
    const cleanB64 = dataBase64.replace(/^data:image\/\w+;base64,/, '');
    if (cleanB64.length > 5_500_000) {
      return res.status(400).json({ error: 'Image file size must be under 4MB.' });
    }
    const [asset] = await db
      .insert(uploadedAssets)
      .values({
        filename: String(filename || 'receipt.png').slice(0, 120),
        mimeType: String(mimeType),
        dataBase64: cleanB64,
      })
      .returning({ id: uploadedAssets.id });

    res.status(201).json({ url: `/api/assets/${asset.id}` });
  } catch (err) {
    console.error('Receipt upload failed:', err);
    res.status(500).json({ error: 'Failed to upload payment screenshot.' });
  }
});

publicRouter.get('/assets/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(404).end();
    const rows = await db
      .select()
      .from(uploadedAssets)
      .where(eq(uploadedAssets.id, id))
      .limit(1);
    const asset = rows[0];
    if (!asset) return res.status(404).end();

    const buf = Buffer.from(asset.dataBase64, 'base64');
    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(buf);
  } catch (err) {
    console.error('Asset fetch failed:', err);
    res.status(500).end();
  }
});

publicRouter.post('/orders', async (req, res) => {
  try {
    const {
      customerName,
      customerPhone,
      customerEmail,
      addressLine,
      city,
      state,
      pinCode,
      paymentMethod,
      couponCode,
      expressShipping,
      utrNumber,
      screenshotUrl,
      items,
    } = req.body || {};

    if (
      !customerName?.trim() ||
      !customerPhone?.trim() ||
      !customerEmail?.trim() ||
      !addressLine?.trim() ||
      !city?.trim() ||
      !state?.trim() ||
      !pinCode?.trim()
    ) {
      return res.status(400).json({ error: 'Please complete all delivery contact and address fields.' });
    }

    if (!/^\d{6}$/.test(String(pinCode).trim())) {
      return res.status(400).json({ error: 'Please enter a valid 6-digit Indian PIN code.' });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Your shopping bag is empty.' });
    }

    const method = paymentMethod === 'UPI_QR' ? 'UPI_QR' : 'COD';

    const settingsRows = await db.select().from(websiteSettings).limit(1);
    const settings = settingsRows[0];
    if (method === 'UPI_QR' && settings && !settings.upiEnabled) {
      return res.status(400).json({ error: 'UPI QR payments are currently disabled.' });
    }
    if (method === 'COD' && settings && !settings.codEnabled) {
      return res.status(400).json({ error: 'Cash on Delivery is currently disabled.' });
    }

    const result = await db.transaction(async (tx) => {
      let subtotal = 0;
      const verifiedItems: Array<{
        productId: number;
        categoryId: number | null;
        variantId: number;
        productName: string;
        sku: string;
        size: string;
        colorName: string;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
        imageUrl: string;
        previousStock: number;
      }> = [];

      for (const reqItem of items) {
        const prodId = Number(reqItem.productId);
        const varId = Number(reqItem.variantId);
        const qty = Math.floor(Number(reqItem.quantity || 0));
        if (!prodId || !varId || qty < 1) {
          throw new Error('INVALID_ITEM');
        }

        const prodRows = await tx
          .select()
          .from(products)
          .where(eq(products.id, prodId))
          .limit(1);
        const prod = prodRows[0];
        if (!prod || !prod.isPublished) {
          throw new Error('PRODUCT_UNAVAILABLE');
        }

        const varRows = await tx
          .select()
          .from(productVariants)
          .where(eq(productVariants.id, varId))
          .limit(1);
        const variant = varRows[0];
        if (!variant || variant.productId !== prod.id) {
          throw new Error('VARIANT_UNAVAILABLE');
        }
        if (variant.stockQty < qty) {
          throw new Error(
            `INSUFFICIENT_STOCK:${prod.name} (${variant.size} / ${variant.colorName}) only has ${variant.stockQty} left.`
          );
        }

        const imgRows = await tx
          .select()
          .from(productVariants)
          .where(eq(productVariants.id, varId))
          .limit(1);
        void imgRows;

        const lineTotal = prod.sellingPrice * qty;
        subtotal += lineTotal;

        verifiedItems.push({
          productId: prod.id,
          categoryId: prod.categoryId,
          variantId: variant.id,
          productName: prod.name,
          sku: prod.sku,
          size: variant.size,
          colorName: variant.colorName,
          quantity: qty,
          unitPrice: prod.sellingPrice,
          lineTotal,
          imageUrl: String(reqItem.imageUrl || ''),
          previousStock: variant.stockQty,
        });
      }

      // Coupon verification inside checkout
      let discountAmount = 0;
      let appliedCouponId: number | null = null;
      let appliedCouponCode: string | null = null;
      if (couponCode && String(couponCode).trim()) {
        const couponCheck = await validateAndCalculateCoupon({
          code: String(couponCode),
          subtotal,
          items: verifiedItems,
        });
        if (!couponCheck.valid || !couponCheck.coupon) {
          throw new Error(`COUPON_ERROR:${couponCheck.error}`);
        }
        discountAmount = couponCheck.discountAmount;
        appliedCouponId = couponCheck.coupon.id;
        appliedCouponCode = couponCheck.coupon.code;
      }

      const shippingQuote = await calculateShipping({
        subtotalAfterDiscount: Math.max(0, subtotal - discountAmount),
        pinCode: String(pinCode),
        express: Boolean(expressShipping),
      });
      if (!shippingQuote.serviceable) {
        throw new Error(`SHIPPING_ERROR:${shippingQuote.error || 'PIN code not serviceable.'}`);
      }

      const shippingFee = shippingQuote.fee;
      const totalAmount = Math.max(0, subtotal - discountAmount + shippingFee);

      // Upsert customer by phone
      const cleanPhone = String(customerPhone).trim();
      const existingCustomerRows = await tx
        .select()
        .from(customers)
        .where(eq(customers.phone, cleanPhone))
        .limit(1);

      let customerId: number;
      if (existingCustomerRows[0]) {
        customerId = existingCustomerRows[0].id;
        await tx
          .update(customers)
          .set({
            name: String(customerName).trim(),
            email: String(customerEmail).trim(),
            totalSpent: sql`${customers.totalSpent} + ${totalAmount}`,
            ordersCount: sql`${customers.ordersCount} + 1`,
            updatedAt: new Date(),
          })
          .where(eq(customers.id, customerId));
      } else {
        const [newCust] = await tx
          .insert(customers)
          .values({
            name: String(customerName).trim(),
            phone: cleanPhone,
            email: String(customerEmail).trim(),
            totalSpent: totalAmount,
            ordersCount: 1,
          })
          .returning();
        customerId = newCust.id;
      }

      await tx.insert(customerAddresses).values({
        customerId,
        addressLine: String(addressLine).trim(),
        city: String(city).trim(),
        state: String(state).trim(),
        pinCode: String(pinCode).trim(),
        isDefault: true,
      });

      // Generate sequential unique Order Code #LIC-10001+
      const latestOrder = await tx
        .select({ id: orders.id })
        .from(orders)
        .orderBy(desc(orders.id))
        .limit(1);
      const nextNum = 10001 + (latestOrder[0]?.id || 0);
      const orderCode = `LIC-${nextNum}`;

      const hasUpiProof =
        method === 'UPI_QR' && (Boolean(utrNumber?.trim()) || Boolean(screenshotUrl?.trim()));
      const initialPaymentStatus =
        method === 'UPI_QR'
          ? hasUpiProof
            ? 'VERIFICATION_PENDING'
            : 'AWAITING_PAYMENT'
          : 'AWAITING_PAYMENT';

      const paymentStatusLabel =
        method === 'UPI_QR'
          ? hasUpiProof
            ? 'Awaiting Verification'
            : 'Pending'
          : 'Pending';

      const whatsappMessage = buildWhatsAppOrderMessage({
        orderCode,
        customerName: String(customerName).trim(),
        customerPhone: cleanPhone,
        customerEmail: String(customerEmail).trim(),
        addressLine: String(addressLine).trim(),
        city: String(city).trim(),
        state: String(state).trim(),
        pinCode: String(pinCode).trim(),
        items: verifiedItems,
        subtotal,
        discountAmount,
        shippingFee,
        totalAmount,
        paymentMethod: method,
        paymentStatusLabel,
      });

      // Always starts as PENDING CONFIRMATION — never falsely confirmed!
      const [insertedOrder] = await tx
        .insert(orders)
        .values({
          orderCode,
          customerId,
          customerName: String(customerName).trim(),
          customerPhone: cleanPhone,
          customerEmail: String(customerEmail).trim(),
          addressLine: String(addressLine).trim(),
          city: String(city).trim(),
          state: String(state).trim(),
          pinCode: String(pinCode).trim(),
          subtotal,
          discountAmount,
          couponCode: appliedCouponCode,
          shippingFee,
          totalAmount,
          paymentMethod: method,
          paymentStatus: initialPaymentStatus,
          orderStatus: 'PENDING CONFIRMATION',
          whatsappMessage,
          whatsappStatus: 'INQUIRY_OPENED',
        })
        .returning();

      for (const item of verifiedItems) {
        await tx.insert(orderItems).values({
          orderId: insertedOrder.id,
          productId: item.productId,
          variantId: item.variantId,
          productName: item.productName,
          sku: item.sku,
          size: item.size,
          colorName: item.colorName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: item.lineTotal,
          imageUrl: item.imageUrl,
        });

        // Reserve / deduct variant stock atomically
        const newStock = item.previousStock - item.quantity;
        await tx
          .update(productVariants)
          .set({ stockQty: newStock })
          .where(eq(productVariants.id, item.variantId));

        await tx.insert(inventoryLogs).values({
          variantId: item.variantId,
          productId: item.productId,
          changeQty: -item.quantity,
          previousQty: item.previousStock,
          newQty: newStock,
          reason: `Order #${orderCode} reserved`,
          orderId: insertedOrder.id,
          actorEmail: 'checkout',
        });
      }

      if (appliedCouponId) {
        await tx
          .update(coupons)
          .set({ usedCount: sql`${coupons.usedCount} + 1` })
          .where(eq(coupons.id, appliedCouponId));
        await tx.insert(couponUsage).values({
          couponId: appliedCouponId,
          orderId: insertedOrder.id,
          customerPhone: cleanPhone,
          discountApplied: discountAmount,
        });
      }

      await tx.insert(payments).values({
        orderId: insertedOrder.id,
        amount: totalAmount,
        method,
        status: initialPaymentStatus,
        utrNumber: String(utrNumber || '').trim(),
        screenshotUrl: String(screenshotUrl || '').trim(),
        notes:
          method === 'UPI_QR'
            ? hasUpiProof
              ? 'Customer submitted UPI proof; awaiting manual admin verification.'
              : 'Awaiting customer UPI payment.'
            : 'Cash on Delivery selected.',
      });

      await tx.insert(orderHistory).values({
        orderId: insertedOrder.id,
        status: 'PENDING CONFIRMATION',
        note: 'Order created and queued for customer WhatsApp confirmation.',
        actor: 'customer',
      });

      await tx.insert(whatsappInquiries).values({
        orderId: insertedOrder.id,
        customerPhone: cleanPhone,
        customerName: String(customerName).trim(),
        messagePreview: whatsappMessage,
        inquiryType: 'cart_order',
        status: 'INQUIRY_OPENED',
      });

      return {
        order: insertedOrder,
        items: verifiedItems,
        whatsappMessage,
      };
    });

    const cloudResult = await sendWhatsAppCloudNotificationIfConfigured({
      orderCode: result.order.orderCode,
      customerName: result.order.customerName,
      totalAmount: result.order.totalAmount,
    });

    const whatsappNumber = settings?.whatsappNumber || '919324623604';
    const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
      result.whatsappMessage
    )}`;

    res.status(201).json({
      order: {
        ...result.order,
        items: result.items,
      },
      whatsappUrl,
      whatsappMessage: result.whatsappMessage,
      cloudNotification: cloudResult,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.startsWith('INSUFFICIENT_STOCK:')) {
      return res.status(409).json({ error: msg.replace('INSUIRY_STOCK:', '').replace('INSUFFICIENT_STOCK:', '') });
    }
    if (msg.startsWith('COUPON_ERROR:') || msg.startsWith('SHIPPING_ERROR:')) {
      return res.status(400).json({ error: msg.split(':').slice(1).join(':') });
    }
    if (msg === 'PRODUCT_UNAVAILABLE' || msg === 'VARIANT_UNAVAILABLE') {
      return res.status(400).json({ error: 'Selected product or variant is no longer available.' });
    }
    console.error('Order creation failed:', err);
    res.status(500).json({ error: 'Unable to create order. Please try again.' });
  }
});

publicRouter.post('/whatsapp/inquiry', async (req, res) => {
  try {
    const { productId, customerName, customerPhone, messagePreview, inquiryType } = req.body || {};
    if (!messagePreview) {
      return res.status(400).json({ error: 'Message preview is required.' });
    }
    await db.insert(whatsappInquiries).values({
      productId: productId ? Number(productId) : null,
      customerName: String(customerName || 'Storefront Visitor').slice(0, 80),
      customerPhone: String(customerPhone || '').slice(0, 30),
      messagePreview: String(messagePreview).slice(0, 2000),
      inquiryType: String(inquiryType || 'product_inquiry'),
      status: 'INQUIRY_OPENED',
    });
    res.status(201).json({ ok: true });
  } catch (err) {
    console.error('WhatsApp inquiry log failed:', err);
    res.status(500).json({ error: 'Failed to log inquiry.' });
  }
});

publicRouter.get('/orders/track', async (req, res) => {
  try {
    const rawCode = String(req.query.orderCode || '')
      .trim()
      .replace(/^#/, '')
      .toUpperCase();
    const rawPhone = String(req.query.phone || '').replace(/\D/g, '');

    if (!rawCode) {
      return res.status(400).json({ error: 'Please enter your Order ID (e.g. LIC-10001).' });
    }

    const orderRows = await db
      .select()
      .from(orders)
      .where(eq(orders.orderCode, rawCode))
      .limit(1);
    const order = orderRows[0];
    if (!order) {
      return res.status(404).json({ error: `No order found matching #${rawCode}.` });
    }

    const storedDigits = order.customerPhone.replace(/\D/g, '');
    if (!rawPhone || !storedDigits.endsWith(rawPhone.slice(-8))) {
      return res.status(403).json({
        error: 'Phone number does not match this Order ID. Please verify your registered phone number.',
      });
    }

    const [items, history, paymentRows] = await Promise.all([
      db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
      db.select().from(orderHistory).where(eq(orderHistory.orderId, order.id)).orderBy(asc(orderHistory.createdAt)),
      db.select().from(payments).where(eq(payments.orderId, order.id)).orderBy(desc(payments.createdAt)),
    ]);

    res.json({
      order: {
        ...order,
        items,
        history,
        payments: paymentRows,
      },
    });
  } catch (err) {
    console.error('Order tracking failed:', err);
    res.status(500).json({ error: 'Failed to track order.' });
  }
});

publicRouter.post('/newsletter', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    await db
      .insert(newsletterSubscribers)
      .values({ email })
      .onConflictDoNothing({ target: newsletterSubscribers.email });
    res.status(201).json({ ok: true, message: 'Welcome to the inner circle.' });
  } catch (err) {
    console.error('Newsletter subscribe failed:', err);
    res.status(500).json({ error: 'Failed to subscribe.' });
  }
});
