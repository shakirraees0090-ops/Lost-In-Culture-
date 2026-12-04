import { Router } from 'express';
import { and, asc, desc, eq, ne } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  adminUsers,
  categories,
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
  productImages,
  productReviews,
  products,
  productVariants,
  shippingSettings,
  uploadedAssets,
  websiteSettings,
  whatsappInquiries,
} from '../db/schema.ts';
import { ensureSeeded } from '../db/seed.ts';
import type { AdminRole, AuthRequest } from '../middleware/auth.ts';
import {
  checkLoginRateLimit,
  clearLoginFailures,
  hashPassword,
  recordLoginFailure,
  requireAdmin,
  signAdminToken,
  verifyPassword,
} from '../middleware/auth.ts';
import { getAdminAuth } from '../lib/firebase-admin.ts';
import {
  computeDiscountPercent,
  getHydratedProducts,
  sanitizeSlug,
} from './helpers.ts';

export const adminRouter = Router();

adminRouter.use(async (_req, _res, next) => {
  await ensureSeeded();
  next();
});

// ==================== AUTH ROUTES ====================

adminRouter.get('/auth/status', async (_req, res) => {
  try {
    const adminsWithPassword = await db
      .select({ id: adminUsers.id, email: adminUsers.email, passwordHash: adminUsers.passwordHash })
      .from(adminUsers);
    const hasPasswordAdmin = adminsWithPassword.some((a) => Boolean(a.passwordHash));
    res.json({
      needsClaim: !hasPasswordAdmin,
      hasEnvPasscode: Boolean(process.env.ADMIN_ACCESS_PASSCODE),
    });
  } catch (err) {
    console.error('Auth status error:', err);
    res.status(500).json({ error: 'Unable to check admin auth status.' });
  }
});

adminRouter.post('/auth/claim', async (req, res) => {
  try {
    const { email, name, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || 'Super Admin').trim();
    const cleanPass = String(password || '');

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Valid admin email is required.' });
    }
    if (cleanPass.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const existing = await db.select().from(adminUsers);
    const alreadyClaimed = existing.some((a) => Boolean(a.passwordHash));
    if (alreadyClaimed) {
      return res.status(409).json({
        error: 'Super Admin password has already been claimed. Please sign in.',
      });
    }

    const passwordHash = hashPassword(cleanPass);
    const matchExisting = existing.find((a) => a.email === cleanEmail);
    let adminRow;
    if (matchExisting) {
      const [updated] = await db
        .update(adminUsers)
        .set({ passwordHash, name: cleanName, role: 'super_admin', isActive: true, lastLoginAt: new Date() })
        .where(eq(adminUsers.id, matchExisting.id))
        .returning();
      adminRow = updated;
    } else {
      const [inserted] = await db
        .insert(adminUsers)
        .values({
          email: cleanEmail,
          name: cleanName,
          role: 'super_admin',
          passwordHash,
          isActive: true,
          lastLoginAt: new Date(),
        })
        .returning();
      adminRow = inserted;
    }

    const token = signAdminToken({
      id: adminRow.id,
      email: adminRow.email,
      role: adminRow.role as AdminRole,
      name: adminRow.name,
    });

    res.status(201).json({
      token,
      admin: {
        id: adminRow.id,
        email: adminRow.email,
        name: adminRow.name,
        role: adminRow.role,
      },
    });
  } catch (err) {
    console.error('Admin claim error:', err);
    res.status(500).json({ error: 'Failed to claim admin account.' });
  }
});

adminRouter.post('/auth/login', async (req, res) => {
  try {
    const ip = req.ip || 'unknown';
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPass = String(password || '');
    const rateKey = `${ip}:${cleanEmail}`;

    const limitCheck = checkLoginRateLimit(rateKey);
    if (!limitCheck.allowed) {
      return res.status(429).json({
        error: `Too many failed login attempts. Try again in ${limitCheck.retryAfterSec}s.`,
      });
    }

    if (!cleanEmail || !cleanPass) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    // Check env passcode override first if configured
    const envPass = process.env.ADMIN_ACCESS_PASSCODE;
    const rows = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.email, cleanEmail))
      .limit(1);
    let adminRow = rows[0];

    if (envPass && cleanPass === envPass) {
      if (!adminRow) {
        const [inserted] = await db
          .insert(adminUsers)
          .values({
            email: cleanEmail,
            name: 'Super Admin',
            role: 'super_admin',
            isActive: true,
            lastLoginAt: new Date(),
          })
          .returning();
        adminRow = inserted;
      }
      if (!adminRow.isActive) {
        return res.status(403).json({ error: 'Admin account is disabled.' });
      }
      clearLoginFailures(rateKey);
      const token = signAdminToken({
        id: adminRow.id,
        email: adminRow.email,
        role: adminRow.role as AdminRole,
        name: adminRow.name,
      });
      return res.json({
        token,
        admin: {
          id: adminRow.id,
          email: adminRow.email,
          name: adminRow.name,
          role: adminRow.role,
        },
      });
    }

    if (!adminRow || !adminRow.passwordHash || !verifyPassword(cleanPass, adminRow.passwordHash)) {
      recordLoginFailure(rateKey);
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!adminRow.isActive) {
      return res.status(403).json({ error: 'Admin account is disabled.' });
    }

    clearLoginFailures(rateKey);
    await db
      .update(adminUsers)
      .set({ lastLoginAt: new Date() })
      .where(eq(adminUsers.id, adminRow.id));

    const token = signAdminToken({
      id: adminRow.id,
      email: adminRow.email,
      role: adminRow.role as AdminRole,
      name: adminRow.name,
    });

    res.json({
      token,
      admin: {
        id: adminRow.id,
        email: adminRow.email,
        name: adminRow.name,
        role: adminRow.role,
      },
    });
  } catch (err) {
    console.error('Admin login failed:', err);
    res.status(500).json({ error: 'Login failed.' });
  }
});

