import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Boxes,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FolderTree,
  Globe,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Package,
  Plus,
  Printer,
  QrCode,
  Search,
  ShoppingBag,
  Star,
  TicketPercent,
  Trash2,
  Truck,
  Upload,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  Category,
  HomepageSection,
  OrderRecord,
  Product,
  ShippingSettings,
  WebsiteSettings,
} from '../../types';
import { fileToResizedDataUrl, formatDateTime, formatINR } from '../../utils/format';
import { AdminUserSession } from './AdminAuth';
import { AdminProductEditor } from './AdminProductEditor';
import {
  AdminAccountRow,
  AdminUsersPanel,
  CategoriesPanel,
  CouponRow,
  CouponsPanel,
  downloadCsv,
  HomepageEditorPanel,
  InventoryLogRow,
  InventoryPanel,
  InventoryVariantRow,
  NewsletterExportHeader,
  ShippingSettingsPanel,
  WebsiteSettingsPanel,
} from './AdminOperationsPanels';

interface AdminDashboardProps {
  token: string;
  admin: AdminUserSession;
  onLogout: () => void;
  onBackToStore: () => void;
  onStorefrontChanged: () => void;
}

type AdminTab =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'inventory'
  | 'orders'
  | 'whatsapp'
  | 'payments'
  | 'customers'
  | 'coupons'
  | 'reviews'
  | 'homepage'
  | 'shipping'
  | 'analytics'
  | 'newsletter'
  | 'settings'
  | 'users';

const SIDEBAR_ITEMS: Array<{ key: AdminTab; label: string; icon: React.FC<{ className?: string }> }> = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'products', label: 'Products', icon: ShoppingBag },
  { key: 'categories', label: 'Categories', icon: FolderTree },
  { key: 'inventory', label: 'Inventory', icon: Boxes },
  { key: 'orders', label: 'Orders', icon: Package },
  { key: 'whatsapp', label: 'WhatsApp Inquiries', icon: MessageCircle },
  { key: 'payments', label: 'Payments', icon: CreditCard },
  { key: 'customers', label: 'Customers', icon: Users },
  { key: 'coupons', label: 'Coupons', icon: TicketPercent },
  { key: 'reviews', label: 'Reviews', icon: Star },
  { key: 'homepage', label: 'Homepage Editor', icon: LayoutTemplate },
  { key: 'shipping', label: 'Shipping Settings', icon: Truck },
  { key: 'analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'newsletter', label: 'Newsletter', icon: Mail },
  { key: 'settings', label: 'Website Settings', icon: Globe },
  { key: 'users', label: 'Admin Users', icon: UserCog },
];

