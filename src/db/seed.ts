import { count } from 'drizzle-orm';
import { ensureSchema } from './ensureSchema.ts';
import { db } from './index.ts';
import {
  categories,
  coupons,
  homepageSections,
  productImages,
  productReviews,
  products,
  productVariants,
  shippingSettings,
  websiteSettings,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    console.error('Database seed error:', err);
  });
  return seedPromise;
}

async function runSeed(): Promise<void> {
  await ensureSchema();
  const existingSettings = await db.select({ value: count() }).from(websiteSettings);
  if (Number(existingSettings[0]?.value || 0) === 0) {
    await db.insert(websiteSettings).values({
      brandName: 'LOST IN CULTURE',
      tagline: 'WEAR THE DIFFERENCE.',
      logoUrl: '/assets/aistudio/Lost_in_Culture_Gothic_Streetwear_Emblem_e3a9c5ca.png',
      faviconUrl: '/assets/aistudio/Lost_in_Culture_Gothic_Streetwear_Emblem_e3a9c5ca.png',
      contactEmail: 'concierge@lostinculture.in',
      contactPhone: '+91 93246 23604',
      whatsappNumber: '919324623604',
      whatsappDisplay: '+91 93246 23604',
      businessAddress: 'Lower Parel Atelier, Mumbai 400013, Maharashtra, India',
      instagramUrl: 'https://instagram.com/lostinculture',
      facebookUrl: 'https://facebook.com/lostinculture',
      youtubeUrl: 'https://youtube.com/@lostinculture',
      seoTitle: 'LOST IN CULTURE — WEAR THE DIFFERENCE.',
      seoDescription:
        'Not made to fit in. Designed to stand apart. Luxury dark streetwear crafted in India.',
      upiEnabled: true,
      codEnabled: true,
      upiId: 'lostinculture@okicici',
      upiReceiverName: 'LOST IN CULTURE APPAREL',
      upiInstructions:
        'Scan the QR code with any UPI app (GPay, PhonePe, Paytm), pay the exact total, and enter your 12-digit UTR number with a payment screenshot.',
      upiQrUrl: '',
      whatsappCloudEnabled: false,
      whatsappCloudPhoneId: '',
      privacyPolicy:
        'LOST IN CULTURE respects your privacy. Customer phone numbers, email addresses, and delivery details are used strictly to process orders, coordinate courier dispatch, and communicate order confirmations via WhatsApp.',
      termsConditions:
        'All orders placed on LOST IN CULTURE are subject to stock verification and confirmation. Limited edition drops are fulfilled on a first-confirmed basis.',
      aboutUs:
        'Born in Mumbai for individuals who refuse to blend into the noise. LOST IN CULTURE fuses heavyweight French terry, gothic metalwork typography, and nocturnal silhouettes into wearable statements.',
    });
  }

  const existingShipping = await db.select({ value: count() }).from(shippingSettings);
  if (Number(existingShipping[0]?.value || 0) === 0) {
    await db.insert(shippingSettings).values({
      standardFee: 149,
      freeShippingThreshold: 2999,
      expressFee: 299,
      codAvailable: true,
      serviceablePinPrefixes: [],
      deliveryEstimate: '3–6 Business Days Pan-India',
      shippingPolicy:
        'Orders are dispatched from our Mumbai studio within 24–48 hours with insured courier tracking. Free standard shipping on orders ₹2,999 and above.',
      returnPolicy:
        '7-day size exchange or store credit on unworn garments with original hangtags and metallic seal intact.',
    });
  }

  const existingSections = await db.select({ value: count() }).from(homepageSections);
  if (Number(existingSections[0]?.value || 0) === 0) {
    await db.insert(homepageSections).values([
      {
        key: 'hero',
        title: 'WEAR THE DIFFERENCE.',
        subtitle: 'LOST IN CULTURE',
        description:
          'Not made to fit in. Designed to stand apart. Discover streetwear that represents individuality, confidence and culture.',
        ctaLabel: 'SHOP NOW',
        ctaUrl: '#catalog',
        secondaryCtaLabel: 'EXPLORE COLLECTION',
        secondaryCtaUrl: '#collections',
        desktopBannerUrl: '/src/assets/images/hero_alpine_streetwear_1796122698886.jpg',
        mobileBannerUrl: '/src/assets/images/hero_alpine_streetwear_1796122698886.jpg',
        sortOrder: 1,
        isEnabled: true,
        config: {},
      },
      {
        key: 'new_arrivals',
        title: 'New Arrivals',
        subtitle: 'Drop 01 · Nocturnal Atelier',
        description: 'Freshly milled heavyweight silhouettes engineered in limited batches.',
        ctaLabel: 'View All New',
        ctaUrl: '#catalog',
        sortOrder: 2,
        isEnabled: true,
        config: { filter: 'new_arrival' },
      },
      {
        key: 'trending',
        title: 'Trending Now',
        subtitle: 'Most Desired Silhouettes',
        description: 'Pieces commanding the streets across Mumbai, Delhi, and Bengaluru.',
        ctaLabel: 'Shop Trending',
        ctaUrl: '#catalog',
        sortOrder: 3,
        isEnabled: true,
        config: { filter: 'trending' },
      },
      {
        key: 'oversized_tees',
        title: 'Oversized T-Shirts',
        subtitle: '280 GSM Drop-Shoulder',
        description: 'Boxy drape, enzyme-washed combed cotton, and high-density gothic prints.',
        ctaLabel: 'Shop Oversized',
        ctaUrl: '#oversized-t-shirts',
        sortOrder: 4,
        isEnabled: true,
        config: { categorySlug: 'oversized-t-shirts' },
      },
      {
        key: 'graphic_tees',
        title: 'Graphic T-Shirts',
        subtitle: 'Artisanal Puff & Discharge Prints',
        description: 'Hand-drawn sigils and architectural crest artwork.',
        ctaLabel: 'Shop Graphics',
        ctaUrl: '#graphic-t-shirts',
        sortOrder: 5,
        isEnabled: true,
        config: { categorySlug: 'graphic-t-shirts' },
      },
      {
        key: 'hoodies',
        title: 'Premium Hoodies',
        subtitle: '500 GSM French Terry',
        description: 'Double-layered hoods, brushed silver hardware, and sculpted cuffs.',
        ctaLabel: 'Shop Hoodies',
        ctaUrl: '#hoodies',
        sortOrder: 6,
        isEnabled: true,
        config: { categorySlug: 'hoodies' },
      },
      {
        key: 'best_sellers',
        title: 'Best Sellers',
        subtitle: 'Community Icons',
        description: 'Signature essentials restocked by popular demand.',
        ctaLabel: 'Shop Best Sellers',
        ctaUrl: '#catalog',
        sortOrder: 7,
        isEnabled: true,
        config: { filter: 'best_seller' },
      },
      {
        key: 'featured_collections',
        title: 'Featured Collections',
        subtitle: 'Curated Capsules',
        description: 'Explore our core capsules across oversized tees, hoodies, and tactical gear.',
        ctaLabel: 'Explore All',
        ctaUrl: '#catalog',
        sortOrder: 8,
        isEnabled: true,
        config: {},
      },
      {
        key: 'limited_drops',
        title: 'Limited Edition Drops',
        subtitle: 'Numbered Archive Releases',
        description: 'Once sold out, archive releases never return.',
        ctaLabel: 'Claim Archive Piece',
        ctaUrl: '#catalog',
        sortOrder: 9,
        isEnabled: true,
        config: { filter: 'limited_drop' },
      },
      {
        key: 'reviews',
        title: 'Worn By The Culture',
        subtitle: 'Verified Customer Impressions',
        description: 'Unfiltered feedback on fabric weight, cut, and finish.',
        sortOrder: 10,
        isEnabled: true,
        config: {},
      },
      {
        key: 'instagram',
        title: 'Culture Lookbook',
        subtitle: '@lostinculture',
        description: 'Tag @lostinculture to be featured in our nocturnal archive.',
        ctaLabel: 'Follow @lostinculture',
        ctaUrl: 'https://instagram.com/lostinculture',
        sortOrder: 11,
        isEnabled: true,
        config: {
          images: [
            '/src/assets/images/hero_alpine_streetwear_1796122698886.jpg',
            '/src/assets/images/product_oversized_tee_obsidian_1796122698903.jpg',
            '/src/assets/images/product_heavyweight_hoodie_1796122700162.jpg',
            '/src/assets/images/product_graphic_tee_crimson_1796122700218.jpg',
          ],
        },
      },
      {
        key: 'brand_story',
        title: 'Not Made To Fit In.',
        subtitle: 'Our Manifesto',
        description:
          'LOST IN CULTURE emerged from nocturnal architecture, raw mountain stone, and a refusal to dilute Indian luxury streetwear. Every garment is milled in small batches with bespoke GSM weights, distressed metallic typography, and lasting construction.',
        ctaLabel: 'Explore Archive',
        ctaUrl: '#catalog',
        desktopBannerUrl: '/src/assets/images/product_sweatshirt_teal_1796122700964.jpg',
        sortOrder: 12,
        isEnabled: true,
        config: {},
      },
      {
        key: 'newsletter',
        title: 'Private Drop Access',
        subtitle: 'Join The Inner Circle',
        description:
          'Receive early access passwords for numbered drops and private studio releases.',
        ctaLabel: 'Subscribe',
        sortOrder: 13,
        isEnabled: true,
        config: {},
      },
    ]);
  }

  const existingCats = await db.select({ value: count() }).from(categories);
  if (Number(existingCats[0]?.value || 0) === 0) {
    const insertedCats = await db
      .insert(categories)
      .values([
        {
          name: 'Oversized T-Shirts',
          slug: 'oversized-t-shirts',
          description: '280 GSM boxy drop-shoulder silhouettes.',
          imageUrl: '/src/assets/images/product_oversized_tee_obsidian_1796122698903.jpg',
          sortOrder: 1,
        },
        {
          name: 'Graphic T-Shirts',
          slug: 'graphic-t-shirts',
          description: 'High-density gothic crest and sigil prints.',
          imageUrl: '/src/assets/images/product_graphic_tee_crimson_1796122700218.jpg',
          sortOrder: 2,
        },
        {
          name: 'Regular T-Shirts',
          slug: 'regular-t-shirts',
          description: 'Tailored everyday luxury heavyweight cotton tees.',
          imageUrl: '/src/assets/images/product_oversized_tee_obsidian_1796122698903.jpg',
          sortOrder: 3,
        },
        {
          name: 'Hoodies',
          slug: 'hoodies',
          description: '500 GSM French terry hoodies with brushed silver trim.',
          imageUrl: '/src/assets/images/product_heavyweight_hoodie_1796122700162.jpg',
          sortOrder: 4,
        },
        {
          name: 'Sweatshirts',
          slug: 'sweatshirts',
          description: 'Architectural fleece crewnecks in nocturnal tones.',
          imageUrl: '/src/assets/images/product_sweatshirt_teal_1796122700964.jpg',
          sortOrder: 5,
        },
        {
          name: 'Accessories',
          slug: 'accessories',
          description: 'Tactical headwear, chains, and ballistic nylon carry.',
          imageUrl: '/src/assets/images/product_streetwear_cap_accessories_1796122701631.jpg',
          sortOrder: 6,
        },
      ])
      .returning();

    const catMap = new Map<string, number>();
    for (const c of insertedCats) {
      catMap.set(c.slug, c.id);
    }

    const seedProducts: Array<{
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
      categoryId: number;
      gender: string;
      tags: string[];
      specifications: Record<string, string>;
      isFeatured: boolean;
      isTrending: boolean;
      isBestSeller: boolean;
      isNewArrival: boolean;
      isLimitedDrop: boolean;
      images: string[];
      colors: Array<{ name: string; hex: string }>;
      stockBySize: Record<string, number>;
    }> = [
      {
        name: 'Obsidian Crest Oversized Tee',
        slug: 'obsidian-crest-oversized-tee',
        sku: 'LIC-TEE-001',
        description:
          'Cut in our signature boxy drop-shoulder block from 280 GSM bio-washed combed cotton. Finished with a distressed metallic silver gothic crest across the chest.',
        fabricInfo: '100% Super Combed French Terry Cotton · 280 GSM · Pre-shrunk',
        washCare: 'Cold wash inside out with mild detergent. Do not iron directly on metallic print.',
        deliveryInfo: 'Ships within 24 hours from Mumbai. Free delivery above ₹2,999.',
        originalPrice: 2499,
        sellingPrice: 1899,
        discountPercent: 24,
        categoryId: catMap.get('oversized-t-shirts')!,
        gender: 'unisex',
        tags: ['Oversized', '280 GSM', 'Gothic Crest', 'Drop 01'],
        specifications: {
          Fit: 'Boxy Oversized Drop-Shoulder',
          Weight: '280 GSM Heavyweight',
          Collar: '1.2-inch Thick Ribbed Crew',
          Print: 'Metallic Silver Screen + Puff',
        },
        isFeatured: true,
        isTrending: true,
        isBestSeller: true,
        isNewArrival: true,
        isLimitedDrop: false,
        images: [
          '/src/assets/images/product_oversized_tee_obsidian_1796122698903.jpg',
          '/src/assets/images/product_graphic_tee_crimson_1796122700218.jpg',
        ],
        colors: [
          { name: 'Obsidian Black', hex: '#050505' },
          { name: 'Deep Navy', hex: '#08111C' },
        ],
        stockBySize: { S: 12, M: 18, L: 20, XL: 14, XXL: 8 },
      },
      {
        name: 'Crimson Sigil Washed Graphic Tee',
        slug: 'crimson-sigil-washed-graphic-tee',
        sku: 'LIC-TEE-002',
        description:
          'Enzyme stone-washed charcoal tee featuring blood red and silver architectural sigil artwork. Designed for structured drape and faded vintage character.',
        fabricInfo: '100% Acid-Washed Heavy Cotton · 260 GSM',
        washCare: 'Gentle machine wash cold separately. Line dry in shade.',
        deliveryInfo: 'Ships within 24 hours. Express shipping available at checkout.',
        originalPrice: 2699,
        sellingPrice: 1999,
        discountPercent: 26,
        categoryId: catMap.get('graphic-t-shirts')!,
        gender: 'men',
        tags: ['Acid Wash', 'Crimson', 'Graphic Tee', 'Limited'],
        specifications: {
          Fit: 'Relaxed Boxy Fit',
          Weight: '260 GSM Enzyme Wash',
          Print: 'Discharge Blood Red & Silver',
        },
        isFeatured: true,
        isTrending: true,
        isBestSeller: false,
        isNewArrival: true,
        isLimitedDrop: true,
        images: [
          '/src/assets/images/product_graphic_tee_crimson_1796122700218.jpg',
          '/src/assets/images/product_oversized_tee_obsidian_1796122698903.jpg',
        ],
        colors: [
          { name: 'Washed Charcoal', hex: '#1E2126' },
          { name: 'Obsidian Black', hex: '#050505' },
        ],
        stockBySize: { S: 8, M: 14, L: 15, XL: 9, XXL: 4 },
      },
      {
        name: 'Apex 500GSM Heavyweight Hoodie',
        slug: 'apex-500gsm-heavyweight-hoodie',
        sku: 'LIC-HD-001',
        description:
          'Our flagship 500 GSM double-hooded pullover engineered with brushed metallic chest emblem, hidden side seam pockets, and heavyweight ribbed cuffs.',
        fabricInfo: '100% Loopback French Terry · 500 GSM Ultra-Heavyweight',
        washCare: 'Dry clean or cold delicate wash. Dry flat to preserve shoulder structure.',
        deliveryInfo: 'Priority insured shipping across India in 3–5 business days.',
        originalPrice: 5499,
        sellingPrice: 4299,
        discountPercent: 22,
        categoryId: catMap.get('hoodies')!,
        gender: 'unisex',
        tags: ['500 GSM', 'Hoodie', 'Winter Archive', 'Best Seller'],
        specifications: {
          Fit: 'Cropped Boxy Drop-Shoulder',
          Weight: '500 GSM French Terry',
          Hood: 'Double-Layered Drawcord-Free Structure',
          Hardware: 'Brushed Nickel Alloy Crest',
        },
        isFeatured: true,
        isTrending: true,
        isBestSeller: true,
        isNewArrival: true,
        isLimitedDrop: true,
        images: [
          '/src/assets/images/product_heavyweight_hoodie_1796122700162.jpg',
          '/src/assets/images/hero_alpine_streetwear_1796122698886.jpg',
        ],
        colors: [
          { name: 'Obsidian Black', hex: '#050505' },
          { name: 'Dark Teal', hex: '#092C30' },
        ],
        stockBySize: { S: 6, M: 12, L: 16, XL: 10, XXL: 5 },
      },
      {
        name: 'Nocturnal Teal Monogram Sweatshirt',
        slug: 'nocturnal-teal-monogram-sweatshirt',
        sku: 'LIC-SW-001',
        description:
          'Deep nocturnal teal crewneck sweatshirt featuring high-density tonal 3D gothic embroidery across the chest. Milled for architectural volume.',
        fabricInfo: '100% Combed Terry Fleece · 420 GSM',
        washCare: 'Machine wash cold inside out. Do not tumble dry.',
        deliveryInfo: 'Complimentary standard shipping across India.',
        originalPrice: 4299,
        sellingPrice: 3299,
        discountPercent: 23,
        categoryId: catMap.get('sweatshirts')!,
        gender: 'women',
        tags: ['Crewneck', 'Dark Teal', 'Embroidery', '420 GSM'],
        specifications: {
          Fit: 'Oversized Architectural Cut',
          Weight: '420 GSM Brushed Interior',
          Detailing: 'Tonal 3D Satin Stitch Embroidery',
        },
        isFeatured: true,
        isTrending: false,
        isBestSeller: true,
        isNewArrival: true,
        isLimitedDrop: false,
        images: ['/src/assets/images/product_sweatshirt_teal_1796122700964.jpg'],
        colors: [
          { name: 'Dark Teal', hex: '#092C30' },
          { name: 'Deep Navy', hex: '#08111C' },
        ],
        stockBySize: { S: 10, M: 15, L: 12, XL: 8, XXL: 4 },
      },
      {
        name: 'Monolith Essentials Heavy Tee',
        slug: 'monolith-essentials-heavy-tee',
        sku: 'LIC-TEE-003',
        description:
          'Minimalist regular-fit luxury jersey tee with tonal embroidered LIC neck emblem and reinforced double-needle hems.',
        fabricInfo: '100% Supima Heavy Cotton · 240 GSM',
        washCare: 'Machine wash cold. Warm iron inside out.',
        deliveryInfo: 'Dispatched within 24 hours.',
        originalPrice: 1899,
        sellingPrice: 1399,
        discountPercent: 26,
        categoryId: catMap.get('regular-t-shirts')!,
        gender: 'unisex',
        tags: ['Minimal', 'Regular Fit', '240 GSM'],
        specifications: {
          Fit: 'Structured Regular Fit',
          Weight: '240 GSM Combed Supima',
        },
        isFeatured: false,
        isTrending: true,
        isBestSeller: true,
        isNewArrival: false,
        isLimitedDrop: false,
        images: ['/src/assets/images/product_oversized_tee_obsidian_1796122698903.jpg'],
        colors: [
          { name: 'Obsidian Black', hex: '#050505' },
          { name: 'Pure White', hex: '#FFFFFF' },
        ],
        stockBySize: { S: 20, M: 25, L: 25, XL: 15, XXL: 10 },
      },
      {
        name: 'Vanguard Metal Emblem Cap & Crossbody',
        slug: 'vanguard-metal-emblem-cap-crossbody',
        sku: 'LIC-ACC-001',
        description:
          'Structured wool-twill six-panel cap crowned with our cast silver gothic cross hardware, paired with ballistic utility finish.',
        fabricInfo: 'Heavy Wool-Twill & Cast Zinc Alloy Hardware',
        washCare: 'Spot clean only with damp cloth.',
        deliveryInfo: 'Ships in protective matte black collector box.',
        originalPrice: 2199,
        sellingPrice: 1699,
        discountPercent: 23,
        categoryId: catMap.get('accessories')!,
        gender: 'unisex',
        tags: ['Headwear', 'Metal Hardware', 'Accessories'],
        specifications: {
          Closure: 'Brushed Steel Strap Buckle',
          Hardware: 'Cast Metallic Silver Emblem',
        },
        isFeatured: true,
        isTrending: true,
        isBestSeller: false,
        isNewArrival: true,
        isLimitedDrop: true,
        images: ['/src/assets/images/product_streetwear_cap_accessories_1796122701631.jpg'],
        colors: [{ name: 'Obsidian Black', hex: '#050505' }],
        stockBySize: { S: 10, M: 15, L: 15, XL: 10, XXL: 5 },
      },
    ];

    for (const item of seedProducts) {
      const [insertedProd] = await db
        .insert(products)
        .values({
          name: item.name,
          slug: item.slug,
          sku: item.sku,
          description: item.description,
          fabricInfo: item.fabricInfo,
          washCare: item.washCare,
          deliveryInfo: item.deliveryInfo,
          originalPrice: item.originalPrice,
          sellingPrice: item.sellingPrice,
          discountPercent: item.discountPercent,
          categoryId: item.categoryId,
          gender: item.gender,
          tags: item.tags,
          specifications: item.specifications,
          isFeatured: item.isFeatured,
          isTrending: item.isTrending,
          isBestSeller: item.isBestSeller,
          isNewArrival: item.isNewArrival,
          isLimitedDrop: item.isLimitedDrop,
          isPublished: true,
        })
        .returning();

      if (item.images.length > 0) {
        await db.insert(productImages).values(
          item.images.map((url, idx) => ({
            productId: insertedProd.id,
            url,
            alt: item.name,
            sortOrder: idx,
          }))
        );
      }

      const variantRows: Array<{
        productId: number;
        size: string;
        colorName: string;
        colorHex: string;
        stockQty: number;
        lowStockThreshold: number;
        skuSuffix: string;
      }> = [];
      for (const color of item.colors) {
        for (const [size, qty] of Object.entries(item.stockBySize)) {
          variantRows.push({
            productId: insertedProd.id,
            size,
            colorName: color.name,
            colorHex: color.hex,
            stockQty: qty,
            lowStockThreshold: 5,
            skuSuffix: `${color.name.slice(0, 3).toUpperCase()}-${size}`,
          });
        }
      }
      await db.insert(productVariants).values(variantRows);
    }

    // Seed verified initial customer reviews tied to real seeded products
    const allProds = await db.select().from(products);
    if (allProds[0]) {
      await db.insert(productReviews).values([
        {
          productId: allProds[0].id,
          authorName: 'Aarav Kulkarni',
          rating: 5,
          title: 'Unreal 280 GSM drape',
          comment:
            'The drop-shoulder cut and metallic crest print feel genuinely international. Heavy fabric that holds structure all day in Mumbai weather.',
          isVerifiedPurchase: true,
          isApproved: true,
        },
        {
          productId: allProds[2]?.id || allProds[0].id,
          authorName: 'Rhea Deshmukh',
          rating: 5,
          title: '500 GSM feels armored',
          comment:
            'Ordered size M in Obsidian Black via WhatsApp. Dispatch was super quick and the double hood stands up cleanly.',
          isVerifiedPurchase: true,
          isApproved: true,
        },
        {
          productId: allProds[1]?.id || allProds[0].id,
          authorName: 'Kabir Malhotra',
          rating: 5,
          title: 'Blood red print pops cleanly',
          comment:
            'Subtle, dark, never loud or tacky. Exactly what Indian luxury streetwear needed.',
          isVerifiedPurchase: true,
          isApproved: true,
        },
      ]);
    }
  }

  const existingCoupons = await db.select({ value: count() }).from(coupons);
  if (Number(existingCoupons[0]?.value || 0) === 0) {
    await db.insert(coupons).values([
      {
        code: 'CULTURE10',
        discountType: 'percentage',
        discountValue: 10,
        minOrderValue: 1499,
        maxDiscountValue: 600,
        usageLimit: 500,
        isActive: true,
      },
    ]);
  }
}