adminRouter.post('/auth/google', async (req, res) => {
  try {
    const { idToken } = req.body || {};
    if (!idToken) {
      return res.status(400).json({ error: 'Missing Firebase ID token.' });
    }
    const adminAuth = await getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(String(idToken));
    const email = (decoded.email || '').toLowerCase();
    if (!email) {
      return res.status(401).json({ error: 'Google account has no verified email.' });
    }

    const existing = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.email, email))
      .limit(1);
    let adminRow = existing[0];

    if (!adminRow) {
      const anyAdmin = await db.select({ id: adminUsers.id }).from(adminUsers).limit(1);
      if (anyAdmin.length === 0) {
        const [inserted] = await db
          .insert(adminUsers)
          .values({
            uid: decoded.uid,
            email,
            name: decoded.name || 'Super Admin',
            role: 'super_admin',
            isActive: true,
            lastLoginAt: new Date(),
          })
          .returning();
        adminRow = inserted;
      } else {
        return res.status(403).json({
          error: 'This Google account is not registered in Admin Users.',
        });
      }
    }

    if (!adminRow.isActive) {
      return res.status(403).json({ error: 'Admin account is disabled.' });
    }

    await db
      .update(adminUsers)
      .set({ uid: decoded.uid, lastLoginAt: new Date() })
      .where(eq(adminUsers.id, adminRow.id));

    const token = signAdminToken({
      id: adminRow.id,
      email: adminRow.email,
      role: adminRow.role as AdminRole,
      name: adminRow.name,
    });

    res.json({
      token,
      admin: {
        id: adminRow.id,
        email: adminRow.email,
        name: adminRow.name,
        role: adminRow.role,
      },
    });
  } catch (err) {
    console.error('Google admin auth failed:', err);
    res.status(401).json({ error: 'Google verification failed.' });
  }
});

adminRouter.post('/auth/reset-password', requireAdmin(), async (req: AuthRequest, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!newPassword || String(newPassword).length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }

    const adminRows = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.id, req.admin!.id))
      .limit(1);
    const adminRow = adminRows[0];
    if (!adminRow) return res.status(404).json({ error: 'Admin not found.' });

    // If they already had a password and didn't sign in via Firebase Google this request, require currentPassword
    if (adminRow.passwordHash && !req.firebaseUser) {
      if (!currentPassword || !verifyPassword(String(currentPassword), adminRow.passwordHash)) {
        return res.status(403).json({ error: 'Current password is incorrect.' });
      }
    }

    await db
      .update(adminUsers)
      .set({ passwordHash: hashPassword(String(newPassword)) })
      .where(eq(adminUsers.id, adminRow.id));

    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (err) {
    console.error('Password reset error:', err);
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

adminRouter.get('/me', requireAdmin(), async (req: AuthRequest, res) => {
  res.json({ admin: req.admin });
});

// ==================== DASHBOARD & ANALYTICS ====================

adminRouter.get('/dashboard', requireAdmin(), async (_req, res) => {
  try {
    const [allOrders, allItems, allProds, allVariants, allCustomers, allInquiries, allPayments] =
      await Promise.all([
        db.select().from(orders).orderBy(desc(orders.createdAt)),
        db.select().from(orderItems),
        db.select().from(products),
        db.select().from(productVariants),
        db.select().from(customers),
        db.select().from(whatsappInquiries),
        db.select().from(payments),
      ]);

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    const nonCancelledOrders = allOrders.filter(
      (o) => o.orderStatus !== 'CANCELLED' && o.orderStatus !== 'REFUNDED'
    );
    const totalSales = nonCancelledOrders.reduce((acc, o) => acc + o.totalAmount, 0);
    const todaysSales = nonCancelledOrders
      .filter((o) => new Date(o.createdAt).getTime() >= todayStart)
      .reduce((acc, o) => acc + o.totalAmount, 0);

    const statusCounts: Record<string, number> = {
      'PENDING CONFIRMATION': 0,
      CONFIRMED: 0,
      PROCESSING: 0,
      PACKED: 0,
      SHIPPED: 0,
      DELIVERED: 0,
      CANCELLED: 0,
      REFUNDED: 0,
    };
    for (const o of allOrders) {
      statusCounts[o.orderStatus] = (statusCounts[o.orderStatus] || 0) + 1;
    }

    const lowStockVariants = allVariants.filter(
      (v) => v.stockQty <= v.lowStockThreshold
    );
    const lowStockProductIds = new Set(lowStockVariants.map((v) => v.productId));

    const pendingWhatsapp = allOrders.filter(
      (o) => o.orderStatus === 'PENDING CONFIRMATION' || o.whatsappStatus === 'INQUIRY_OPENED'
    ).length;

    const pendingPaymentVerifications = allPayments.filter(
      (p) => p.status === 'VERIFICATION_PENDING'
    ).length;

    // 14-day sales chart
    const dailyMap = new Map<string, { date: string; sales: number; orders: number }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, { date: key.slice(5), sales: 0, orders: 0 });
    }
    for (const o of nonCancelledOrders) {
      const key = new Date(o.createdAt).toISOString().slice(0, 10);
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.sales += o.totalAmount;
        bucket.orders += 1;
      }
    }

    // Top products from real order items
    const productSalesMap = new Map<
      string,
      { name: string; sku: string; qty: number; revenue: number }
    >();
    const validOrderIds = new Set(nonCancelledOrders.map((o) => o.id));
    for (const item of allItems) {
      if (!validOrderIds.has(item.orderId)) continue;
      const existing = productSalesMap.get(item.sku) || {
        name: item.productName,
        sku: item.sku,
        qty: 0,
        revenue: 0,
      };
      existing.qty += item.quantity;
      existing.revenue += item.lineTotal;
      productSalesMap.set(item.sku, existing);
    }

    res.json({
      kpis: {
        totalSales,
        todaysSales,
        totalOrders: allOrders.length,
        pendingOrders: statusCounts['PENDING CONFIRMATION'],
        confirmedOrders: statusCounts['CONFIRMED'],
        processingOrders: statusCounts['PROCESSING'] + statusCounts['PACKED'],
        shippedOrders: statusCounts['SHIPPED'],
        deliveredOrders: statusCounts['DELIVERED'],
        cancelledOrders: statusCounts['CANCELLED'] + statusCounts['REFUNDED'],
        totalCustomers: allCustomers.length,
        totalProducts: allProds.length,
        lowStockProducts: lowStockProductIds.size,
        pendingWhatsappConfirmations: pendingWhatsapp,
        pendingPaymentVerifications,
        totalWhatsappInquiries: allInquiries.length,
      },
      salesChart: Array.from(dailyMap.values()),
      topProducts: Array.from(productSalesMap.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5),
      recentOrders: allOrders.slice(0, 8),
      statusBreakdown: statusCounts,
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    res.status(500).json({ error: 'Unable to load dashboard metrics.' });
  }
});