const ORDER_STATUSES = [
  'PENDING CONFIRMATION',
  'CONFIRMED',
  'PROCESSING',
  'PACKED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  token,
  admin,
  onLogout,
  onBackToStore,
  onStorefrontChanged,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Data states
  const [dashboardData, setDashboardData] = useState<{
    kpis: Record<string, number>;
    salesChart: Array<{ date: string; sales: number; orders: number }>;
    topProducts: Array<{ name: string; sku: string; qty: number; revenue: number }>;
    recentOrders: OrderRecord[];
    statusBreakdown: Record<string, number>;
  } | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [invVariants, setInvVariants] = useState<InventoryVariantRow[]>([]);
  const [invLogs, setInvLogs] = useState<InventoryLogRow[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [inquiries, setInquiries] = useState<
    Array<{
      id: number;
      orderId: number | null;
      customerName: string;
      customerPhone: string;
      messagePreview: string;
      inquiryType: string;
      status: string;
      createdAt: string;
    }>
  >([]);
  const [payments, setPayments] = useState<
    Array<{
      id: number;
      orderId: number;
      orderCode: string;
      customerName: string;
      customerPhone: string;
      amount: number;
      method: string;
      status: string;
      utrNumber: string;
      screenshotUrl: string;
      createdAt: string;
    }>
  >([]);
  const [customers, setCustomers] = useState<
    Array<{
      id: number;
      name: string;
      phone: string;
      email: string;
      totalSpent: number;
      ordersCount: number;
      addresses: Array<{ addressLine: string; city: string; state: string; pinCode: string }>;
      orders: OrderRecord[];
    }>
  >([]);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [reviews, setReviews] = useState<
    Array<{
      id: number;
      productName: string;
      authorName: string;
      rating: number;
      title: string;
      comment: string;
      isApproved: boolean;
      createdAt: string;
    }>
  >([]);
  const [homepageSections, setHomepageSections] = useState<HomepageSection[]>([]);
  const [shipping, setShipping] = useState<ShippingSettings | null>(null);
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);
  const [subscribers, setSubscribers] = useState<
    Array<{ id: number; email: string; createdAt: string }>
  >([]);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccountRow[]>([]);

  // Interactive modal states
  const [editingProduct, setEditingProduct] = useState<Product | null | undefined>(undefined);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [orderFilter, setOrderFilter] = useState('ALL');
  const [orderSearch, setOrderSearch] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<typeof customers[number] | null>(null);

  // Payment settings form
  const [paySettings, setPaySettings] = useState({
    upiEnabled: true,
    codEnabled: true,
    upiId: '',
    upiReceiverName: '',
    upiInstructions: '',
    upiQrUrl: '',
  });
  const [paySaveMsg, setPaySaveMsg] = useState('');

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const fetchTabData = useCallback(async () => {
    try {
      const [dashRes, setRes] = await Promise.all([
        fetch('/api/admin/dashboard', { headers: authHeaders }),
        fetch('/api/admin/settings', { headers: authHeaders }),
      ]);
      if (dashRes.ok) setDashboardData(await dashRes.json());
      if (setRes.ok) {
        const d = await setRes.json();
        setSettings(d.settings);
        if (d.settings) {
          setPaySettings({
            upiEnabled: d.settings.upiEnabled,
            codEnabled: d.settings.codEnabled,
            upiId: d.settings.upiId,
            upiReceiverName: d.settings.upiReceiverName,
            upiInstructions: d.settings.upiInstructions,
            upiQrUrl: d.settings.upiQrUrl,
          });
        }
      }

      if (activeTab === 'products' || activeTab === 'categories') {
        const [pRes, cRes] = await Promise.all([
          fetch('/api/admin/products', { headers: authHeaders }),
          fetch('/api/admin/categories', { headers: authHeaders }),
        ]);
        if (pRes.ok) setProducts((await pRes.json()).products);
        if (cRes.ok) setCategories((await cRes.json()).categories);
      } else if (activeTab === 'inventory') {
        const res = await fetch('/api/admin/inventory', { headers: authHeaders });
        if (res.ok) {
          const d = await res.json();
          setInvVariants(d.variants);
          setInvLogs(d.logs);
        }
      } else if (activeTab === 'orders') {
        const res = await fetch('/api/admin/orders', { headers: authHeaders });
        if (res.ok) {
          const d = await res.json();
          setOrders(d.orders);
          if (selectedOrder) {
            const updated = d.orders.find((o: OrderRecord) => o.id === selectedOrder.id);
            if (updated) setSelectedOrder(updated);
          }
        }
      } else if (activeTab === 'whatsapp') {
        const res = await fetch('/api/admin/whatsapp', { headers: authHeaders });
        if (res.ok) setInquiries((await res.json()).inquiries);
      } else if (activeTab === 'payments') {
        const res = await fetch('/api/admin/payments', { headers: authHeaders });
        if (res.ok) setPayments((await res.json()).payments);
      } else if (activeTab === 'customers') {
        const res = await fetch('/api/admin/customers', { headers: authHeaders });
        if (res.ok) setCustomers((await res.json()).customers);
      } else if (activeTab === 'coupons') {
        const res = await fetch('/api/admin/coupons', { headers: authHeaders });
        if (res.ok) setCoupons((await res.json()).coupons);
      } else if (activeTab === 'reviews') {
        const res = await fetch('/api/admin/reviews', { headers: authHeaders });
        if (res.ok) setReviews((await res.json()).reviews);
      } else if (activeTab === 'homepage') {
        const res = await fetch('/api/admin/homepage', { headers: authHeaders });
        if (res.ok) setHomepageSections((await res.json()).sections);
      } else if (activeTab === 'shipping') {
        const res = await fetch('/api/admin/shipping', { headers: authHeaders });
        if (res.ok) setShipping((await res.json()).shipping);
      } else if (activeTab === 'newsletter') {
        const res = await fetch('/api/admin/newsletter', { headers: authHeaders });
        if (res.ok) setSubscribers((await res.json()).subscribers);
      } else if (activeTab === 'users') {
        const res = await fetch('/api/admin/users', { headers: authHeaders });
        if (res.ok) setAdminAccounts((await res.json()).users);
      }
    } catch (err) {
      console.error('Admin fetch error:', err);
    }
  }, [activeTab, token]);

  useEffect(() => {
    fetchTabData();
  }, [fetchTabData]);

  const handleOrderPatch = async (orderId: number, patch: Record<string, unknown>) => {
    await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify(patch),
    });
    await fetchTabData();
    onStorefrontChanged();
  };

  const handleDownloadInvoice = (order: OrderRecord) => {
    const html = `<!doctype html><html><head><title>Invoice #${order.orderCode}</title>
      <style>body{font-family:sans-serif;padding:40px;color:#111}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border-bottom:1px solid #ddd;padding:8px;text-align:left}</style></head>
      <body><h1>LOST IN CULTURE — TAX INVOICE</h1>
      <p><strong>Order ID:</strong> #${order.orderCode}<br/><strong>Date:</strong> ${formatDateTime(order.createdAt)}<br/>
      <strong>Customer:</strong> ${order.customerName} (${order.customerPhone})<br/>
      <strong>Address:</strong> ${order.addressLine}, ${order.city}, ${order.state} - ${order.pinCode}</p>
      <table><thead><tr><th>Item</th><th>Variant</th><th>Qty</th><th>Total</th></tr></thead><tbody>
      ${(order.items || [])
        .map(
          (i) =>
            `<tr><td>${i.productName}</td><td>${i.size} / ${i.colorName}</td><td>${i.quantity}</td><td>₹${i.lineTotal}</td></tr>`
        )
        .join('')}
      </tbody></table>
      <h3>Subtotal: ₹${order.subtotal} | Discount: ₹${order.discountAmount} | Shipping: ₹${order.shippingFee}</h3>
      <h2>GRAND TOTAL: ₹${order.totalAmount}</h2>
      <p>Payment: ${order.paymentMethod} (${order.paymentStatus})</p></body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LOST_IN_CULTURE_Invoice_${order.orderCode}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSavePaymentSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ ...settings, ...paySettings }),
    });
    setPaySaveMsg('Payment & UPI QR settings updated.');
    fetchTabData();
    onStorefrontChanged();
    setTimeout(() => setPaySaveMsg(''), 2500);
  };

  const handleUploadQr = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const prepared = await fileToResizedDataUrl(file, 900);
    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(prepared),
    });
    const d = await res.json();
    if (res.ok) setPaySettings((prev) => ({ ...prev, upiQrUrl: d.url }));
  };

  const filteredOrders = orders.filter((o) => {
    if (orderFilter !== 'ALL' && o.orderStatus !== orderFilter) return false;
    if (orderSearch.trim()) {
      const q = orderSearch.trim().toLowerCase();
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.includes(q)
      );
    }
    return true;
  });

  const filteredCustomers = customers.filter((c) => {
    if (!customerSearch.trim()) return true;
    const q = customerSearch.trim().toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      c.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex min-h-screen bg-[#050505] text-white">
      {/* Sidebar Desktop */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-white/10 bg-[#050505] lg:flex">
        <div>
          <div className="border-b border-white/10 px-5 py-5">
            <p className="font-display text-sm font-bold tracking-[0.2em] text-white">
              LOST IN CULTURE
            </p>
            <p className="mt-1 font-mono text-[11px] uppercase text-[#C6C6C6]/70">
              {admin.name} · {admin.role.replace('_', ' ')}
            </p>
          </div>
          <nav className="p-3 space-y-0.5">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`flex w-full items-center gap-3 px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#08111C] text-white border-l-2 border-[#B51220]'
                      : 'text-[#C6C6C6]/80 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
        <div className="border-t border-white/10 p-3 space-y-1.5">
          <button
            type="button"
            onClick={onBackToStore}
            className="flex w-full items-center justify-between px-3 py-2 text-xs text-[#C6C6C6] hover:text-white"
          >
            <span>View Storefront</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-2 px-3 py-2 text-xs text-[#B51220] hover:bg-[#B51220]/10"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/80"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 flex-col justify-between border-r border-white/10 bg-[#050505] overflow-y-auto">
            <div>
              <div className="flex items-center justify-between border-b border-white/10 p-4">
                <span className="font-display text-sm font-bold tracking-widest">
                  ADMIN MENU
                </span>
                <button type="button" onClick={() => setSidebarOpen(false)}>
                  <X className="h-5 w-5 text-[#C6C6C6]" />
                </button>
              </div>
              <nav className="p-3 space-y-1">
                {SIDEBAR_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.key);
                        setSidebarOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 px-3 py-2.5 text-left text-xs ${
                        activeTab === item.key
                          ? 'bg-[#08111C] text-white font-semibold'
                          : 'text-[#C6C6C6]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="border-t border-white/10 p-3 space-y-2">
              <button
                type="button"
                onClick={onBackToStore}
                className="w-full border border-white/15 py-2 text-xs text-white"
              >
                View Storefront
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="w-full bg-[#B51220] py-2 text-xs font-bold uppercase text-white"
              >
                Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-white/10 bg-[#050505]/95 px-4 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="flex h-9 w-9 items-center justify-center border border-white/15 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="font-display text-base font-bold uppercase tracking-[0.16em] text-white sm:text-lg">
              {SIDEBAR_ITEMS.find((i) => i.key === activeTab)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToStore}
              className="border border-white/15 px-3 py-1.5 text-xs text-[#C6C6C6] hover:text-white whitespace-nowrap shrink-0"
            >
              Storefront ↗
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8">
          {/* 1. DASHBOARD OVERVIEW */}
          {activeTab === 'dashboard' && dashboardData && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {[
                  ['Total Sales', formatINR(dashboardData.kpis.totalSales)],
                  ["Today's Sales", formatINR(dashboardData.kpis.todaysSales)],
                  ['Total Orders', dashboardData.kpis.totalOrders],
                  ['Pending Orders', dashboardData.kpis.pendingOrders],
                  ['Confirmed Orders', dashboardData.kpis.confirmedOrders],
                  ['Processing / Packed', dashboardData.kpis.processingOrders],
                  ['Shipped Orders', dashboardData.kpis.shippedOrders],
                  ['Delivered Orders', dashboardData.kpis.deliveredOrders],
                  ['Cancelled / Refunded', dashboardData.kpis.cancelledOrders],
                  ['Total Customers', dashboardData.kpis.totalCustomers],
                  ['Total Products', dashboardData.kpis.totalProducts],
                  ['Low Stock Products', dashboardData.kpis.lowStockProducts],
                  ['Pending WhatsApp', dashboardData.kpis.pendingWhatsappConfirmations],
                  ['Pending Payments', dashboardData.kpis.pendingPaymentVerifications],
                ].map(([label, val]) => (
                  <div
                    key={String(label)}
                    className="border border-white/10 bg-[#08111C]/60 p-4"
                  >
                    <p className="text-[11px] uppercase tracking-wider text-[#C6C6C6]/75">
                      {label}
                    </p>
                    <p className="mt-1.5 font-mono text-xl font-bold text-white tabular-nums">
                      {val}
                    </p>
                  </div>
                ))}
              </div>

              {/* 14-Day Revenue Chart */}
              <div className="border border-white/10 bg-[#08111C]/40 p-5">
                <h3 className="mb-4 font-display text-sm font-bold tracking-wider text-white">
                  14-DAY REVENUE PERFORMANCE
                </h3>
                <div className="flex h-44 items-end gap-2">
                  {(() => {
                    const maxSales = Math.max(
                      1,
                      ...dashboardData.salesChart.map((d) => d.sales)
                    );
                    return dashboardData.salesChart.map((d) => {
                      const pct = Math.max(4, Math.round((d.sales / maxSales) * 100));
                      return (
                        <div
                          key={d.date}
                          className="flex flex-1 flex-col items-center gap-1.5"
                          title={`${d.date}: ${formatINR(d.sales)} (${d.orders} orders)`}
                        >
                          <div className="flex w-full flex-1 items-end">
                            <div
                              style={{ height: `${pct}%` }}
                              className="w-full bg-[#B51220]/85 transition-all hover:bg-[#B51220]"
                            />
                          </div>
                          <span className="font-mono text-[10px] text-[#C6C6C6]/70">
                            {d.date}
                          </span>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* Recent Orders */}
              <div className="border border-white/10 bg-[#08111C]/40 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold tracking-wider text-white">
                    RECENT ORDERS
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="text-xs text-[#C6C6C6] hover:text-white"
                  >
                    Manage All Orders →
                  </button>
                </div>
                {dashboardData.recentOrders.length === 0 ? (
                  <p className="py-6 text-xs text-[#C6C6C6]/70">
                    No customer orders placed yet. Orders created through storefront checkout will appear here immediately.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-white/10 text-[#C6C6C6]">
                        <tr>
                          <th className="py-2">Order ID</th>
                          <th className="py-2">Customer</th>
                          <th className="py-2">Total</th>
                          <th className="py-2">Order Status</th>
                          <th className="py-2">Payment</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboardData.recentOrders.map((o) => (
                          <tr key={o.id} className="border-t border-white/10">
                            <td className="py-2.5 font-mono font-bold text-white">
                              #{o.orderCode}
                            </td>
                            <td className="py-2.5 text-[#C6C6C6]">
                              {o.customerName} · {o.customerPhone}
                            </td>
                            <td className="py-2.5 font-mono text-white tabular-nums">
                              {formatINR(o.totalAmount)}
                            </td>
                            <td className="py-2.5 font-mono text-[11px] text-white">
                              {o.orderStatus}
                            </td>
                            <td className="py-2.5 font-mono text-[11px] text-[#C6C6C6]">
                              {o.paymentMethod} · {o.paymentStatus}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. PRODUCTS */}
          {activeTab === 'products' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#C6C6C6]">
                  Changes saved here reflect immediately on the live storefront.
                </p>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="flex items-center gap-2 bg-[#B51220] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#990e1a]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Product</span>
                </button>
              </div>

              <div className="overflow-x-auto border border-white/10 bg-[#08111C]/40">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-[#08111C] text-[#C6C6C6]">
                    <tr>
                      <th className="p-3">Product</th>
                      <th className="p-3">SKU</th>
                      <th className="p-3">MRP / Price</th>
                      <th className="p-3">Total Stock</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => {
                      const totalStock = p.variants.reduce((a, v) => a + v.stockQty, 0);
                      return (
                        <tr key={p.id} className="border-t border-white/10">
                          <td className="p-3">
                            <div className="flex items-center gap-3">
                              {p.images[0]?.url && (
                                <img
                                  src={p.images[0].url}
                                  alt={p.name}
                                  referrerPolicy="no-referrer"
                                  className="h-10 w-10 object-cover"
                                />
                              )}
                              <div>
                                <p className="font-semibold text-white">{p.name}</p>
                                <p className="text-[11px] text-[#C6C6C6]/70">
                                  {p.categoryName}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="p-3 font-mono text-[#C6C6C6]">{p.sku}</td>
                          <td className="p-3 font-mono tabular-nums">
                            <span className="text-white font-bold">
                              {formatINR(p.sellingPrice)}
                            </span>{' '}
                            <span className="text-[#C6C6C6]/50 line-through">
                              {formatINR(p.originalPrice)}
                            </span>
                          </td>
                          <td className="p-3 font-mono text-white tabular-nums">
                            {totalStock} ({p.variants.length} vars)
                          </td>
                          <td className="p-3 font-mono text-[11px]">
                            {p.isPublished ? (
                              <span className="text-emerald-400">PUBLISHED</span>
                            ) : (
                              <span className="text-[#C6C6C6]/55">DRAFT</span>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingProduct(p)}
                                className="border border-white/15 px-2.5 py-1 text-[11px] text-white hover:border-white"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                title="Duplicate"
                                onClick={async () => {
                                  await fetch(`/api/admin/products/${p.id}/duplicate`, {
                                    method: 'POST',
                                    headers: authHeaders,
                                  });
                                  fetchTabData();
                                }}
                                className="border border-white/15 p-1 text-[#C6C6C6] hover:text-white"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Delete"
                                onClick={async () => {
                                  await fetch(`/api/admin/products/${p.id}`, {
                                    method: 'DELETE',
                                    headers: authHeaders,
                                  });
                                  fetchTabData();
                                  onStorefrontChanged();
                                }}
                                className="border border-white/15 p-1 text-[#C6C6C6] hover:text-[#B51220]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. CATEGORIES */}
          {activeTab === 'categories' && (
            <CategoriesPanel
              token={token}
              categories={categories}
              onRefresh={() => {
                fetchTabData();
                onStorefrontChanged();
              }}
            />
          )}

          {/* 4. INVENTORY */}
          {activeTab === 'inventory' && (
            <InventoryPanel
              token={token}
              variants={invVariants}
              logs={invLogs}
              onRefresh={() => {
                fetchTabData();
                onStorefrontChanged();
              }}
            />
          )}

          {/* 5. ORDERS (Desktop Table + Mobile Friendly Cards) */}
          {activeTab === 'orders' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {['ALL', ...ORDER_STATUSES].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderFilter(st)}
                      className={`px-2.5 py-1 text-[11px] font-mono ${
                        orderFilter === st
                          ? 'bg-white text-[#050505] font-bold'
                          : 'border border-white/15 text-[#C6C6C6]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="flex items-center border border-white/15 bg-[#08111C] px-3 py-1.5">
                  <Search className="h-3.5 w-3.5 text-[#C6C6C6]" />
                  <input
                    type="text"
                    placeholder="Order ID, Name, Phone"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    className="ml-2 bg-transparent text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="border border-white/10 bg-[#08111C]/40 py-14 text-center text-xs text-[#C6C6C6]">
                  No orders found for this filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((o) => (
                    <div
                      key={o.id}
                      className="border border-white/10 bg-[#08111C]/50 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-sm font-bold text-white">
                              #{o.orderCode}
                            </span>
                            <span className="bg-white/10 px-2 py-0.5 font-mono text-[10px] text-white">
                              {o.orderStatus}
                            </span>
                            <span className="font-mono text-[10px] text-[#C6C6C6]">
                              WA: {o.whatsappStatus}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#C6C6C6]">
                            {o.customerName} · {o.customerPhone} ·{' '}
                            {formatDateTime(o.createdAt)}
                          </p>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <p className="text-sm font-bold text-white">
                            {formatINR(o.totalAmount)}
                          </p>
                          <p className="text-[11px] text-[#C6C6C6]">
                            {o.paymentMethod} · {o.paymentStatus}
                          </p>
                        </div>
                      </div>

                      <div className="text-xs text-[#C6C6C6]">
                        {o.items?.map((i) => (
                          <span key={i.id} className="mr-3 inline-block">
                            {i.productName} ({i.size}/{i.colorName} ×{i.quantity})
                          </span>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(o)}
                          className="border border-white/25 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white hover:text-[#050505]"
                        >
                          View / Manage Order
                        </button>
                        {o.orderStatus === 'PENDING CONFIRMATION' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleOrderPatch(o.id, {
                                orderStatus: 'CONFIRMED',
                                whatsappStatus: 'CONFIRMED_ON_WHATSAPP',
                              })
                            }
                            className="bg-emerald-800 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                          >
                            Confirm Order
                          </button>
                        )}
                        <a
                          href={`https://wa.me/${o.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
                            `Hello ${o.customerName}, regarding your LOST IN CULTURE order #${o.orderCode} (${o.orderStatus}).`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 border border-[#092C30] bg-[#092C30]/60 px-3 py-1.5 text-[11px] text-white"
                        >
                          <MessageCircle className="h-3 w-3" />
                          <span>Message Customer</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDownloadInvoice(o)}
                          className="ml-auto flex items-center gap-1 text-[11px] text-[#C6C6C6] hover:text-white"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Invoice</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. WHATSAPP INQUIRIES */}
          {activeTab === 'whatsapp' && (
            <div className="space-y-4">
              {inquiries.length === 0 ? (
                <div className="border border-white/10 bg-[#08111C]/40 py-14 text-center text-xs text-[#C6C6C6]">
                  No WhatsApp order inquiries logged yet.
                </div>
              ) : (
                inquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="border border-white/10 bg-[#08111C]/50 p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-white">
                          {inq.customerName || 'Visitor'}
                        </span>
                        <span className="font-mono text-[#C6C6C6]">
                          {inq.customerPhone}
                        </span>
                        <span className="bg-white/10 px-2 py-0.5 font-mono text-[10px] uppercase text-white">
                          {inq.inquiryType}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#C6C6C6]/70">
                        {formatDateTime(inq.createdAt)} · {inq.status}
                      </span>
                    </div>
                    <pre className="whitespace-pre-wrap border border-white/10 bg-[#050505] p-3 font-mono text-[11px] text-[#C6C6C6]">
                      {inq.messagePreview}
                    </pre>
                    <div className="flex gap-2">
                      {inq.status !== 'CONFIRMED' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/admin/whatsapp/${inq.id}`, {
                              method: 'PATCH',
                              headers: authHeaders,
                              body: JSON.stringify({ status: 'CONFIRMED' }),
                            });
                            fetchTabData();
                          }}
                          className="bg-emerald-800 px-3 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Mark Confirmed
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 7. PAYMENTS & UPI QR SETTINGS */}
          {activeTab === 'payments' && (
            <div className="space-y-8">
              <form
                onSubmit={handleSavePaymentSettings}
                className="border border-white/10 bg-[#08111C]/50 p-6 space-y-5"
              >
                <h3 className="font-display text-sm font-bold tracking-wider text-white">
                  UPI QR CODE & PAYMENT SETTINGS
                </h3>
                <div className="flex flex-wrap gap-6 text-xs">
                  <label className="flex items-center gap-2 text-white">
                    <input
                      type="checkbox"
                      checked={paySettings.upiEnabled}
                      onChange={(e) =>
                        setPaySettings({ ...paySettings, upiEnabled: e.target.checked })
                      }
                      className="accent-[#B51220]"
                    />
                    <span>Enable UPI QR Code Payments</span>
                  </label>
                  <label className="flex items-center gap-2 text-white">
                    <input
                      type="checkbox"
                      checked={paySettings.codEnabled}
                      onChange={(e) =>
                        setPaySettings({ ...paySettings, codEnabled: e.target.checked })
                      }
                      className="accent-[#B51220]"
                    />
                    <span>Enable Cash on Delivery (COD)</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs text-[#C6C6C6]">UPI ID</label>
                    <input
                      type="text"
                      value={paySettings.upiId}
                      onChange={(e) =>
                        setPaySettings({ ...paySettings, upiId: e.target.value })
                      }
                      className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 font-mono text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C6C6C6]">
                      Payment Receiver Name
                    </label>
                    <input
                      type="text"
                      value={paySettings.upiReceiverName}
                      onChange={(e) =>
                        setPaySettings({
                          ...paySettings,
                          upiReceiverName: e.target.value,
                        })
                      }
                      className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#C6C6C6]">
                    Payment Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={paySettings.upiInstructions}
                    onChange={(e) =>
                      setPaySettings({
                        ...paySettings,
                        upiInstructions: e.target.value,
                      })
                    }
                    className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-5">
                  <div className="border border-white/15 bg-white p-2">
                    {paySettings.upiQrUrl ? (
                      <img
                        src={paySettings.upiQrUrl}
                        alt="UPI QR Preview"
                        referrerPolicy="no-referrer"
                        className="h-28 w-28 object-contain"
                      />
                    ) : (
                      <div className="flex h-28 w-28 flex-col items-center justify-center text-[#050505]">
                        <QrCode className="h-12 w-12" />
                        <span className="mt-1 font-mono text-[9px]">No Custom QR</span>
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 border border-white/20 px-4 py-2 text-xs text-white hover:border-white">
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {paySettings.upiQrUrl ? 'Replace UPI QR Code' : 'Upload UPI QR Code'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleUploadQr}
                        className="hidden"
                      />
                    </label>
                    {paySettings.upiQrUrl && (
                      <button
                        type="button"
                        onClick={() => setPaySettings({ ...paySettings, upiQrUrl: '' })}
                        className="block text-xs text-[#C6C6C6] hover:text-[#B51220]"
                      >
                        Remove Custom QR
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-emerald-400">{paySaveMsg}</span>
                  <button
                    type="submit"
                    className="bg-[#B51220] px-6 py-2.5 text-xs font-bold uppercase tracking-widest text-white"
                  >
                    Save Payment Settings
                  </button>
                </div>
              </form>

              {/* Payment Verification Queue */}
              <div className="border border-white/10 bg-[#08111C]/40 p-5 space-y-4">
                <h3 className="font-display text-sm font-bold tracking-wider text-white">
                  PAYMENT VERIFICATION QUEUE
                </h3>
                {payments.length === 0 ? (
                  <p className="text-xs text-[#C6C6C6]/70">No payments recorded yet.</p>
                ) : (
                  <div className="space-y-3">
                    {payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-[#050505] p-4 text-xs"
                      >
                        <div className="space-y-1">
                          <p className="font-mono font-bold text-white">
                            #{p.orderCode} · {formatINR(p.amount)} · {p.method}
                          </p>
                          <p className="text-[#C6C6C6]">
                            {p.customerName} ({p.customerPhone}) · Status:{' '}
                            <span className="font-mono text-white">{p.status}</span>
                          </p>
                          {p.utrNumber && (
                            <p className="font-mono text-emerald-400">
                              UTR: {p.utrNumber}
                            </p>
                          )}
                          {p.screenshotUrl && (
                            <a
                              href={p.screenshotUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-block text-[#C6C6C6] underline hover:text-white"
                            >
                              View Uploaded Payment Screenshot ↗
                            </a>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`/api/admin/payments/${p.id}`, {
                                method: 'PATCH',
                                headers: authHeaders,
                                body: JSON.stringify({ status: 'VERIFIED' }),
                              });
                              fetchTabData();
                            }}
                            className="bg-emerald-800 px-3 py-1.5 text-[11px] font-semibold text-white"
                          >
                            Verify Payment
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`/api/admin/payments/${p.id}`, {
                                method: 'PATCH',
                                headers: authHeaders,
                                body: JSON.stringify({ status: 'REJECTED' }),
                              });
                              fetchTabData();
                            }}
                            className="bg-[#B51220] px-3 py-1.5 text-[11px] font-semibold text-white"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 8. CUSTOMERS */}
          {activeTab === 'customers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="text"
                  placeholder="Search customer name, phone, email..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="w-72 border border-white/15 bg-[#08111C] px-3 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      'lost-in-culture-customers.csv',
                      ['Name', 'Phone', 'Email', 'Orders', 'Total Spent'],
                      customers.map((c) => [
                        c.name,
                        c.phone,
                        c.email,
                        c.ordersCount,
                        c.totalSpent,
                      ])
                    )
                  }
                  className="flex items-center gap-2 border border-white/20 px-4 py-2 text-xs text-white hover:border-white"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Customers CSV</span>
                </button>
              </div>
              <div className="overflow-x-auto border border-white/10 bg-[#08111C]/40">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-[#08111C] text-[#C6C6C6]">
                    <tr>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Phone</th>
                      <th className="p-3">Email</th>
                      <th className="p-3">Orders</th>
                      <th className="p-3">Total Spent</th>
                      <th className="p-3 text-right">Profile</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCustomers.map((c) => (
                      <tr key={c.id} className="border-t border-white/10">
                        <td className="p-3 font-semibold text-white">{c.name}</td>
                        <td className="p-3 font-mono text-[#C6C6C6]">{c.phone}</td>
                        <td className="p-3 text-[#C6C6C6]">{c.email}</td>
                        <td className="p-3 font-mono text-white tabular-nums">
                          {c.ordersCount}
                        </td>
                        <td className="p-3 font-mono text-white tabular-nums">
                          {formatINR(c.totalSpent)}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedCustomer(c)}
                            className="border border-white/20 px-2.5 py-1 text-[11px] text-white"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 9. COUPONS */}
          {activeTab === 'coupons' && (
            <CouponsPanel token={token} coupons={coupons} onRefresh={fetchTabData} />
          )}

          {/* 10. REVIEWS */}
          {activeTab === 'reviews' && (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-[#08111C]/50 p-4 text-xs"
                >
                  <div className="space-y-1">
                    <p className="font-semibold text-white">
                      {r.authorName} · {r.rating}/5 ★ ·{' '}
                      <span className="font-mono text-[#C6C6C6]">{r.productName}</span>
                    </p>
                    <p className="text-[#C6C6C6]">{r.comment}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/admin/reviews/${r.id}`, {
                          method: 'PATCH',
                          headers: authHeaders,
                          body: JSON.stringify({ isApproved: !r.isApproved }),
                        });
                        fetchTabData();
                        onStorefrontChanged();
                      }}
                      className="border border-white/20 px-3 py-1 text-white"
                    >
                      {r.isApproved ? 'Hide' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/admin/reviews/${r.id}`, {
                          method: 'DELETE',
                          headers: authHeaders,
                        });
                        fetchTabData();
                        onStorefrontChanged();
                      }}
                      className="text-[#B51220]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 11. HOMEPAGE EDITOR */}
          {activeTab === 'homepage' && (
            <HomepageEditorPanel
              token={token}
              sections={homepageSections}
              onRefresh={() => {
                fetchTabData();
                onStorefrontChanged();
              }}
            />
          )}

          {/* 12. SHIPPING SETTINGS */}
          {activeTab === 'shipping' && (
            <ShippingSettingsPanel
              token={token}
              initial={shipping}
              onRefresh={() => {
                fetchTabData();
                onStorefrontChanged();
              }}
            />
          )}

          {/* 13. ANALYTICS */}
          {activeTab === 'analytics' && dashboardData && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="border border-white/10 bg-[#08111C]/50 p-5 space-y-3">
                <h3 className="font-display text-sm font-bold tracking-wider text-white">
                  ORDER STATUS BREAKDOWN
                </h3>
                {Object.entries(dashboardData.statusBreakdown).map(([st, cnt]) => (
                  <div
                    key={st}
                    className="flex items-center justify-between border-t border-white/10 pt-2 text-xs"
                  >
                    <span className="font-mono text-[#C6C6C6]">{st}</span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      {cnt}
                    </span>
                  </div>
                ))}
              </div>
              <div className="border border-white/10 bg-[#08111C]/50 p-5 space-y-3">
                <h3 className="font-display text-sm font-bold tracking-wider text-white">
                  TOP PERFORMING PRODUCTS
                </h3>
                {dashboardData.topProducts.length === 0 ? (
                  <p className="text-xs text-[#C6C6C6]/70">
                    Sales product rankings will populate as orders are placed.
                  </p>
                ) : (
                  dashboardData.topProducts.map((tp) => (
                    <div
                      key={tp.sku}
                      className="flex items-center justify-between border-t border-white/10 pt-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-white">{tp.name}</p>
                        <p className="font-mono text-[11px] text-[#C6C6C6]">{tp.sku}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="text-white">{formatINR(tp.revenue)}</p>
                        <p className="text-[11px] text-[#C6C6C6]">{tp.qty} units</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 14. NEWSLETTER */}
          {activeTab === 'newsletter' && (
            <div className="space-y-4">
              <NewsletterExportHeader
                count={subscribers.length}
                onExport={() =>
                  downloadCsv(
                    'lost-in-culture-newsletter.csv',
                    ['Email', 'Subscribed At'],
                    subscribers.map((s) => [s.email, s.createdAt])
                  )
                }
              />
              <div className="border border-white/10 bg-[#08111C]/40">
                {subscribers.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-xs first:border-t-0"
                  >
                    <span className="font-mono text-white">{s.email}</span>
                    <span className="font-mono text-[#C6C6C6]/70">
                      {formatDateTime(s.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 15. WEBSITE SETTINGS */}
          {activeTab === 'settings' && (
            <WebsiteSettingsPanel
              token={token}
              initial={settings}
              onRefresh={() => {
                fetchTabData();
                onStorefrontChanged();
              }}
            />
          )}

          {/* 16. ADMIN USERS */}
          {activeTab === 'users' && (
            <AdminUsersPanel
              token={token}
              users={adminAccounts}
              onRefresh={fetchTabData}
            />
          )}
        </main>
      </div>

      {/* Product Add/Edit Modal */}
      {editingProduct !== undefined && (
        <AdminProductEditor
          token={token}
          product={editingProduct}
          categories={categories}
          onClose={() => setEditingProduct(undefined)}
          onSaved={() => {
            setEditingProduct(undefined);
            fetchTabData();
            onStorefrontChanged();
          }}
        />
      )}

      {/* Order Detail Management Drawer */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onUpdate={(patch) => handleOrderPatch(selectedOrder.id, patch)}
          onDownloadInvoice={() => handleDownloadInvoice(selectedOrder)}
        />
      )}

      {/* Customer Profile Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto border border-white/15 bg-[#050505] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-bold text-white">
                {selectedCustomer.name}
              </h3>
              <button type="button" onClick={() => setSelectedCustomer(null)}>
                <X className="h-4 w-4 text-[#C6C6C6]" />
              </button>
            </div>
            <div className="text-xs space-y-1 text-[#C6C6C6]">
              <p>Phone: {selectedCustomer.phone}</p>
              <p>Email: {selectedCustomer.email}</p>
              <p>
                Total Lifetime Spend:{' '}
                <span className="font-mono text-white">
                  {formatINR(selectedCustomer.totalSpent)}
                </span>
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Saved Addresses
              </h4>
              {selectedCustomer.addresses.map((a, idx) => (
                <p key={idx} className="border border-white/10 p-2.5 text-xs text-[#C6C6C6]">
                  {a.addressLine}, {a.city}, {a.state} - {a.pinCode}
                </p>
              ))}
            </div>
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Orders ({selectedCustomer.orders.length})
              </h4>
              {selectedCustomer.orders.map((o) => (
                <div
                  key={o.id}
                  className="flex justify-between border border-white/10 p-2.5 text-xs"
                >
                  <span className="font-mono text-white">
                    #{o.orderCode} ({o.orderStatus})
                  </span>
                  <span className="font-mono text-white">{formatINR(o.totalAmount)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== ORDER DETAIL MANAGEMENT MODAL ====================
const OrderDetailModal: React.FC<{
  order: OrderRecord;
  onClose: () => void;
  onUpdate: (patch: Record<string, unknown>) => Promise<void>;
  onDownloadInvoice: () => void;
}> = ({ order, onClose, onUpdate, onDownloadInvoice }) => {
  const [status, setStatus] = useState(order.orderStatus);
  const [tracking, setTracking] = useState(order.trackingNumber || '');
  const [notes, setNotes] = useState(order.internalNotes || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await onUpdate({
      orderStatus: status,
      trackingNumber: tracking,
      internalNotes: notes,
    });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 p-4 backdrop-blur-md">
      <div className="mx-auto max-w-3xl border border-white/15 bg-[#050505] p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <p className="font-mono text-xs text-[#C6C6C6]">
              ORDER #{order.orderCode} · {formatDateTime(order.createdAt)}
            </p>
            <h3 className="font-display text-lg font-bold text-white">
              {order.customerName}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="border border-white/20 px-3 py-1.5 text-xs text-white"
            >
              <Printer className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onDownloadInvoice}
              className="border border-white/20 px-3 py-1.5 text-xs text-white"
            >
              Download Invoice
            </button>
            <button type="button" onClick={onClose}>
              <X className="h-5 w-5 text-[#C6C6C6]" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
          <div className="border border-white/10 bg-[#08111C]/40 p-4 space-y-1">
            <p className="font-bold uppercase tracking-wider text-white">Customer & Delivery</p>
            <p className="text-[#C6C6C6]">{order.customerPhone}</p>
            <p className="text-[#C6C6C6]">{order.customerEmail}</p>
            <p className="pt-1 text-white">
              {order.addressLine}, {order.city}, {order.state} - {order.pinCode}
            </p>
          </div>
          <div className="border border-white/10 bg-[#08111C]/40 p-4 space-y-1 font-mono tabular-nums">
            <p className="font-sans font-bold uppercase tracking-wider text-white">
              Financials
            </p>
            <p className="text-[#C6C6C6]">Subtotal: {formatINR(order.subtotal)}</p>
            <p className="text-[#C6C6C6]">Discount: -{formatINR(order.discountAmount)}</p>
            <p className="text-[#C6C6C6]">Shipping: {formatINR(order.shippingFee)}</p>
            <p className="text-sm font-bold text-white">
              TOTAL: {formatINR(order.totalAmount)}
            </p>
            <p className="pt-1 text-[#C6C6C6]">
              {order.paymentMethod} · {order.paymentStatus}
            </p>
          </div>
        </div>

        <div className="border border-white/10 p-4 space-y-2 text-xs">
          <p className="font-bold uppercase tracking-wider text-white">Order Items</p>
          {order.items?.map((i) => (
            <div
              key={i.id}
              className="flex justify-between border-t border-white/10 pt-2"
            >
              <span className="text-white">
                {i.productName} ({i.size} / {i.colorName}) × {i.quantity}
              </span>
              <span className="font-mono text-white tabular-nums">
                {formatINR(i.lineTotal)}
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border border-white/10 bg-[#08111C]/50 p-4">
          <div>
            <label className="block text-xs text-[#C6C6C6]">Order Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 font-mono text-xs text-white"
            >
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#C6C6C6]">
              Courier Tracking / AWB Number
            </label>
            <input
              type="text"
              value={tracking}
              onChange={(e) => setTracking(e.target.value)}
              placeholder="e.g. DLVR98123123"
              className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 font-mono text-xs text-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-[#C6C6C6]">Internal Admin Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                onUpdate({
                  orderStatus: 'CONFIRMED',
                  whatsappStatus: 'CONFIRMED_ON_WHATSAPP',
                })
              }
              className="flex items-center gap-1 bg-emerald-800 px-3 py-2 text-xs font-semibold text-white"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Confirm Order</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ orderStatus: 'CANCELLED' })}
              className="border border-[#B51220] px-3 py-2 text-xs font-semibold text-[#B51220]"
            >
              Cancel & Restore Stock
            </button>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="bg-[#B51220] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white"
          >
            {saving ? 'Updating...' : 'Save Order Update'}
          </button>
        </div>

        {order.history && order.history.length > 0 && (
          <div className="border-t border-white/10 pt-4 space-y-1.5 text-xs">
            <p className="font-bold uppercase tracking-wider text-white">Timeline</p>
            {order.history.map((h) => (
              <div key={h.id} className="flex justify-between text-[#C6C6C6]">
                <span>
                  <strong className="font-mono text-white">{h.status}</strong> — {h.note}
                </span>
                <span className="font-mono text-[11px]">{formatDateTime(h.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
