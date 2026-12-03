import React, { useState } from 'react';
import {
  Heart,
  Menu,
  PackageSearch,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { WebsiteSettings } from '../types';

interface NavbarProps {
  settings: WebsiteSettings | null;
  cartCount: number;
  wishlistCount: number;
  activeNav: string;
  onSelectFilter: (filterKey: string) => void;
  onOpenSearch: () => void;
  onOpenTrackOrder: () => void;
  onOpenWishlist: () => void;
  onOpenCart: () => void;
  onNavigateAdmin: () => void;
}

const PRIMARY_NAV = [
  { key: 'all', label: 'Home' },
  { key: 'new_arrival', label: 'New Arrivals' },
  { key: 'oversized-t-shirts', label: 'Oversized' },
  { key: 'hoodies', label: 'Hoodies' },
  { key: 'accessories', label: 'Accessories' },
];

const DRAWER_CATEGORIES = [
  { key: 'all', label: 'Home' },
  { key: 'new_arrival', label: 'New Arrivals' },
  { key: 'men', label: 'Men' },
  { key: 'women', label: 'Women' },
  { key: 'regular-t-shirts', label: 'T-Shirts' },
  { key: 'oversized-t-shirts', label: 'Oversized T-Shirts' },
  { key: 'graphic-t-shirts', label: 'Graphic T-Shirts' },
  { key: 'hoodies', label: 'Hoodies' },
  { key: 'sweatshirts', label: 'Sweatshirts' },
  { key: 'accessories', label: 'Accessories' },
  { key: 'sale', label: 'Sale' },
];

export const Navbar: React.FC<NavbarProps> = ({
  settings,
  cartCount,
  wishlistCount,
  activeNav,
  onSelectFilter,
  onOpenSearch,
  onOpenTrackOrder,
  onOpenWishlist,
  onOpenCart,
  onNavigateAdmin,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const brandName = settings?.brandName || 'LOST IN CULTURE';
  const logoUrl =
    settings?.logoUrl || '/assets/aistudio/Lost_in_Culture_Gothic_Streetwear_Emblem_e3a9c5ca.png';

  const handleNavClick = (key: string) => {
    onSelectFilter(key);
    setMobileOpen(false);
    const catalogEl = document.getElementById(key === 'all' ? 'hero' : 'catalog');
    if (catalogEl) {
      catalogEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#050505]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3.5 sm:px-8">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center border border-white/10 text-[#C6C6C6] transition-colors hover:border-white/30 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <a
              href="#hero"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('all');
              }}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
            >
              <img
                src={logoUrl}
                alt={brandName}
                referrerPolicy="no-referrer"
                className="h-8 w-8 object-contain"
              />
              <span className="font-display text-base font-bold tracking-[0.18em] text-white sm:text-lg">
                {brandName}
              </span>
            </a>
          </div>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-7 text-xs font-medium tracking-[0.12em] uppercase text-[#C6C6C6]">
            {PRIMARY_NAV.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavClick(item.key)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                  activeNav === item.key ? 'text-white' : ''
                }`}
              >
                {item.label}
                {activeNav === item.key && (
                  <span className="absolute inset-x-0 -bottom-1 h-px bg-[#B51220]" />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Functional Storefront Controls */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search products"
              className="flex h-10 w-10 items-center justify-center text-[#C6C6C6] transition-colors hover:text-white"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenTrackOrder}
              aria-label="Track order or account"
              title="Track Order"
              className="flex h-10 w-10 items-center justify-center text-[#C6C6C6] transition-colors hover:text-white"
            >
              <PackageSearch className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenWishlist}
              aria-label="Wishlist"
              className="relative flex h-10 w-10 items-center justify-center text-[#C6C6C6] transition-colors hover:text-white"
            >
              <Heart className="h-4 w-4" />
              {wishlistCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center bg-[#B51220] px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                  {wishlistCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenCart}
              className="relative flex h-10 items-center gap-2 border border-white/15 bg-[#08111C] px-3.5 text-xs font-semibold tracking-wider text-white transition-colors hover:border-[#C6C6C6] whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">BAG</span>
              <span className="font-mono text-xs text-[#C6C6C6] tabular-nums">
                ({cartCount})
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Full Category Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col justify-between border-r border-white/10 bg-[#050505] p-6 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <span className="font-display text-sm font-bold tracking-[0.18em] text-white">
                  {brandName}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="flex h-9 w-9 items-center justify-center text-[#C6C6C6] hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-6 flex flex-col gap-1">
                {DRAWER_CATEGORIES.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavClick(item.key)}
                    className={`flex items-center justify-between px-3 py-3 text-left text-sm tracking-wide transition-colors ${
                      activeNav === item.key
                        ? 'bg-[#08111C] text-white font-semibold'
                        : 'text-[#C6C6C6] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.key === 'sale' && (
                      <span className="font-mono text-[11px] text-[#B51220]">ARCHIVE</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8 space-y-2 border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenTrackOrder();
                }}
                className="w-full border border-white/15 py-2.5 text-xs font-semibold tracking-widest uppercase text-white hover:border-white/40"
              >
                Track Your Order
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onNavigateAdmin();
                }}
                className="w-full py-2 text-xs text-[#C6C6C6]/70 hover:text-white"
              >
                Admin Console
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