// ==================== UPLOAD ====================

adminRouter.post('/upload', requireAdmin(), async (req, res) => {
  try {
    const { filename, mimeType, dataBase64 } = req.body || {};
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(String(mimeType)) || typeof dataBase64 !== 'string') {
      return res.status(400).json({ error: 'Only PNG, JPG, or WebP images are supported.' });
    }
    const cleanB64 = dataBase64.replace(/^data:image\/\w+;base64,/, '');
    if (cleanB64.length > 6_000_000) {
      return res.status(400).json({ error: 'File must be under 4.5MB.' });
    }
    const [asset] = await db
      .insert(uploadedAssets)
      .values({
        filename: String(filename || 'asset.png').slice(0, 120),
        mimeType: String(mimeType),
        dataBase64: cleanB64,
      })
      .returning({ id: uploadedAssets.id });

    res.status(201).json({ url: `/api/assets/${asset.id}` });
  } catch (err) {
    console.error('Admin upload failed:', err);
    res.status(500).json({ error: 'Failed to upload image.' });
  }
});

// ==================== PRODUCTS ====================

adminRouter.get('/products', requireAdmin(['product_manager']), async (_req, res) => {
  try {
    const list = await getHydratedProducts(false);
    res.json({ products: list });
  } catch (err) {
    console.error('Admin products list failed:', err);
    res.status(500).json({ error: 'Failed to load products.' });
  }
});

adminRouter.post('/products', requireAdmin(['product_manager']), async (req, res) => {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const sku = String(body.sku || '').trim().toUpperCase();
    const originalPrice = Math.max(1, Number(body.originalPrice || 0));
    const sellingPrice = Math.max(1, Number(body.sellingPrice || originalPrice));
    if (!name || !sku) {
      return res.status(400).json({ error: 'Product name and SKU are required.' });
    }

    const baseSlug = sanitizeSlug(body.slug || name);
    const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    const discountPercent = computeDiscountPercent(originalPrice, sellingPrice);

    const created = await db.transaction(async (tx) => {
      const [prod] = await tx
        .insert(products)
        .values({
          name,
          slug,
          sku,
          description: String(body.description || ''),
          fabricInfo: String(body.fabricInfo || '100% Combed French Terry Cotton · 280 GSM'),
          washCare: String(body.washCare || 'Machine wash cold inside out.'),
          deliveryInfo: String(body.deliveryInfo || 'Dispatched within 24-48 hours.'),
          originalPrice,
          sellingPrice,
          discountPercent,
          categoryId: body.categoryId ? Number(body.categoryId) : null,
          gender: String(body.gender || 'unisex'),
          tags: Array.isArray(body.tags) ? body.tags : [],
          specifications: body.specifications && typeof body.specifications === 'object' ? body.specifications : {},
          videoUrl: String(body.videoUrl || ''),
          isFeatured: Boolean(body.isFeatured),
          isTrending: Boolean(body.isTrending),
          isBestSeller: Boolean(body.isBestSeller),
          isNewArrival: Boolean(body.isNewArrival),
          isLimitedDrop: Boolean(body.isLimitedDrop),
          isPublished: body.isPublished !== false,
        })
        .returning();

      const imgs = Array.isArray(body.images) ? body.images : [];
      if (imgs.length > 0) {
        await tx.insert(productImages).values(
          imgs.map((img: { url: string; alt?: string }, idx: number) => ({
            productId: prod.id,
            url: String(img.url || img),
            alt: String(img.alt || name),
            sortOrder: idx,
          }))
        );
      }

      const vars = Array.isArray(body.variants) ? body.variants : [];
      if (vars.length > 0) {
        await tx.insert(productVariants).values(
          vars.map((v: { size: string; colorName: string; colorHex?: string; stockQty?: number; lowStockThreshold?: number }) => ({
            productId: prod.id,
            size: String(v.size || 'L'),
            colorName: String(v.colorName || 'Obsidian Black'),
            colorHex: String(v.colorHex || '#050505'),
            stockQty: Math.max(0, Number(v.stockQty || 0)),
            lowStockThreshold: Math.max(1, Number(v.lowStockThreshold || 5)),
            skuSuffix: `${String(v.colorName || 'BLK').slice(0, 3).toUpperCase()}-${String(v.size || 'L')}`,
          }))
        );
      }
      return prod;
    });

    res.status(201).json({ product: created });
  } catch (err) {
    console.error('Create product failed:', err);
    res.status(500).json({ error: 'Failed to create product. Ensure SKU is unique.' });
  }
});

