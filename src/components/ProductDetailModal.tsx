import React, { useMemo, useState } from 'react';
import {
  Check,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import { CartItem, Product, WebsiteSettings } from '../types';
import {
  buildProductWhatsAppMessage,
  buildProductWhatsAppUrl,
  formatINR,
  formatShortDate,
} from '../utils/format';

interface ProductDetailModalProps {
  product: Product;
  allProducts: Product[];
  settings: WebsiteSettings | null;
  isWishlisted: boolean;
  onToggleWishlist: (productId: number) => void;
  onClose: () => void;
  onAddToCart: (item: CartItem, openCheckout?: boolean) => void;
  onSelectProduct: (product: Product) => void;
  onReviewSubmitted: () => void;
}

const ORDERED_SIZES = ['S', 'M', 'L', 'XL', 'XXL', 'ONE SIZE'];

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  allProducts,
  settings,
  isWishlisted,
  onToggleWishlist,
  onClose,
  onAddToCart,
  onSelectProduct,
  onReviewSubmitted,
}) => {
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

  const colors = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of product.variants) {
      if (!map.has(v.colorName)) map.set(v.colorName, v.colorHex);
    }
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [product]);

  const [selectedColor, setSelectedColor] = useState(
    colors[0]?.name || 'Obsidian Black'
  );

  const variantsForColor = useMemo(() => {
    return product.variants
      .filter((v) => v.colorName === selectedColor)
      .sort(
        (a, b) => ORDERED_SIZES.indexOf(a.size) - ORDERED_SIZES.indexOf(b.size)
      );
  }, [product, selectedColor]);

  const firstInStock =
    variantsForColor.find((v) => v.stockQty > 0) || variantsForColor[0];
  const [selectedSize, setSelectedSize] = useState(firstInStock?.size || 'L');
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'details' | 'fabric' | 'wash' | 'delivery'>('details');
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);

  // Review form state
  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revMsg, setRevMsg] = useState('');

  const activeVariant =
    variantsForColor.find((v) => v.size === selectedSize) || variantsForColor[0];
  const maxStock = activeVariant?.stockQty || 0;

  const relatedProducts = useMemo(() => {
    return allProducts
      .filter((p) => p.id !== product.id && (p.categoryId === product.categoryId || p.isFeatured))
      .slice(0, 4);
  }, [allProducts, product]);

  const handleColorSwitch = (colorName: string) => {
    setSelectedColor(colorName);
    const nextVars = product.variants.filter((v) => v.colorName === colorName);
    const inStock = nextVars.find((v) => v.stockQty > 0) || nextVars[0];
    if (inStock) setSelectedSize(inStock.size);
    setQuantity(1);
  };

  const buildCartPayload = (): CartItem | null => {
    if (!activeVariant || activeVariant.stockQty <= 0) return null;
    return {
      productId: product.id,
      variantId: activeVariant.id,
      name: product.name,
      sku: product.sku,
      slug: product.slug,
      size: activeVariant.size,
      colorName: activeVariant.colorName,
      colorHex: activeVariant.colorHex,
      unitPrice: product.sellingPrice,
      originalPrice: product.originalPrice,
      quantity: Math.min(quantity, activeVariant.stockQty),
      imageUrl: product.images[0]?.url || '',
      maxStock: activeVariant.stockQty,
    };
  };

  const handleAddToBag = () => {
    const item = buildCartPayload();
    if (!item) return;
    onAddToCart(item, false);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleBuyNow = () => {
    const item = buildCartPayload();
    if (!item) return;
    onAddToCart(item, true);
    onClose();
  };

  const handleWhatsAppProductInquiry = async () => {
    const productUrl = `${window.location.origin}/?product=${encodeURIComponent(product.slug)}`;
    const waNumber = settings?.whatsappNumber || '919324623604';
    const messagePreview = buildProductWhatsAppMessage({
      product,
      size: activeVariant?.size || selectedSize,
      colorName: selectedColor,
      quantity,
      productUrl,
    });
    const url = buildProductWhatsAppUrl({
      whatsappNumber: waNumber,
      product,
      size: activeVariant?.size || selectedSize,
      colorName: selectedColor,
      quantity,
      productUrl,
    });

    // Log inquiry non-blocking
    fetch('/api/whatsapp/inquiry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: product.id,
        messagePreview,
        inquiryType: 'product_inquiry',
      }),
    }).catch(() => {});

    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revName.trim() || !revComment.trim()) return;
    setRevSubmitting(true);
    setRevMsg('');
    try {
      const res = await fetch(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName: revName,
          rating: revRating,
          title: revTitle,
          comment: revComment,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setRevMsg(d.error || 'Could not submit review.');
      } else {
        setRevName('');
        setRevTitle('');
        setRevComment('');
        setRevMsg('Thank you — your review is now live.');
        onReviewSubmitted();
      }
    } catch {
      setRevMsg('Network error submitting review.');
    } finally {
      setRevSubmitting(false);
    }
  };

  const mainImage = product.images[selectedImageIdx]?.url || product.images[0]?.url || '';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/88 backdrop-blur-md">
      <div className="mx-auto min-h-screen max-w-6xl bg-[#050505] border-x border-white/10">
        {/* Top Modal Bar */}
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-[#050505]/95 px-4 py-3.5 sm:px-8">
          <div className="flex items-center gap-2 text-xs font-mono text-[#C6C6C6]">
            <span>{product.categoryName || 'COLLECTION'}</span>
            <span>/</span>
            <span className="text-white">{product.sku}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              className={`flex h-9 items-center gap-1.5 border px-3 text-xs transition-colors ${
                isWishlisted
                  ? 'border-[#B51220] bg-[#B51220] text-white'
                  : 'border-white/15 text-[#C6C6C6] hover:text-white'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
              <span className="hidden sm:inline">{isWishlisted ? 'Saved' : 'Wishlist'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="flex h-9 w-9 items-center justify-center border border-white/15 text-[#C6C6C6] hover:border-white/40 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main 2-Column Purchase Layout */}
        <div className="grid grid-cols-1 gap-8 p-4 sm:p-8 lg:grid-cols-12">
          {/* Left: Gallery with interactive zoom */}
          <div className="lg:col-span-7 space-y-3">
            <div
              className="relative aspect-[4/3] w-full overflow-hidden border border-white/10 bg-[#08111C] cursor-crosshair"
              onMouseEnter={() => setZoomActive(true)}
              onMouseLeave={() => setZoomActive(false)}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 100;
                const y = ((e.clientY - rect.top) / rect.height) * 100;
                setZoomOrigin({ x, y });
              }}
            >
              {mainImage ? (
                <img
                  src={mainImage}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  style={
                    zoomActive
                      ? {
                          transform: 'scale(1.65)',
                          transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                        }
                      : undefined
                  }
                  className="h-full w-full object-cover transition-transform duration-200"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-[#C6C6C6]">
                  {product.name}
                </div>
              )}
              <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 bg-black/75 px-2.5 py-1 text-[11px] font-mono text-[#C6C6C6]">
                <ZoomIn className="h-3.5 w-3.5" />
                <span>Hover to zoom</span>
              </div>
            </div>

            {product.images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {product.images.map((img, idx) => (
                  <button
                    key={img.id || idx}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`aspect-[4/3] overflow-hidden border transition-colors ${
                      selectedImageIdx === idx
                        ? 'border-[#B51220]'
                        : 'border-white/10 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.alt || product.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div>
                <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#C6C6C6]/80">
                  <span>{product.categoryName || 'Streetwear'}</span>
                  <span>·</span>
                  <span className="font-mono">{product.sku}</span>
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-wide text-white sm:text-3xl">
                  {product.name}
                </h2>
              </div>

              {/* Pricing */}
              <div className="flex flex-wrap items-baseline gap-3 border-y border-white/10 py-4 tabular-nums">
                <span className="font-mono text-2xl font-bold text-white">
                  {formatINR(product.sellingPrice)}
                </span>
                {product.originalPrice > product.sellingPrice && (
                  <>
                    <span className="font-mono text-sm text-[#C6C6C6]/55 line-through">
                      MRP {formatINR(product.originalPrice)}
                    </span>
                    <span className="bg-[#B51220] px-2 py-0.5 font-mono text-xs font-semibold text-white">
                      SAVE {product.discountPercent}%
                    </span>
                  </>
                )}
                <span className="ml-auto text-[11px] text-[#C6C6C6]/70">
                  Inclusive of all taxes
                </span>
              </div>

              {/* Colour Selector */}
              <div>
                <div className="flex items-center justify-between text-xs uppercase tracking-widest text-[#C6C6C6]">
                  <span>Colour</span>
                  <span className="font-medium text-white">{selectedColor}</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2.5">
                  {colors.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => handleColorSwitch(c.name)}
                      className={`flex items-center gap-2 border px-3 py-2 text-xs transition-colors ${
                        selectedColor === c.name
                          ? 'border-white bg-[#08111C] text-white'
                          : 'border-white/15 text-[#C6C6C6] hover:border-white/40'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 border border-white/30"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Size Selector */}
              <div>
                <div className="flex items-center justify-between text-xs uppercase tracking-widest text-[#C6C6C6]">
                  <span>
                    Size ·{' '}
                    <span className="font-mono text-white">
                      {maxStock > 0 ? `${maxStock} in stock` : 'Out of stock'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSizeGuide(!showSizeGuide)}
                    className="flex items-center gap-1 text-xs text-[#C6C6C6] underline-offset-4 hover:text-white hover:underline"
                  >
                    <Ruler className="h-3.5 w-3.5" />
                    <span>Size Guide</span>
                  </button>
                </div>
                <div className="mt-2.5 grid grid-cols-5 gap-2">
                  {variantsForColor.map((v) => {
                    const out = v.stockQty <= 0;
                    const active = selectedSize === v.size;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={out}
                        onClick={() => {
                          setSelectedSize(v.size);
                          setQuantity(1);
                        }}
                        className={`relative border py-2.5 font-mono text-xs font-semibold transition-colors ${
                          active
                            ? 'border-white bg-white text-[#050505]'
                            : out
                            ? 'border-white/5 bg-white/[0.02] text-[#C6C6C6]/30 line-through cursor-not-allowed'
                            : 'border-white/15 text-white hover:border-white/50'
                        }`}
                      >
                        {v.size}
                      </button>
                    );
                  })}
                </div>

                {showSizeGuide && (
                  <div className="mt-3 border border-white/15 bg-[#08111C] p-3.5 text-xs text-[#C6C6C6]">
                    <div className="mb-2 flex items-center justify-between font-semibold text-white">
                      <span>Oversized & Streetwear Fit Chart (Inches)</span>
                      <button type="button" onClick={() => setShowSizeGuide(false)}>
                        Close
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-2 border-b border-white/10 pb-1 font-mono text-[11px] text-white/80">
                      <span>Size</span>
                      <span>Chest</span>
                      <span>Length</span>
                      <span>Shoulder</span>
                    </div>
                    {[
                      ['S', '42"', '27.5"', '20.5"'],
                      ['M', '44"', '28.5"', '21.5"'],
                      ['L', '46"', '29.5"', '22.5"'],
                      ['XL', '48"', '30.5"', '23.5"'],
                      ['XXL', '50"', '31.5"', '24.5"'],
                    ].map(([s, c, l, sh]) => (
                      <div
                        key={s}
                        className="grid grid-cols-4 gap-2 py-1 font-mono text-[11px] tabular-nums"
                      >
                        <span className="text-white">{s}</span>
                        <span>{c}</span>
                        <span>{l}</span>
                        <span>{sh}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Quantity & Action CTAs */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-3">
                  <div className="flex items-center border border-white/15 bg-[#08111C]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="flex h-11 w-10 items-center justify-center text-[#C6C6C6] hover:text-white"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-10 text-center font-mono text-sm font-semibold text-white tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) => Math.min(Math.max(1, maxStock), q + 1))
                      }
                      aria-label="Increase quantity"
                      className="flex h-11 w-10 items-center justify-center text-[#C6C6C6] hover:text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={maxStock <= 0}
                    onClick={handleAddToBag}
                    className="flex h-11 flex-1 items-center justify-center gap-2 border border-white bg-white px-5 text-xs font-bold uppercase tracking-[0.16em] text-[#050505] transition-colors hover:bg-[#C6C6C6] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {addedFeedback ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>ADDED TO BAG</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-4 w-4" />
                        <span>{maxStock <= 0 ? 'OUT OF STOCK' : 'ADD TO BAG'}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={maxStock <= 0}
                    onClick={handleBuyNow}
                    className="flex h-11 items-center justify-center bg-[#B51220] px-4 text-xs font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#990e1a] disabled:opacity-40"
                  >
                    BUY NOW
                  </button>

                  <button
                    type="button"
                    onClick={handleWhatsAppProductInquiry}
                    className="flex h-11 items-center justify-center gap-2 border border-[#092C30] bg-[#092C30]/70 px-4 text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#092C30]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>ORDER ON WHATSAPP</span>
                  </button>
                </div>
              </div>

              {/* Information Tabs */}
              <div className="border-t border-white/10 pt-4">
                <div className="flex gap-4 border-b border-white/10 pb-2 text-xs font-semibold uppercase tracking-wider">
                  {(
                    [
                      ['details', 'Description'],
                      ['fabric', 'Fabric'],
                      ['wash', 'Wash Care'],
                      ['delivery', 'Delivery'],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setActiveTab(k)}
                      className={`pb-1 transition-colors ${
                        activeTab === k
                          ? 'border-b border-[#B51220] text-white'
                          : 'text-[#C6C6C6]/70 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="pt-3 text-sm leading-relaxed text-[#C6C6C6]">
                  {activeTab === 'details' && (
                    <div className="space-y-3">
                      <p>{product.description}</p>
                      {Object.keys(product.specifications || {}).length > 0 && (
                        <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-xs">
                          {Object.entries(product.specifications).map(([k, v]) => (
                            <div key={k}>
                              <span className="text-[#C6C6C6]/60">{k}: </span>
                              <span className="text-white">{v}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {activeTab === 'fabric' && <p>{product.fabricInfo}</p>}
                  {activeTab === 'wash' && <p>{product.washCare}</p>}
                  {activeTab === 'delivery' && (
                    <div className="space-y-2">
                      <p className="flex items-center gap-2 text-white">
                        <Truck className="h-4 w-4 text-[#C6C6C6]" />
                        <span>{product.deliveryInfo}</span>
                      </p>
                      <p className="flex items-center gap-2 text-xs text-[#C6C6C6]/80">
                        <ShieldCheck className="h-4 w-4" />
                        <span>7-day size exchange · Direct WhatsApp support</span>
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Customer Reviews & Write Review */}
        <div className="border-t border-white/10 p-4 sm:p-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              <h3 className="font-display text-lg font-bold tracking-wider text-white">
                CUSTOMER REVIEWS ({product.reviews.length})
              </h3>
              {product.reviews.length === 0 ? (
                <p className="text-sm text-[#C6C6C6]/70">
                  No reviews yet. Be the first to review this piece.
                </p>
              ) : (
                <div className="space-y-3">
                  {product.reviews.map((r) => (
                    <div
                      key={r.id}
                      className="border border-white/10 bg-[#08111C]/50 p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white">
                            {r.authorName}
                          </span>
                          {r.isVerifiedPurchase && (
                            <span className="font-mono text-[10px] uppercase tracking-wider text-[#C6C6C6]/80">
                              · Verified Buyer
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[11px] text-[#C6C6C6]/60">
                          {formatShortDate(r.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-[#B51220]">
                        {Array.from({ length: r.rating }).map((_, idx) => (
                          <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </div>
                      {r.title && (
                        <p className="text-sm font-medium text-white">{r.title}</p>
                      )}
                      <p className="text-sm text-[#C6C6C6]">{r.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={handleReviewSubmit}
              className="lg:col-span-5 border border-white/10 bg-[#08111C]/40 p-5 space-y-3"
            >
              <h4 className="font-display text-sm font-bold tracking-wider text-white">
                WRITE A REVIEW
              </h4>
              <input
                type="text"
                required
                placeholder="Your Name"
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                className="w-full border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white placeholder-[#C6C6C6]/40 focus:border-white focus:outline-none"
              />
              <div className="flex items-center gap-2 text-xs text-[#C6C6C6]">
                <span>Rating:</span>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRevRating(n)}
                    className={`p-1 ${n <= revRating ? 'text-[#B51220]' : 'text-white/20'}`}
                  >
                    <Star className="h-4 w-4 fill-current" />
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder="Headline (optional)"
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                className="w-full border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white placeholder-[#C6C6C6]/40 focus:border-white focus:outline-none"
              />
              <textarea
                required
                rows={3}
                placeholder="Share fit, fabric weight, and finish details..."
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                className="w-full border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white placeholder-[#C6C6C6]/40 focus:border-white focus:outline-none"
              />
              {revMsg && <p className="text-xs text-[#C6C6C6]">{revMsg}</p>}
              <button
                type="submit"
                disabled={revSubmitting}
                className="w-full bg-white py-2.5 text-xs font-bold uppercase tracking-widest text-[#050505] hover:bg-[#C6C6C6] disabled:opacity-50"
              >
                {revSubmitting ? 'Submitting...' : 'Post Review'}
              </button>
            </form>
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <div className="border-t border-white/10 p-4 sm:p-8">
            <h3 className="mb-5 font-display text-lg font-bold tracking-wider text-white">
              COMPLETE THE FIT
            </h3>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {relatedProducts.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => {
                    onSelectProduct(rel);
                    setSelectedImageIdx(0);
                  }}
                  className="group border border-white/10 bg-[#08111C]/40 text-left transition-colors hover:border-white/30"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-[#050505]">
                    {rel.images[0]?.url && (
                      <img
                        src={rel.images[0].url}
                        alt={rel.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                  </div>
                  <div className="p-3">
                    <p className="truncate text-xs font-semibold text-white">{rel.name}</p>
                    <p className="mt-1 font-mono text-xs text-[#C6C6C6] tabular-nums">
                      {formatINR(rel.sellingPrice)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
