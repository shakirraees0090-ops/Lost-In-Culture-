import React from 'react';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { Product } from '../types';
import { formatINR } from '../utils/format';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onToggleWishlist: (productId: number) => void;
  onQuickView: (product: Product) => void;
  onOpenDetails: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isWishlisted,
  onToggleWishlist,
  onQuickView,
  onOpenDetails,
  onQuickAdd,
}) => {
  const primaryImage = product.images[0]?.url || '';
  const secondaryImage = product.images[1]?.url || '';
  const totalStock = product.variants.reduce((acc, v) => acc + v.stockQty, 0);
  const availableSizes = Array.from(
    new Set(product.variants.filter((v) => v.stockQty > 0).map((v) => v.size))
  );

  return (
    <article className="group flex flex-col border border-white/10 bg-[#08111C]/60 transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/25">
      {/* Image Container */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#050505]">
        {primaryImage ? (
          <>
            <img
              src={primaryImage}
              alt={product.name}
              referrerPolicy="no-referrer"
              onClick={() => onOpenDetails(product)}
              className={`h-full w-full cursor-pointer object-cover transition-all duration-500 ${
                secondaryImage
                  ? 'group-hover:opacity-0 group-hover:scale-105'
                  : 'group-hover:scale-105'
              }`}
            />
            {secondaryImage && (
              <img
                src={secondaryImage}
                alt={`${product.name} alternate view`}
                referrerPolicy="no-referrer"
                onClick={() => onOpenDetails(product)}
                className="absolute inset-0 h-full w-full cursor-pointer object-cover opacity-0 transition-all duration-500 group-hover:opacity-100 group-hover:scale-105"
              />
            )}
          </>
        ) : (
          <div
            onClick={() => onOpenDetails(product)}
            className="flex h-full w-full cursor-pointer items-center justify-center bg-gradient-to-br from-[#08111C] to-[#050505] p-6 text-center"
          >
            <span className="font-display text-sm tracking-widest text-[#C6C6C6]">
              {product.name}
            </span>
          </div>
        )}

        {/* Single subtle discount / drop label */}
        {totalStock === 0 ? (
          <span className="absolute left-3 top-3 bg-[#050505]/90 px-2.5 py-1 font-mono text-[11px] font-medium tracking-wider text-[#C6C6C6]">
            SOLD OUT
          </span>
        ) : product.discountPercent > 0 ? (
          <span className="absolute left-3 top-3 bg-[#B51220] px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-white tabular-nums">
            -{product.discountPercent}%
          </span>
        ) : product.isLimitedDrop ? (
          <span className="absolute left-3 top-3 bg-[#092C30] px-2.5 py-1 font-mono text-[11px] font-medium tracking-wider text-white">
            LIMITED DROP
          </span>
        ) : null}

        {/* Hover Quick Actions */}
        <div className="absolute right-3 top-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            className={`flex h-9 w-9 items-center justify-center border transition-colors ${
              isWishlisted
                ? 'border-[#B51220] bg-[#B51220] text-white'
                : 'border-white/15 bg-[#050505]/80 text-[#C6C6C6] hover:text-white'
            }`}
          >
            <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onQuickView(product)}
            aria-label="Quick view"
            className="flex h-9 w-9 items-center justify-center border border-white/15 bg-[#050505]/80 text-[#C6C6C6] transition-colors hover:text-white"
          >
            <Eye className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Product Body */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#C6C6C6]/75">
            <span>{product.categoryName || 'Streetwear'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{product.sku}</span>
          </div>

          <button
            type="button"
            onClick={() => onOpenDetails(product)}
            className="mt-1.5 text-left text-base font-semibold leading-snug text-white transition-colors hover:text-[#C6C6C6]"
          >
            {product.name}
          </button>

          {/* Clean unboxed size availability */}
          <div className="mt-2.5 flex items-center gap-2 text-[11px] font-mono text-[#C6C6C6]/70">
            <span>Sizes:</span>
            {availableSizes.length > 0 ? (
              <span className="text-[#C6C6C6]">{availableSizes.join(' · ')}</span>
            ) : (
              <span className="text-[#B51220]">Out of stock</span>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3.5">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="font-mono text-base font-semibold text-white">
              {formatINR(product.sellingPrice)}
            </span>
            {product.originalPrice > product.sellingPrice && (
              <span className="font-mono text-xs text-[#C6C6C6]/50 line-through">
                {formatINR(product.originalPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={totalStock === 0}
            onClick={() => onQuickAdd(product)}
            className="flex items-center gap-1.5 border border-white/20 bg-white/5 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-white transition-colors hover:border-[#B51220] hover:bg-[#B51220] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>{totalStock === 0 ? 'Sold Out' : 'Add to Bag'}</span>
          </button>
        </div>
      </div>
    </article>
  );
};