adminRouter.put('/products/:id', requireAdmin(['product_manager']), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const body = req.body || {};
    const originalPrice = Math.max(1, Number(body.originalPrice || 0));
    const sellingPrice = Math.max(1, Number(body.sellingPrice || originalPrice));
    const discountPercent = computeDiscountPercent(originalPrice, sellingPrice);

    await db.transaction(async (tx) => {
      await tx
        .update(products)
        .set({
          name: String(body.name || '').trim(),
          sku: String(body.sku || '').trim().toUpperCase(),
          description: String(body.description || ''),
          fabricInfo: String(body.fabricInfo || ''),
          washCare: String(body.washCare || ''),
          deliveryInfo: String(body.deliveryInfo || ''),
          originalPrice,
          sellingPrice,
          discountPercent,
          categoryId: body.categoryId ? Number(body.categoryId) : null,
          gender: String(body.gender || 'unisex'),
          tags: Array.isArray(body.tags) ? body.tags : [],
          specifications: body.specifications && typeof body.specifications === 'object' ? body.specifications : {},
          videoUrl: String(body.videoUrl || ''),
          isFeatured: Boolean(body.isFeatured),
          isTrending: Boolean(body.isTrending),
          isBestSeller: Boolean(body.isBestSeller),
          isNewArrival: Boolean(body.isNewArrival),
          isLimitedDrop: Boolean(body.isLimitedDrop),
          isPublished: body.isPublished !== false,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id));

      if (Array.isArray(body.images)) {
        await tx.delete(productImages).where(eq(productImages.productId, id));
        if (body.images.length > 0) {
          await tx.insert(productImages).values(
            body.images.map((img: { url: string; alt?: string }, idx: number) => ({
              productId: id,
              url: String(img.url || img),
              alt: String(img.alt || body.name || ''),
              sortOrder: idx,
            }))
          );
        }
      }

      if (Array.isArray(body.variants)) {
        const existingVars = await tx
          .select()
          .from(productVariants)
          .where(eq(productVariants.productId, id));
        const incomingIds = new Set(
          body.variants.filter((v: { id?: number }) => v.id).map((v: { id: number }) => Number(v.id))
        );
        for (const ev of existingVars) {
          if (!incomingIds.has(ev.id)) {
            await tx.delete(productVariants).where(eq(productVariants.id, ev.id));
          }
        }
        for (const v of body.variants) {
          if (v.id && existingVars.some((ev) => ev.id === Number(v.id))) {
            await tx
              .update(productVariants)
              .set({
                size: String(v.size),
                colorName: String(v.colorName),
                colorHex: String(v.colorHex || '#050505'),
                stockQty: Math.max(0, Number(v.stockQty || 0)),
                lowStockThreshold: Math.max(1, Number(v.lowStockThreshold || 5)),
              })
              .where(eq(productVariants.id, Number(v.id)));
          } else {
            await tx.insert(productVariants).values({
              productId: id,
              size: String(v.size),
              colorName: String(v.colorName),
              colorHex: String(v.colorHex || '#050505'),
              stockQty: Math.max(0, Number(v.stockQty || 0)),
              lowStockThreshold: Math.max(1, Number(v.lowStockThreshold || 5)),
              skuSuffix: `${String(v.colorName || 'BLK').slice(0, 3).toUpperCase()}-${String(v.size)}`,
            });
          }
        }
      }
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('Update product failed:', err);
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

adminRouter.post('/products/:id/duplicate', requireAdmin(['product_manager']), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const all = await getHydratedProducts(false);
    const src = all.find((p) => p.id === id);
    if (!src) return res.status(404).json({ error: 'Product not found.' });

    const suffix = Date.now().toString().slice(-4);
    const created = await db.transaction(async (tx) => {
      const [prod] = await tx
        .insert(products)
        .values({
          name: `${src.name} (Copy)`,
          slug: `${src.slug}-copy-${suffix}`,
          sku: `${src.sku}-${suffix}`,
          description: src.description,
          fabricInfo: src.fabricInfo,
          washCare: src.washCare,
          deliveryInfo: src.deliveryInfo,
          originalPrice: src.originalPrice,
          sellingPrice: src.sellingPrice,
          discountPercent: src.discountPercent,
          categoryId: src.categoryId,
          gender: src.gender,
          tags: src.tags,
          specifications: src.specifications,
          videoUrl: src.videoUrl || '',
          isFeatured: src.isFeatured,
          isTrending: src.isTrending,
          isBestSeller: src.isBestSeller,
          isNewArrival: src.isNewArrival,
          isLimitedDrop: src.isLimitedDrop,
          isPublished: false,
        })
        .returning();

      if (src.images.length > 0) {
        await tx.insert(productImages).values(
          src.images.map((img, idx) => ({
            productId: prod.id,
            url: img.url,
            alt: img.alt || prod.name,
            sortOrder: idx,
          }))
        );
      }

      if (src.variants.length > 0) {
        await tx.insert(productVariants).values(
          src.variants.map((v) => ({
            productId: prod.id,
            size: v.size,
            colorName: v.colorName,
            colorHex: v.colorHex,
            stockQty: v.stockQty,
            lowStockThreshold: v.lowStockThreshold,
            skuSuffix: v.skuSuffix,
          }))
        );
      }
      return prod;
    });

    res.status(201).json({ product: created });
  } catch (err) {
    console.error('Duplicate product failed:', err);
    res.status(500).json({ error: 'Failed to duplicate product.' });
  }
});

adminRouter.delete('/products/:id', requireAdmin(['product_manager']), async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(products).where(eq(products.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete product failed:', err);
    res.status(500).json({ error: 'Failed to delete product.' });
  }
});

// ==================== CATEGORIES ====================

adminRouter.get('/categories', requireAdmin(['product_manager']), async (_req, res) => {
  const rows = await db.select().from(categories).orderBy(asc(categories.sortOrder));
  res.json({ categories: rows });
});

adminRouter.post('/categories', requireAdmin(['product_manager']), async (req, res) => {
  try {
    const { name, description, imageUrl, sortOrder, isActive } = req.body || {};
    if (!name?.trim()) return res.status(400).json({ error: 'Category name is required.' });
    const [created] = await db
      .insert(categories)
      .values({
        name: String(name).trim(),
        slug: sanitizeSlug(name),
        description: String(description || ''),
        imageUrl: String(imageUrl || ''),
        sortOrder: Number(sortOrder || 0),
        isActive: isActive !== false,
      })
      .returning();
    res.status(201).json({ category: created });
  } catch (err) {
    console.error('Create category failed:', err);
    res.status(500).json({ error: 'Failed to create category.' });
  }
});

adminRouter.put('/categories/:id', requireAdmin(['product_manager']), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, description, imageUrl, sortOrder, isActive } = req.body || {};
    const [updated] = await db
      .update(categories)
      .set({
        name: String(name).trim(),
        slug: sanitizeSlug(name),
        description: String(description || ''),
        imageUrl: String(imageUrl || ''),
        sortOrder: Number(sortOrder || 0),
        isActive: isActive !== false,
      })
      .where(eq(categories.id, id))
      .returning();
    res.json({ category: updated });
  } catch (err) {
    console.error('Update category failed:', err);
    res.status(500).json({ error: 'Failed to update category.' });
  }
});

