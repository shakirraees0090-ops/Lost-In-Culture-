import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Heart,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Star,
  X,
} from 'lucide-react';
import {
  CartItem,
  Category,
  HomepageSection,
  Product,
  ShippingSettings,
  WebsiteSettings,
} from '../types';
import { Navbar } from './Navbar';
import { ProductCard } from './ProductCard';
import { ProductDetailModal } from './ProductDetailModal';
import { CartCheckoutDrawer } from './CartCheckoutDrawer';
import { OrderTrackModal } from './OrderTrackModal';
import { buildSupportWhatsAppUrl, formatINR } from '../utils/format';

interface StorefrontProps {
  settings: WebsiteSettings | null;
  shipping: ShippingSettings | null;
  sections: HomepageSection[];
  categories: Category[];
  products: Product[];
  cart: CartItem[];
  wishlist: number[];
  onToggleWishlist: (productId: number) => void;
  onAddToCart: (item: CartItem, openCheckout?: boolean) => void;
  onUpdateCartQty: (variantId: number, qty: number) => void;
  onRemoveCartItem: (variantId: number) => void;
  onClearCart: () => void;
  onRefreshStorefront: () => void;
  onNavigateAdmin: () => void;
}

export const Storefront: React.FC<StorefrontProps> = ({
  settings,
  shipping,
  sections,
  categories,
  products,
  cart,
  wishlist,
  onToggleWishlist,
  onAddToCart,
  onUpdateCartQty,
  onRemoveCartItem,
  onClearCart,
  onRefreshStorefront,
  onNavigateAdmin,
}) => {
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartInitialStep, setCartInitialStep] = useState<'cart' | 'checkout'>('cart');
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackCode, setTrackCode] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [policyModal, setPolicyModal] = useState<{ title: string; body: string } | null>(null);

  // Newsletter state
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState('');
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);

  const brandName = settings?.brandName || 'LOST IN CULTURE';
  const logoUrl =
    settings?.logoUrl || '/assets/aistudio/Lost_in_Culture_Gothic_Streetwear_Emblem_e3a9c5ca.png';
  const whatsappNumber = settings?.whatsappNumber || '919324623604';
  const whatsappDisplay = settings?.whatsappDisplay || '+91 93246 23604';

  const heroSection = sections.find((s) => s.key === 'hero');
  const orderedSections = useMemo(
    () =>
      sections
        .filter((s) => s.key !== 'hero' && s.isEnabled)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [sections]
  );

  const filteredCatalog = useMemo(() => {
    let list = products;
    if (activeFilter === 'new_arrival') {
      list = list.filter((p) => p.isNewArrival);
    } else if (activeFilter === 'best_seller') {
      list = list.filter((p) => p.isBestSeller);
    } else if (activeFilter === 'trending') {
      list = list.filter((p) => p.isTrending);
    } else if (activeFilter === 'limited_drop') {
      list = list.filter((p) => p.isLimitedDrop);
    } else if (activeFilter === 'men') {
      list = list.filter((p) => p.gender === 'men' || p.gender === 'unisex');
    } else if (activeFilter === 'women') {
      list = list.filter((p) => p.gender === 'women' || p.gender === 'unisex');
    } else if (activeFilter === 'sale') {
      list = list.filter((p) => p.discountPercent > 0);
    } else if (activeFilter !== 'all') {
      list = list.filter((p) => p.categorySlug === activeFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.categoryName || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [products, activeFilter, searchQuery]);

  const allReviews = useMemo(() => {
    return products
      .flatMap((p) =>
        p.reviews.map((r) => ({ ...r, productName: p.name, productSlug: p.slug }))
      )
      .slice(0, 6);
  }, [products]);

  const wishlistedProducts = useMemo(
    () => products.filter((p) => wishlist.includes(p.id)),
    [products, wishlist]
  );

  const handleQuickAdd = (product: Product) => {
    const firstAvailable =
      product.variants.find((v) => v.stockQty > 0) || product.variants[0];
    if (!firstAvailable || firstAvailable.stockQty <= 0) return;
    onAddToCart(
      {
        productId: product.id,
        variantId: firstAvailable.id,
        name: product.name,
        sku: product.sku,
        slug: product.slug,
        size: firstAvailable.size,
        colorName: firstAvailable.colorName,
        colorHex: firstAvailable.colorHex,
        unitPrice: product.sellingPrice,
        originalPrice: product.originalPrice,
        quantity: 1,
        imageUrl: product.images[0]?.url || '',
        maxStock: firstAvailable.stockQty,
      },
      false
    );
    setCartInitialStep('cart');
    setCartOpen(true);
  };

  const handleAddFromDetail = (item: CartItem, openCheckout = false) => {
    onAddToCart(item, openCheckout);
    setCartInitialStep(openCheckout ? 'checkout' : 'cart');
    if (openCheckout) setCartOpen(true);
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterSubmitting(true);
    setNewsletterMsg('');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNewsletterMsg(data.error || 'Could not subscribe.');
      } else {
        setNewsletterEmail('');
        setNewsletterMsg(data.message || 'Subscribed to inner circle drops.');
      }
    } catch {
      setNewsletterMsg('Network error. Please try again.');
    } finally {
      setNewsletterSubmitting(false);
    }
  };

  const getProductsForSection = (section: HomepageSection): Product[] => {
    const cfg = (section.config || {}) as Record<string, string>;
    if (section.key === 'new_arrivals' || cfg.filter === 'new_arrival') {
      return products.filter((p) => p.isNewArrival).slice(0, 4);
    }
    if (section.key === 'trending' || cfg.filter === 'trending') {
      return products.filter((p) => p.isTrending).slice(0, 4);
    }
    if (section.key === 'best_sellers' || cfg.filter === 'best_seller') {
      return products.filter((p) => p.isBestSeller).slice(0, 4);
    }
    if (section.key === 'limited_drops' || cfg.filter === 'limited_drop') {
      return products.filter((p) => p.isLimitedDrop).slice(0, 4);
    }
    if (section.key === 'oversized_tees' || cfg.categorySlug === 'oversized-t-shirts') {
      return products.filter((p) => p.categorySlug === 'oversized-t-shirts').slice(0, 4);
    }
    if (section.key === 'graphic_tees' || cfg.categorySlug === 'graphic-t-shirts') {
      return products.filter((p) => p.categorySlug === 'graphic-t-shirts').slice(0, 4);
    }
    if (section.key === 'hoodies' || cfg.categorySlug === 'hoodies') {
      return products
        .filter((p) => p.categorySlug === 'hoodies' || p.categorySlug === 'sweatshirts')
        .slice(0, 4);
    }
    return products.slice(0, 4);
  };

  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <Navbar
        settings={settings}
        cartCount={cartCount}
        wishlistCount={wishlist.length}
        activeNav={activeFilter}
        onSelectFilter={(key) => setActiveFilter(key)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenTrackOrder={() => {
          setTrackCode('');
          setTrackOpen(true);
        }}
        onOpenWishlist={() => setWishlistOpen(true)}
        onOpenCart={() => {
          setCartInitialStep('cart');
          setCartOpen(true);
        }}
        onNavigateAdmin={onNavigateAdmin}
      />

      {/* Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/85 px-4 pt-20 backdrop-blur-md">
          <div className="w-full max-w-2xl border border-white/15 bg-[#050505] p-6">
            <div className="flex items-center gap-3 border-b border-white/15 pb-3">
              <Search className="h-5 w-5 text-[#C6C6C6]" />
              <input
                type="text"
                autoFocus
                placeholder="Search oversized tees, hoodies, SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 bg-transparent text-base text-white placeholder-[#C6C6C6]/45 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-[#C6C6C6] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 max-h-80 overflow-y-auto space-y-2">
              {filteredCatalog.slice(0, 6).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setSelectedProduct(p);
                  }}
                  className="flex w-full items-center justify-between border border-white/10 bg-[#08111C]/40 p-3 text-left hover:border-white/30"
                >
                  <div className="flex items-center gap-3">
                    {p.images[0]?.url && (
                      <img
                        src={p.images[0].url}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 object-cover"
                      />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-white">{p.name}</p>
                      <p className="font-mono text-xs text-[#C6C6C6]/70">{p.sku}</p>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-semibold text-white tabular-nums">
                    {formatINR(p.sellingPrice)}
                  </span>
                </button>
              ))}
              {filteredCatalog.length === 0 && (
                <p className="py-6 text-center text-sm text-[#C6C6C6]">
                  No pieces matched "{searchQuery}".
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Wishlist Drawer */}
      {wishlistOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setWishlistOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#050505] p-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h3 className="font-display text-sm font-bold tracking-[0.18em] text-white">
                SAVED PIECES ({wishlistedProducts.length})
              </h3>
              <button
                type="button"
                onClick={() => setWishlistOpen(false)}
                className="text-[#C6C6C6] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 flex-1 overflow-y-auto space-y-3">
              {wishlistedProducts.length === 0 ? (
                <div className="py-16 text-center text-sm text-[#C6C6C6]/70">
                  <Heart className="mx-auto mb-3 h-8 w-8 opacity-30" />
                  <p>No saved garments yet.</p>
                </div>
              ) : (
                wishlistedProducts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-3 border border-white/10 bg-[#08111C]/50 p-3"
                  >
                    {p.images[0]?.url && (
                      <img
                        src={p.images[0].url}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 object-cover"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{p.name}</p>
                      <p className="font-mono text-xs text-[#C6C6C6] tabular-nums">
                        {formatINR(p.sellingPrice)}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setWishlistOpen(false);
                          setSelectedProduct(p);
                        }}
                        className="bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#050505]"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(p.id)}
                        className="text-[10px] text-[#C6C6C6] hover:text-[#B51220]"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}

      {/* CINEMATIC FULL-SCREEN HERO */}
      {(!heroSection || heroSection.isEnabled) && (
        <section
          id="hero"
          className="relative flex min-h-[88vh] items-end overflow-hidden border-b border-white/10 bg-[#050505]"
        >
          <img
            src={
              heroSection?.desktopBannerUrl ||
              '/src/assets/images/hero_alpine_streetwear_1796122698886.jpg'
            }
            alt="LOST IN CULTURE Alpine Nocturnal Campaign"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/55 to-[#08111C]/35" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#050505]/90 via-[#050505]/45 to-transparent" />

          <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 py-16 sm:px-8 lg:py-24">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-2xl space-y-6"
            >
              <div className="flex items-center gap-4">
                <img
                  src={logoUrl}
                  alt={brandName}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 object-contain sm:h-16 sm:w-16"
                />
                <div>
                  <p className="font-display text-sm font-bold tracking-[0.28em] text-[#C6C6C6]">
                    {heroSection?.subtitle || brandName}
                  </p>
                  <p className="mt-0.5 text-xs tracking-[0.18em] text-[#C6C6C6]/70">
                    INDIA · LUXURY DARK STREETWEAR
                  </p>
                </div>
              </div>

              <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-[0.06em] text-white sm:text-6xl text-balance">
                {heroSection?.title || 'WEAR THE DIFFERENCE.'}
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[#C6C6C6] sm:text-lg">
                {heroSection?.description ||
                  'Not made to fit in. Designed to stand apart. Discover streetwear that represents individuality, confidence and culture.'}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href={heroSection?.ctaUrl || '#catalog'}
                  className="inline-flex h-12 items-center gap-2.5 bg-[#B51220] px-7 text-xs font-bold uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#990e1a] whitespace-nowrap shrink-0"
                >
                  <span>{heroSection?.ctaLabel || 'SHOP NOW'}</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href={heroSection?.secondaryCtaUrl || '#collections'}
                  className="inline-flex h-12 items-center border border-white/30 bg-[#050505]/60 px-7 text-xs font-bold uppercase tracking-[0.18em] text-white backdrop-blur-sm transition-colors hover:border-white whitespace-nowrap shrink-0"
                >
                  {heroSection?.secondaryCtaLabel || 'EXPLORE COLLECTION'}
                </a>
              </div>
            </motion.div>
          </div>
        </section>
      )}

      {/* MAIN CATALOG & INTERACTIVE FILTERS */}
      <section id="catalog" className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8">
        <div className="flex flex-col gap-5 border-b border-white/10 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#C6C6C6]/75">
              COMPLETE ARCHIVE
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-wider text-white sm:text-3xl">
              THE COLLECTION
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: 'all', label: 'All' },
              { key: 'new_arrival', label: 'New Arrivals' },
              { key: 'oversized-t-shirts', label: 'Oversized' },
              { key: 'graphic-t-shirts', label: 'Graphic Tees' },
              { key: 'hoodies', label: 'Hoodies' },
              { key: 'sweatshirts', label: 'Sweatshirts' },
              { key: 'accessories', label: 'Accessories' },
              { key: 'men', label: 'Men' },
              { key: 'women', label: 'Women' },
              { key: 'sale', label: 'Sale' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                  activeFilter === tab.key
                    ? 'bg-white text-[#050505] font-semibold'
                    : 'border border-white/10 bg-[#08111C]/60 text-[#C6C6C6] hover:border-white/30 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCatalog.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlist.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
              onQuickView={(p) => setSelectedProduct(p)}
              onOpenDetails={(p) => setSelectedProduct(p)}
              onQuickAdd={handleQuickAdd}
            />
          ))}
        </div>
        {filteredCatalog.length === 0 && (
          <div className="border border-white/10 bg-[#08111C]/40 py-16 text-center">
            <p className="text-sm text-[#C6C6C6]">
              No pieces currently match this filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('all');
                setSearchQuery('');
              }}
              className="mt-4 border border-white/25 px-5 py-2 text-xs uppercase tracking-widest text-white hover:border-white"
            >
              Reset Filter
            </button>
          </div>
        )}
      </section>

      {/* DYNAMIC ADMIN-CONFIGURED HOMEPAGE SECTIONS */}
      {orderedSections.map((section) => {
        if (section.key === 'featured_collections') {
          return (
            <section
              key={section.id}
              id="collections"
              className="border-t border-white/10 bg-[#08111C]/35"
            >
              <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8">
                <div className="mb-8 flex items-end justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-[#C6C6C6]/70">
                      {section.subtitle}
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold tracking-wider text-white sm:text-3xl">
                      {section.title}
                    </h2>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {categories.slice(0, 6).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setActiveFilter(cat.slug);
                        document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="group relative aspect-[4/3] overflow-hidden border border-white/10 bg-[#050505] text-left"
                    >
                      {cat.imageUrl && (
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover opacity-75 transition-transform duration-500 group-hover:scale-105"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/40 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-5">
                        <h3 className="font-display text-lg font-bold tracking-wider text-white">
                          {cat.name}
                        </h3>
                        {cat.description && (
                          <p className="mt-1 text-xs text-[#C6C6C6]/85 line-clamp-1">
                            {cat.description}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          );
        }

        if (section.key === 'reviews') {
          return (
            <section key={section.id} className="border-t border-white/10 bg-[#050505]">
              <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8">
                <div className="mb-8">
                  <p className="text-xs uppercase tracking-[0.2em] text-[#C6C6C6]/70">
                    {section.subtitle}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-wider text-white sm:text-3xl">
                    {section.title}
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                  {allReviews.slice(0, 3).map((rev) => (
                    <div
                      key={rev.id}
                      className="border border-white/10 bg-[#08111C]/50 p-6 space-y-3"
                    >
                      <div className="flex items-center gap-1 text-[#B51220]">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </div>
                      <p className="text-sm leading-relaxed text-[#C6C6C6]">
                        "{rev.comment}"
                      </p>
                      <div className="border-t border-white/10 pt-3 text-xs">
                        <p className="font-semibold text-white">{rev.authorName}</p>
                        <p className="font-mono text-[11px] text-[#C6C6C6]/70">
                          {rev.productName}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          );
        }

        if (section.key === 'instagram') {
          const igImages = Array.isArray((section.config as { images?: string[] })?.images)
            ? (section.config as { images: string[] }).images
            : [
                '/src/assets/images/hero_alpine_streetwear_1796122698886.jpg',
                '/src/assets/images/product_oversized_tee_obsidian_1796122698903.jpg',
                '/src/assets/images/product_heavyweight_hoodie_1796122700162.jpg',
                '/src/assets/images/product_graphic_tee_crimson_1796122700218.jpg',
              ];
          return (
            <section key={section.id} className="border-t border-white/10 bg-[#08111C]/30">
              <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8">
                <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-[#C6C6C6]/70">
                      {section.subtitle}
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold tracking-wider text-white sm:text-3xl">
                      {section.title}
                    </h2>
                  </div>
                  <a
                    href={settings?.instagramUrl || 'https://instagram.com/lostinculture'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 border border-white/20 px-4 py-2 text-xs font-semibold uppercase tracking-widest text-white hover:border-white"
                  >
                    <Instagram className="h-4 w-4" />
                    <span>{section.ctaLabel || 'Follow @lostinculture'}</span>
                  </a>
                </div>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {igImages.map((src, idx) => (
                    <a
                      key={idx}
                      href={settings?.instagramUrl || 'https://instagram.com/lostinculture'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group aspect-square overflow-hidden border border-white/10 bg-[#050505]"
                    >
                      <img
                        src={src}
                        alt={`LOST IN CULTURE Lookbook ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </a>
                  ))}
                </div>
              </div>
            </section>
          );
        }

        if (section.key === 'brand_story') {
          return (
            <section key={section.id} className="border-t border-white/10 bg-[#050505]">
              <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-stretch gap-8 px-4 py-16 sm:px-8 lg:grid-cols-12">
                <div className="lg:col-span-6 overflow-hidden border border-white/10 bg-[#08111C]">
                  <img
                    src={
                      section.desktopBannerUrl ||
                      '/src/assets/images/product_sweatshirt_teal_1796122700964.jpg'
                    }
                    alt="LOST IN CULTURE Craftsmanship"
                    referrerPolicy="no-referrer"
                    className="h-full min-h-[340px] w-full object-cover"
                  />
                </div>
                <div className="lg:col-span-6 flex flex-col justify-center space-y-5 lg:pl-6">
                  <p className="text-xs uppercase tracking-[0.22em] text-[#B51220]">
                    {section.subtitle || 'OUR MANIFESTO'}
                  </p>
                  <h2 className="font-display text-3xl font-bold tracking-wider text-white sm:text-4xl">
                    {section.title}
                  </h2>
                  <p className="text-base leading-relaxed text-[#C6C6C6]">
                    {section.description}
                  </p>
                  <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-5 text-xs">
                    <div>
                      <p className="font-mono text-lg font-bold text-white">280–500</p>
                      <p className="text-[#C6C6C6]/75">GSM Heavyweight Cotton</p>
                    </div>
                    <div>
                      <p className="font-mono text-lg font-bold text-white">PAN-INDIA</p>
                      <p className="text-[#C6C6C6]/75">Express Insured Dispatch</p>
                    </div>
                    <div>
                      <p className="font-mono text-lg font-bold text-white">SMALL BATCH</p>
                      <p className="text-[#C6C6C6]/75">Numbered Capsule Drops</p>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          );
        }

        if (section.key === 'newsletter') {
          return (
            <section key={section.id} className="border-t border-white/10 bg-[#08111C]/70">
              <div className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-8">
                <p className="text-xs uppercase tracking-[0.22em] text-[#C6C6C6]/75">
                  {section.subtitle}
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-wider text-white sm:text-3xl">
                  {section.title}
                </h2>
                <p className="mt-2 text-sm text-[#C6C6C6]">{section.description}</p>
                <form
                  onSubmit={handleNewsletterSubmit}
                  className="mx-auto mt-6 flex max-w-md flex-col gap-2 sm:flex-row"
                >
                  <input
                    type="email"
                    required
                    placeholder="Enter your email address"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    className="h-11 flex-1 border border-white/20 bg-[#050505] px-4 text-sm text-white placeholder-[#C6C6C6]/45 focus:border-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={newsletterSubmitting}
                    className="h-11 bg-[#B51220] px-6 text-xs font-bold uppercase tracking-[0.18em] text-white hover:bg-[#990e1a] disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {newsletterSubmitting ? 'Joining...' : section.ctaLabel || 'Subscribe'}
                  </button>
                </form>
                {newsletterMsg && (
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-emerald-400">
                    <Check className="h-3.5 w-3.5" />
                    <span>{newsletterMsg}</span>
                  </p>
                )}
              </div>
            </section>
          );
        }

        // Dynamic Product Strip sections (New Arrivals, Trending, Oversized, Graphic, Hoodies, Best Sellers, Limited Drops)
        const sectionProducts = getProductsForSection(section);
        if (sectionProducts.length === 0) return null;

        return (
          <section key={section.id} className="border-t border-white/10 bg-[#050505]">
            <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-[#C6C6C6]/70">
                    {section.subtitle}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-wider text-white sm:text-3xl">
                    {section.title}
                  </h2>
                  {section.description && (
                    <p className="mt-1.5 max-w-xl text-sm text-[#C6C6C6]/80">
                      {section.description}
                    </p>
                  )}
                </div>
                {section.ctaLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      const cfg = (section.config || {}) as Record<string, string>;
                      setActiveFilter(cfg.categorySlug || cfg.filter || 'all');
                      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C6C6C6] underline-offset-4 hover:text-white hover:underline whitespace-nowrap shrink-0"
                  >
                    {section.ctaLabel} →
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {sectionProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    isWishlisted={wishlist.includes(p.id)}
                    onToggleWishlist={onToggleWishlist}
                    onQuickView={(prod) => setSelectedProduct(prod)}
                    onOpenDetails={(prod) => setSelectedProduct(prod)}
                    onQuickAdd={handleQuickAdd}
                  />
                ))}
              </div>
            </div>
          </section>
        );
      })}

      {/* FOOTER */}
      <footer className="border-t border-white/10 bg-[#050505]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-10 px-4 py-14 sm:px-8 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <img
                src={logoUrl}
                alt={brandName}
                referrerPolicy="no-referrer"
                className="h-10 w-10 object-contain"
              />
              <div>
                <p className="font-display text-base font-bold tracking-[0.2em] text-white">
                  {brandName}
                </p>
                <p className="text-[11px] tracking-[0.18em] text-[#C6C6C6]/75">
                  {settings?.tagline || 'WEAR THE DIFFERENCE.'}
                </p>
              </div>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-[#C6C6C6]/80">
              {settings?.aboutUs}
            </p>
            <div className="space-y-1.5 text-xs text-[#C6C6C6]">
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5" />
                <span>WhatsApp Concierge: {whatsappDisplay}</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5" />
                <span>{settings?.contactEmail || 'concierge@lostinculture.in'}</span>
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5" />
                <span>{settings?.businessAddress}</span>
              </p>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs">
            <p className="font-display text-xs font-bold tracking-[0.18em] text-white">
              COLLECTIONS
            </p>
            <div className="flex flex-col gap-2 text-[#C6C6C6]/80">
              {categories.slice(0, 6).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setActiveFilter(c.slug);
                    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="text-left hover:text-white"
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-xs">
            <p className="font-display text-xs font-bold tracking-[0.18em] text-white">
              CLIENT SERVICES & POLICIES
            </p>
            <div className="flex flex-col gap-2 text-[#C6C6C6]/80">
              <button
                type="button"
                onClick={() => {
                  setTrackCode('');
                  setTrackOpen(true);
                }}
                className="text-left hover:text-white"
              >
                Track Order Status
              </button>
              <button
                type="button"
                onClick={() =>
                  setPolicyModal({
                    title: 'Shipping Policy',
                    body: shipping?.shippingPolicy || '',
                  })
                }
                className="text-left hover:text-white"
              >
                Shipping Policy
              </button>
              <button
                type="button"
                onClick={() =>
                  setPolicyModal({
                    title: 'Return & Exchange Policy',
                    body: shipping?.returnPolicy || '',
                  })
                }
                className="text-left hover:text-white"
              >
                Return & Exchange Policy
              </button>
              <button
                type="button"
                onClick={() =>
                  setPolicyModal({
                    title: 'Privacy Policy',
                    body: settings?.privacyPolicy || '',
                  })
                }
                className="text-left hover:text-white"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() =>
                  setPolicyModal({
                    title: 'Terms & Conditions',
                    body: settings?.termsConditions || '',
                  })
                }
                className="text-left hover:text-white"
              >
                Terms & Conditions
              </button>
              <button
                type="button"
                onClick={onNavigateAdmin}
                className="pt-2 text-left font-mono text-[11px] text-[#C6C6C6]/60 hover:text-white"
              >
                Admin Console (/admin) →
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 px-4 py-5 text-center text-[11px] text-[#C6C6C6]/60 sm:px-8">
          © {new Date().getFullYear()} {brandName}. All rights reserved.
        </div>
      </footer>

      {/* Policy Modal */}
      {policyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg border border-white/15 bg-[#050505] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-sm font-bold tracking-widest text-white">
                {policyModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="text-[#C6C6C6] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-[#C6C6C6]">{policyModal.body}</p>
          </div>
        </div>
      )}

      {/* Floating WhatsApp Support Button */}
      <a
        href={buildSupportWhatsAppUrl(whatsappNumber)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with LOST IN CULTURE on WhatsApp"
        className="fixed bottom-5 right-5 z-40 flex h-12 items-center gap-2.5 border border-white/20 bg-[#092C30] px-4 text-xs font-bold uppercase tracking-wider text-white shadow-xl transition-transform hover:scale-105 hover:bg-[#0c3f45]"
      >
        <MessageCircle className="h-4 w-4" />
        <span className="hidden sm:inline">WhatsApp Order Help</span>
      </a>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          allProducts={products}
          settings={settings}
          isWishlisted={wishlist.includes(selectedProduct.id)}
          onToggleWishlist={onToggleWishlist}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleAddFromDetail}
          onSelectProduct={(p) => setSelectedProduct(p)}
          onReviewSubmitted={onRefreshStorefront}
        />
      )}

      {/* Shopping Bag & Checkout Drawer */}
      <CartCheckoutDrawer
        isOpen={cartOpen}
        initialStep={cartInitialStep}
        items={cart}
        settings={settings}
        shipping={shipping}
        onClose={() => setCartOpen(false)}
        onUpdateQty={onUpdateCartQty}
        onRemoveItem={onRemoveCartItem}
        onClearCart={onClearCart}
        onOrderCreated={onRefreshStorefront}
        onOpenTrackOrder={(code) => {
          setTrackCode(code);
          setTrackOpen(true);
        }}
      />

      {/* Order Tracking Modal */}
      <OrderTrackModal
        isOpen={trackOpen}
        initialOrderCode={trackCode}
        onClose={() => setTrackOpen(false)}
      />
    </div>
  );
};
