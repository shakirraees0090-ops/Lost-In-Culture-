import { useCallback, useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import {
  CartItem,
  Category,
  HomepageSection,
  Product,
  ShippingSettings,
  WebsiteSettings,
} from './types';
import { Storefront } from './components/Storefront';
import { AdminAuth, AdminUserSession } from './components/admin/AdminAuth';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { auth } from './lib/firebase';

export default function App() {
  const [route, setRoute] = useState<'storefront' | 'admin'>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'storefront'
  );

  // Storefront data loaded from PostgreSQL
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);
  const [shipping, setShipping] = useState<ShippingSettings | null>(null);
  const [sections, setSections] = useState<HomepageSection[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  // Cart & wishlist state (non-sensitive convenience state)
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('lic_bag');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [wishlist, setWishlist] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('lic_wishlist');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Admin auth token held strictly in memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminSession, setAdminSession] = useState<AdminUserSession | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('lic_bag', JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('lic_wishlist', JSON.stringify(wishlist));
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlist]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname.startsWith('/admin') ? 'admin' : 'storefront');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (target: 'storefront' | 'admin') => {
    const targetPath = target === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const fetchStorefront = useCallback(async () => {
    try {
      setLoadError('');
      const res = await fetch('/api/storefront');
      if (!res.ok) throw new Error(`Failed to load storefront (HTTP ${res.status})`);
      const data = await res.json();
      setSettings(data.websiteSettings);
      setShipping(data.shippingSettings);
      setSections(data.homepageSections || []);
      setCategories(data.categories || []);
      setProducts(data.products || []);

      if (data.websiteSettings?.seoTitle) {
        document.title = data.websiteSettings.seoTitle;
      }
    } catch (err) {
      console.error('Storefront catalog fetch failed:', err);
      const detail = err instanceof Error && err.message ? err.message : '';
      setLoadError(
        detail
          ? `Unable to reach storefront catalog. Please refresh. (${detail})`
          : 'Unable to reach storefront catalog. Please refresh.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStorefront();
  }, [fetchStorefront]);

  const handleToggleWishlist = (productId: number) => {
    setWishlist((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleAddToCart = (item: CartItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.variantId === item.variantId);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          quantity: Math.min(item.maxStock, copy[idx].quantity + item.quantity),
        };
        return copy;
      }
      return [...prev, item];
    });
  };

  const handleUpdateCartQty = (variantId: number, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.variantId !== variantId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.variantId === variantId
          ? { ...i, quantity: Math.min(i.maxStock, qty) }
          : i
      )
    );
  };

  const handleRemoveCartItem = (variantId: number) => {
    setCart((prev) => prev.filter((i) => i.variantId !== variantId));
  };

  const handleLogout = async () => {
    setAdminToken(null);
    setAdminSession(null);
    try {
      await signOut(auth);
    } catch {
      // Ignore if signed in via password session
    }
    navigate('storefront');
  };

  if (route === 'admin') {
    if (!adminToken || !adminSession) {
      return (
        <AdminAuth
          onAuthenticated={(tok, adm) => {
            setAdminToken(tok);
            setAdminSession(adm);
          }}
          onBackToStore={() => navigate('storefront')}
        />
      );
    }
    return (
      <AdminDashboard
        token={adminToken}
        admin={adminSession}
        onLogout={handleLogout}
        onBackToStore={() => navigate('storefront')}
        onStorefrontChanged={fetchStorefront}
      />
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050505] text-white">
        <img
          src="/assets/aistudio/Lost_in_Culture_Gothic_Streetwear_Emblem_e3a9c5ca.png"
          alt="LOST IN CULTURE"
          className="h-20 w-20 animate-pulse object-contain"
        />
        <p className="mt-4 font-display text-sm tracking-[0.26em] text-[#C6C6C6]">
          LOST IN CULTURE
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050505] p-6 text-center text-white">
        <p className="text-sm text-[#C6C6C6]">{loadError}</p>
        <button
          type="button"
          onClick={fetchStorefront}
          className="mt-4 bg-[#B51220] px-5 py-2.5 text-xs font-bold uppercase tracking-widest text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <Storefront
      settings={settings}
      shipping={shipping}
      sections={sections}
      categories={categories}
      products={products}
      cart={cart}
      wishlist={wishlist}
      onToggleWishlist={handleToggleWishlist}
      onAddToCart={handleAddToCart}
      onUpdateCartQty={handleUpdateCartQty}
      onRemoveCartItem={handleRemoveCartItem}
      onClearCart={() => setCart([])}
      onRefreshStorefront={fetchStorefront}
      onNavigateAdmin={() => navigate('admin')}
    />
  );
}