adminRouter.delete('/categories/:id', requireAdmin(['product_manager']), async (req, res) => {
  await db.delete(categories).where(eq(categories.id, Number(req.params.id)));
  res.json({ ok: true });
});

// ==================== INVENTORY ====================

adminRouter.get('/inventory', requireAdmin(['product_manager', 'order_manager']), async (_req, res) => {
  try {
    const [allProds, allVars, logs] = await Promise.all([
      db.select().from(products),
      db.select().from(productVariants),
      db.select().from(inventoryLogs).orderBy(desc(inventoryLogs.createdAt)).limit(100),
    ]);
    const prodMap = new Map(allProds.map((p) => [p.id, p]));
    const variants = allVars.map((v) => ({
      ...v,
      productName: prodMap.get(v.productId)?.name || 'Product',
      sku: prodMap.get(v.productId)?.sku || '',
    }));
    res.json({ variants, logs });
  } catch (err) {
    console.error('Inventory load failed:', err);
    res.status(500).json({ error: 'Failed to load inventory.' });
  }
});

adminRouter.post('/inventory/adjust', requireAdmin(['product_manager']), async (req: AuthRequest, res) => {
  try {
    const { variantId, delta, reason } = req.body || {};
    const id = Number(variantId);
    const changeQty = Number(delta || 0);
    if (!id || !changeQty) {
      return res.status(400).json({ error: 'Variant ID and non-zero adjustment are required.' });
    }

    const updated = await db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, id))
        .limit(1);
      const variant = rows[0];
      if (!variant) throw new Error('NOT_FOUND');

      const newQty = Math.max(0, variant.stockQty + changeQty);
      const actualDelta = newQty - variant.stockQty;

      await tx
        .update(productVariants)
        .set({ stockQty: newQty })
        .where(eq(productVariants.id, id));

      await tx.insert(inventoryLogs).values({
        variantId: id,
        productId: variant.productId,
        changeQty: actualDelta,
        previousQty: variant.stockQty,
        newQty,
        reason: String(reason || (actualDelta > 0 ? 'Stock-in restock' : 'Manual adjustment')),
        actorEmail: req.admin?.email || 'admin',
      });

      return { ...variant, stockQty: newQty };
    });

    res.json({ variant: updated });
  } catch (err) {
    console.error('Inventory adjust failed:', err);
    res.status(500).json({ error: 'Failed to adjust inventory.' });
  }
});

// ==================== ORDERS ====================

adminRouter.get('/orders', requireAdmin(['order_manager']), async (_req, res) => {
  try {
    const [orderRows, itemRows, historyRows, paymentRows] = await Promise.all([
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(orderItems),
      db.select().from(orderHistory).orderBy(asc(orderHistory.createdAt)),
      db.select().from(payments).orderBy(desc(payments.createdAt)),
    ]);

    const itemsByOrder = new Map<number, typeof itemRows>();
    for (const i of itemRows) {
      const list = itemsByOrder.get(i.orderId) || [];
      list.push(i);
      itemsByOrder.set(i.orderId, list);
    }

    const historyByOrder = new Map<number, typeof historyRows>();
    for (const h of historyRows) {
      const list = historyByOrder.get(h.orderId) || [];
      list.push(h);
      historyByOrder.set(h.orderId, list);
    }

    const paymentsByOrder = new Map<number, typeof paymentRows>();
    for (const p of paymentRows) {
      const list = paymentsByOrder.get(p.orderId) || [];
      list.push(p);
      paymentsByOrder.set(p.orderId, list);
    }

    const hydrated = orderRows.map((o) => ({
      ...o,
      items: itemsByOrder.get(o.id) || [],
      history: historyByOrder.get(o.id) || [],
      payments: paymentsByOrder.get(o.id) || [],
    }));

    res.json({ orders: hydrated });
  } catch (err) {
    console.error('Admin orders load failed:', err);
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

adminRouter.patch('/orders/:id', requireAdmin(['order_manager']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const {
      orderStatus,
      paymentStatus,
      whatsappStatus,
      trackingNumber,
      internalNotes,
      customerName,
      customerPhone,
      addressLine,
      city,
      state,
      pinCode,
      note,
    } = req.body || {};

    await db.transaction(async (tx) => {
      const rows = await tx.select().from(orders).where(eq(orders.id, id)).limit(1);
      const current = rows[0];
      if (!current) throw new Error('ORDER_NOT_FOUND');

      const nextStatus = orderStatus ? String(orderStatus) : current.orderStatus;
      const wasActive = current.orderStatus !== 'CANCELLED' && current.orderStatus !== 'REFUNDED';
      const nowCancelled = nextStatus === 'CANCELLED' || nextStatus === 'REFUNDED';

      // Restore stock automatically when cancelling/refunding an active order
      if (wasActive && nowCancelled) {
        const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
        for (const item of items) {
          if (!item.variantId) continue;
          const varRows = await tx
            .select()
            .from(productVariants)
            .where(eq(productVariants.id, item.variantId))
            .limit(1);
          const v = varRows[0];
          if (v) {
            const restoredQty = v.stockQty + item.quantity;
            await tx
              .update(productVariants)
              .set({ stockQty: restoredQty })
              .where(eq(productVariants.id, v.id));
            await tx.insert(inventoryLogs).values({
              variantId: v.id,
              productId: v.productId,
              changeQty: item.quantity,
              previousQty: v.stockQty,
              newQty: restoredQty,
              reason: `Stock restored (${nextStatus} #${current.orderCode})`,
              orderId: id,
              actorEmail: req.admin?.email || 'admin',
            });
          }
        }
      }

      const nextPaymentStatus = paymentStatus
        ? String(paymentStatus)
        : nextStatus === 'REFUNDED'
        ? 'REFUNDED'
        : current.paymentStatus;

      const nextWhatsappStatus = whatsappStatus
        ? String(whatsappStatus)
        : nextStatus === 'CONFIRMED' && current.whatsappStatus === 'INQUIRY_OPENED'
        ? 'CONFIRMED_ON_WHATSAPP'
        : current.whatsappStatus;

      await tx
        .update(orders)
        .set({
          orderStatus: nextStatus,
          paymentStatus: nextPaymentStatus,
          whatsappStatus: nextWhatsappStatus,
          trackingNumber:
            trackingNumber !== undefined ? String(trackingNumber) : current.trackingNumber,
          internalNotes:
            internalNotes !== undefined ? String(internalNotes) : current.internalNotes,
          customerName: customerName ? String(customerName) : current.customerName,
          customerPhone: customerPhone ? String(customerPhone) : current.customerPhone,
          addressLine: addressLine ? String(addressLine) : current.addressLine,
          city: city ? String(city) : current.city,
          state: state ? String(state) : current.state,
          pinCode: pinCode ? String(pinCode) : current.pinCode,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, id));

      if (nextStatus !== current.orderStatus || note) {
        await tx.insert(orderHistory).values({
          orderId: id,
          status: nextStatus,
          note: String(note || `Order status updated to ${nextStatus}`),
          actor: req.admin?.email || 'admin',
        });
      }

      if (nextWhatsappStatus === 'CONFIRMED_ON_WHATSAPP') {
        await tx
          .update(whatsappInquiries)
          .set({ status: 'CONFIRMED' })
          .where(eq(whatsappInquiries.orderId, id));
      }
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('Update order failed:', err);
    res.status(500).json({ error: 'Failed to update order.' });
  }
});

// ==================== WHATSAPP INQUIRIES ====================

adminRouter.get('/whatsapp', requireAdmin(['order_manager']), async (_req, res) => {
  const rows = await db
    .select()
    .from(whatsappInquiries)
    .orderBy(desc(whatsappInquiries.createdAt));
  res.json({ inquiries: rows });
});

adminRouter.patch('/whatsapp/:id', requireAdmin(['order_manager']), async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  await db
    .update(whatsappInquiries)
    .set({ status: String(status || 'CONFIRMED') })
    .where(eq(whatsappInquiries.id, id));
  res.json({ ok: true });
});

// ==================== PAYMENTS ====================

adminRouter.get('/payments', requireAdmin(['order_manager']), async (_req, res) => {
  const [payRows, orderRows] = await Promise.all([
    db.select().from(payments).orderBy(desc(payments.createdAt)),
    db.select().from(orders),
  ]);
  const orderMap = new Map(orderRows.map((o) => [o.id, o]));
  const list = payRows.map((p) => ({
    ...p,
    orderCode: orderMap.get(p.orderId)?.orderCode || `#${p.orderId}`,
    customerName: orderMap.get(p.orderId)?.customerName || '',
    customerPhone: orderMap.get(p.orderId)?.customerPhone || '',
    orderStatus: orderMap.get(p.orderId)?.orderStatus || '',
  }));
  res.json({ payments: list });
});

adminRouter.patch('/payments/:id', requireAdmin(['order_manager']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { status, notes } = req.body || {};
    const nextStatus = String(status || 'VERIFIED');

    await db.transaction(async (tx) => {
      const rows = await tx.select().from(payments).where(eq(payments.id, id)).limit(1);
      const pay = rows[0];
      if (!pay) throw new Error('PAYMENT_NOT_FOUND');

      await tx
        .update(payments)
        .set({
          status: nextStatus,
          notes: notes !== undefined ? String(notes) : pay.notes,
          verifiedBy: req.admin?.email || 'admin',
          verifiedAt: new Date(),
        })
        .where(eq(payments.id, id));

      await tx
        .update(orders)
        .set({
          paymentStatus: nextStatus,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, pay.orderId));

      await tx.insert(orderHistory).values({
        orderId: pay.orderId,
        status: `PAYMENT_${nextStatus}`,
        note: `Payment manually marked as ${nextStatus} by ${req.admin?.email || 'admin'}.`,
        actor: req.admin?.email || 'admin',
      });
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('Verify payment failed:', err);
    res.status(500).json({ error: 'Failed to update payment status.' });
  }
});

// ==================== CUSTOMERS ====================

adminRouter.get('/customers', requireAdmin(['order_manager']), async (_req, res) => {
  const [custRows, addrRows, orderRows] = await Promise.all([
    db.select().from(customers).orderBy(desc(customers.totalSpent)),
    db.select().from(customerAddresses),
    db.select().from(orders).orderBy(desc(orders.createdAt)),
  ]);
  const addrByCust = new Map<number, typeof addrRows>();
  for (const a of addrRows) {
    const list = addrByCust.get(a.customerId) || [];
    list.push(a);
    addrByCust.set(a.customerId, list);
  }
  const ordersByCust = new Map<number, typeof orderRows>();
  for (const o of orderRows) {
    if (!o.customerId) continue;
    const list = ordersByCust.get(o.customerId) || [];
    list.push(o);
    ordersByCust.set(o.customerId, list);
  }

  res.json({
    customers: custRows.map((c) => ({
      ...c,
      addresses: addrByCust.get(c.id) || [],
      orders: ordersByCust.get(c.id) || [],
    })),
  });
});

// ==================== COUPONS ====================

adminRouter.get('/coupons', requireAdmin(['order_manager', 'product_manager']), async (_req, res) => {
  const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
  res.json({ coupons: rows });
});

adminRouter.post('/coupons', requireAdmin(['order_manager', 'product_manager']), async (req, res) => {
  try {
    const body = req.body || {};
    const code = String(body.code || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ error: 'Coupon code is required.' });
    const [created] = await db
      .insert(coupons)
      .values({
        code,
        discountType: body.discountType === 'fixed' ? 'fixed' : 'percentage',
        discountValue: Math.max(1, Number(body.discountValue || 10)),
        minOrderValue: Math.max(0, Number(body.minOrderValue || 0)),
        maxDiscountValue: body.maxDiscountValue ? Number(body.maxDiscountValue) : null,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
        usageLimit: body.usageLimit ? Number(body.usageLimit) : null,
        productId: body.productId ? Number(body.productId) : null,
        categoryId: body.categoryId ? Number(body.categoryId) : null,
        isActive: body.isActive !== false,
      })
      .returning();
    res.status(201).json({ coupon: created });
  } catch (err) {
    console.error('Create coupon failed:', err);
    res.status(500).json({ error: 'Failed to create coupon. Code may already exist.' });
  }
});

adminRouter.put('/coupons/:id', requireAdmin(['order_manager', 'product_manager']), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const body = req.body || {};
    const [updated] = await db
      .update(coupons)
      .set({
        code: String(body.code || '').trim().toUpperCase(),
        discountType: body.discountType === 'fixed' ? 'fixed' : 'percentage',
        discountValue: Math.max(1, Number(body.discountValue || 10)),
        minOrderValue: Math.max(0, Number(body.minOrderValue || 0)),
        maxDiscountValue: body.maxDiscountValue ? Number(body.maxDiscountValue) : null,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
        usageLimit: body.usageLimit ? Number(body.usageLimit) : null,
        productId: body.productId ? Number(body.productId) : null,
        categoryId: body.categoryId ? Number(body.categoryId) : null,
        isActive: body.isActive !== false,
      })
      .where(eq(coupons.id, id))
      .returning();
    res.json({ coupon: updated });
  } catch (err) {
    console.error('Update coupon failed:', err);
    res.status(500).json({ error: 'Failed to update coupon.' });
  }
});

adminRouter.delete('/coupons/:id', requireAdmin(['order_manager', 'product_manager']), async (req, res) => {
  await db.delete(coupons).where(eq(coupons.id, Number(req.params.id)));
  res.json({ ok: true });
});

// ==================== REVIEWS ====================

adminRouter.get('/reviews', requireAdmin(['content_manager', 'product_manager']), async (_req, res) => {
  const [revRows, prodRows] = await Promise.all([
    db.select().from(productReviews).orderBy(desc(productReviews.createdAt)),
    db.select({ id: products.id, name: products.name }).from(products),
  ]);
  const prodMap = new Map(prodRows.map((p) => [p.id, p.name]));
  res.json({
    reviews: revRows.map((r) => ({ ...r, productName: prodMap.get(r.productId) || 'Product' })),
  });
});

adminRouter.patch('/reviews/:id', requireAdmin(['content_manager', 'product_manager']), async (req, res) => {
  const id = Number(req.params.id);
  const { isApproved } = req.body || {};
  await db
    .update(productReviews)
    .set({ isApproved: Boolean(isApproved) })
    .where(eq(productReviews.id, id));
  res.json({ ok: true });
});

adminRouter.delete('/reviews/:id', requireAdmin(['content_manager', 'product_manager']), async (req, res) => {
  await db.delete(productReviews).where(eq(productReviews.id, Number(req.params.id)));
  res.json({ ok: true });
});

// ==================== HOMEPAGE EDITOR ====================

adminRouter.get('/homepage', requireAdmin(['content_manager']), async (_req, res) => {
  const rows = await db.select().from(homepageSections).orderBy(asc(homepageSections.sortOrder));
  res.json({ sections: rows });
});

adminRouter.put('/homepage/reorder', requireAdmin(['content_manager']), async (req, res) => {
  const { orderedIds } = req.body || {};
  if (!Array.isArray(orderedIds)) return res.status(400).json({ error: 'Invalid order array.' });
  await db.transaction(async (tx) => {
    for (let i = 0; i < orderedIds.length; i++) {
      await tx
        .update(homepageSections)
        .set({ sortOrder: i + 1 })
        .where(eq(homepageSections.id, Number(orderedIds[i])));
    }
  });
  res.json({ ok: true });
});

adminRouter.put('/homepage/:id', requireAdmin(['content_manager']), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const body = req.body || {};
    const [updated] = await db
      .update(homepageSections)
      .set({
        title: String(body.title || ''),
        subtitle: String(body.subtitle || ''),
        description: String(body.description || ''),
        ctaLabel: String(body.ctaLabel || ''),
        ctaUrl: String(body.ctaUrl || ''),
        secondaryCtaLabel: String(body.secondaryCtaLabel || ''),
        secondaryCtaUrl: String(body.secondaryCtaUrl || ''),
        desktopBannerUrl: String(body.desktopBannerUrl || ''),
        mobileBannerUrl: String(body.mobileBannerUrl || ''),
        sortOrder: Number(body.sortOrder || 0),
        isEnabled: body.isEnabled !== false,
        config: body.config && typeof body.config === 'object' ? body.config : {},
      })
      .where(eq(homepageSections.id, id))
      .returning();
    res.json({ section: updated });
  } catch (err) {
    console.error('Update homepage section failed:', err);
    res.status(500).json({ error: 'Failed to update section.' });
  }
});

// ==================== SHIPPING SETTINGS ====================

adminRouter.get('/shipping', requireAdmin(['order_manager']), async (_req, res) => {
  const rows = await db.select().from(shippingSettings).limit(1);
  res.json({ shipping: rows[0] || null });
});

adminRouter.put('/shipping', requireAdmin(['order_manager']), async (req, res) => {
  try {
    const body = req.body || {};
    const rows = await db.select().from(shippingSettings).limit(1);
    const payload = {
      standardFee: Math.max(0, Number(body.standardFee ?? 149)),
      freeShippingThreshold: Math.max(0, Number(body.freeShippingThreshold ?? 2999)),
      expressFee: Math.max(0, Number(body.expressFee ?? 299)),
      codAvailable: Boolean(body.codAvailable),
      serviceablePinPrefixes: Array.isArray(body.serviceablePinPrefixes)
        ? body.serviceablePinPrefixes.map(String)
        : [],
      deliveryEstimate: String(body.deliveryEstimate || ''),
      shippingPolicy: String(body.shippingPolicy || ''),
      returnPolicy: String(body.returnPolicy || ''),
      updatedAt: new Date(),
    };
    if (rows[0]) {
      const [updated] = await db
        .update(shippingSettings)
        .set(payload)
        .where(eq(shippingSettings.id, rows[0].id))
        .returning();
      return res.json({ shipping: updated });
    }
    const [inserted] = await db.insert(shippingSettings).values(payload).returning();
    res.json({ shipping: inserted });
  } catch (err) {
    console.error('Shipping update failed:', err);
    res.status(500).json({ error: 'Failed to update shipping settings.' });
  }
});

// ==================== WEBSITE & PAYMENT SETTINGS ====================

adminRouter.get('/settings', requireAdmin(['content_manager', 'order_manager']), async (_req, res) => {
  const rows = await db.select().from(websiteSettings).limit(1);
  res.json({ settings: rows[0] || null });
});

adminRouter.put('/settings', requireAdmin(['content_manager', 'order_manager']), async (req, res) => {
  try {
    const body = req.body || {};
    const rows = await db.select().from(websiteSettings).limit(1);
    const cleanWaDigits = String(body.whatsappNumber || '919324623604').replace(/\D/g, '') || '919324623604';

    const payload = {
      brandName: String(body.brandName || 'LOST IN CULTURE'),
      tagline: String(body.tagline || 'WEAR THE DIFFERENCE.'),
      logoUrl: String(body.logoUrl || '/assets/aistudio/Lost_in_Culture_Gothic_Streetwear_Emblem_e3a9c5ca.png'),
      faviconUrl: String(body.faviconUrl || '/assets/aistudio/Lost_in_Culture_Gothic_Streetwear_Emblem_e3a9c5ca.png'),
      contactEmail: String(body.contactEmail || ''),
      contactPhone: String(body.contactPhone || ''),
      whatsappNumber: cleanWaDigits,
      whatsappDisplay: String(body.whatsappDisplay || `+${cleanWaDigits}`),
      businessAddress: String(body.businessAddress || ''),
      instagramUrl: String(body.instagramUrl || ''),
      facebookUrl: String(body.facebookUrl || ''),
      youtubeUrl: String(body.youtubeUrl || ''),
      seoTitle: String(body.seoTitle || ''),
      seoDescription: String(body.seoDescription || ''),
      upiEnabled: Boolean(body.upiEnabled),
      codEnabled: Boolean(body.codEnabled),
      upiId: String(body.upiId || ''),
      upiReceiverName: String(body.upiReceiverName || ''),
      upiInstructions: String(body.upiInstructions || ''),
      upiQrUrl: String(body.upiQrUrl || ''),
      whatsappCloudEnabled: Boolean(body.whatsappCloudEnabled),
      whatsappCloudPhoneId: String(body.whatsappCloudPhoneId || ''),
      privacyPolicy: String(body.privacyPolicy || ''),
      termsConditions: String(body.termsConditions || ''),
      aboutUs: String(body.aboutUs || ''),
      updatedAt: new Date(),
    };

    if (rows[0]) {
      const [updated] = await db
        .update(websiteSettings)
        .set(payload)
        .where(eq(websiteSettings.id, rows[0].id))
        .returning();
      return res.json({ settings: updated });
    }
    const [inserted] = await db.insert(websiteSettings).values(payload).returning();
    res.json({ settings: inserted });
  } catch (err) {
    console.error('Update website settings failed:', err);
    res.status(500).json({ error: 'Failed to save website settings.' });
  }
});

// ==================== NEWSLETTER ====================

adminRouter.get('/newsletter', requireAdmin(['content_manager']), async (_req, res) => {
  const rows = await db
    .select()
    .from(newsletterSubscribers)
    .orderBy(desc(newsletterSubscribers.createdAt));
  res.json({ subscribers: rows });
});

// ==================== ADMIN USERS (SUPER ADMIN ONLY) ====================

adminRouter.get('/users', requireAdmin(['super_admin']), async (_req, res) => {
  const rows = await db
    .select({
      id: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
      role: adminUsers.role,
      isActive: adminUsers.isActive,
      lastLoginAt: adminUsers.lastLoginAt,
      createdAt: adminUsers.createdAt,
    })
    .from(adminUsers)
    .orderBy(asc(adminUsers.id));
  res.json({ users: rows });
});

adminRouter.post('/users', requireAdmin(['super_admin']), async (req, res) => {
  try {
    const { email, name, role, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !name?.trim()) {
      return res.status(400).json({ error: 'Email and name are required.' });
    }
    const allowedRoles: AdminRole[] = [
      'super_admin',
      'product_manager',
      'order_manager',
      'content_manager',
    ];
    const cleanRole = allowedRoles.includes(role) ? role : 'order_manager';

    const [created] = await db
      .insert(adminUsers)
      .values({
        email: cleanEmail,
        name: String(name).trim(),
        role: cleanRole,
        passwordHash: password && String(password).length >= 8 ? hashPassword(String(password)) : null,
        isActive: true,
      })
      .returning({
        id: adminUsers.id,
        email: adminUsers.email,
        name: adminUsers.name,
        role: adminUsers.role,
        isActive: adminUsers.isActive,
        createdAt: adminUsers.createdAt,
      });

    res.status(201).json({ user: created });
  } catch (err) {
    console.error('Create admin user failed:', err);
    res.status(500).json({ error: 'Failed to create admin user. Email may already exist.' });
  }
});

adminRouter.patch('/users/:id', requireAdmin(['super_admin']), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { role, isActive, name } = req.body || {};
    if (req.admin?.id === id && isActive === false) {
      return res.status(400).json({ error: 'Cannot deactivate your own Super Admin account.' });
    }
    await db
      .update(adminUsers)
      .set({
        ...(role ? { role: String(role) } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        ...(name ? { name: String(name) } : {}),
      })
      .where(eq(adminUsers.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Update admin user failed:', err);
    res.status(500).json({ error: 'Failed to update admin user.' });
  }
});

adminRouter.delete('/users/:id', requireAdmin(['super_admin']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (req.admin?.id === id) {
    return res.status(400).json({ error: 'Cannot delete your own account.' });
  }
  await db.delete(adminUsers).where(and(ne(adminUsers.id, req.admin!.id), eq(adminUsers.id, id)));
  res.json({ ok: true });
});
