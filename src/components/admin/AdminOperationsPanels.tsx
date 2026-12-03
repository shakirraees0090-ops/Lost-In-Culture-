import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Category,
  HomepageSection,
  ShippingSettings,
  WebsiteSettings,
} from '../../types';
import { fileToResizedDataUrl, formatDateTime, formatINR } from '../../utils/format';

// ==================== CATEGORIES PANEL ====================
export const CategoriesPanel: React.FC<{
  token: string;
  categories: Category[];
  onRefresh: () => void;
}> = ({ token, categories, onRefresh }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    await fetch('/api/admin/categories', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name, description, sortOrder: Number(sortOrder) }),
    });
    setName('');
    setDescription('');
    setSaving(false);
    onRefresh();
  };

  const handleDelete = async (id: number) => {
    await fetch(`/api/admin/categories/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="border border-white/10 bg-[#08111C]/60 p-5 space-y-4"
      >
        <h3 className="font-display text-sm font-bold tracking-wider text-white">
          ADD CATEGORY
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Category Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white"
          />
          <input
            type="text"
            placeholder="Short Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white"
          />
          <div className="flex gap-2">
            <input
              type="number"
              placeholder="Order"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="w-24 border border-white/15 bg-[#050505] px-3 py-2 font-mono text-sm text-white"
            />
            <button
              type="submit"
              disabled={saving}
              className="flex-1 bg-[#B51220] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#990e1a]"
            >
              Add Category
            </button>
          </div>
        </div>
      </form>

      <div className="overflow-x-auto border border-white/10 bg-[#08111C]/40">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 bg-[#08111C] text-[#C6C6C6]">
            <tr>
              <th className="p-3">Order</th>
              <th className="p-3">Category</th>
              <th className="p-3">Slug</th>
              <th className="p-3">Description</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((c) => (
              <tr key={c.id} className="border-t border-white/10">
                <td className="p-3 font-mono text-[#C6C6C6] tabular-nums">{c.sortOrder}</td>
                <td className="p-3 font-semibold text-white">{c.name}</td>
                <td className="p-3 font-mono text-[#C6C6C6]/75">{c.slug}</td>
                <td className="p-3 text-[#C6C6C6]">{c.description}</td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    className="text-[#C6C6C6] hover:text-[#B51220]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ==================== INVENTORY PANEL ====================
export interface InventoryVariantRow {
  id: number;
  productId: number;
  productName: string;
  sku: string;
  size: string;
  colorName: string;
  stockQty: number;
  lowStockThreshold: number;
}

export interface InventoryLogRow {
  id: number;
  variantId: number | null;
  changeQty: number;
  previousQty: number;
  newQty: number;
  reason: string;
  actorEmail: string;
  createdAt: string;
}

export const InventoryPanel: React.FC<{
  token: string;
  variants: InventoryVariantRow[];
  logs: InventoryLogRow[];
  onRefresh: () => void;
}> = ({ token, variants, logs, onRefresh }) => {
  const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');
  const [adjustMap, setAdjustMap] = useState<Record<number, string>>({});
  const [reasonMap, setReasonMap] = useState<Record<number, string>>({});

  const visible = variants.filter((v) => {
    if (filter === 'out') return v.stockQty === 0;
    if (filter === 'low') return v.stockQty > 0 && v.stockQty <= v.lowStockThreshold;
    return true;
  });

  const handleAdjust = async (variantId: number, sign: 1 | -1) => {
    const qty = Math.abs(Number(adjustMap[variantId] || 1));
    if (!qty) return;
    await fetch('/api/admin/inventory/adjust', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        variantId,
        delta: sign * qty,
        reason: reasonMap[variantId] || (sign > 0 ? 'Stock-in restock' : 'Stock-out adjustment'),
      }),
    });
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(
            [
              ['all', `All Variants (${variants.length})`],
              [
                'low',
                `Low Stock (${variants.filter((v) => v.stockQty > 0 && v.stockQty <= v.lowStockThreshold).length})`,
              ],
              ['out', `Out of Stock (${variants.filter((v) => v.stockQty === 0).length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`px-3 py-1.5 text-xs font-semibold ${
                filter === k
                  ? 'bg-white text-[#050505]'
                  : 'border border-white/15 text-[#C6C6C6] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto border border-white/10 bg-[#08111C]/40">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 bg-[#08111C] text-[#C6C6C6]">
            <tr>
              <th className="p-3">Product / SKU</th>
              <th className="p-3">Variant</th>
              <th className="p-3">Stock</th>
              <th className="p-3">Status</th>
              <th className="p-3">Stock In / Out</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((v) => (
              <tr key={v.id} className="border-t border-white/10">
                <td className="p-3">
                  <p className="font-semibold text-white">{v.productName}</p>
                  <p className="font-mono text-[11px] text-[#C6C6C6]/70">{v.sku}</p>
                </td>
                <td className="p-3 font-mono text-white">
                  {v.size} · {v.colorName}
                </td>
                <td className="p-3 font-mono text-sm font-bold text-white tabular-nums">
                  {v.stockQty}
                </td>
                <td className="p-3 font-mono text-[11px]">
                  {v.stockQty === 0 ? (
                    <span className="text-[#B51220]">OUT OF STOCK</span>
                  ) : v.stockQty <= v.lowStockThreshold ? (
                    <span className="text-amber-400">LOW STOCK</span>
                  ) : (
                    <span className="text-emerald-400">IN STOCK</span>
                  )}
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      placeholder="Qty"
                      value={adjustMap[v.id] || ''}
                      onChange={(e) =>
                        setAdjustMap((prev) => ({ ...prev, [v.id]: e.target.value }))
                      }
                      className="w-16 border border-white/15 bg-[#050505] px-2 py-1 font-mono text-white"
                    />
                    <input
                      type="text"
                      placeholder="Reason"
                      value={reasonMap[v.id] || ''}
                      onChange={(e) =>
                        setReasonMap((prev) => ({ ...prev, [v.id]: e.target.value }))
                      }
                      className="w-28 border border-white/15 bg-[#050505] px-2 py-1 text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleAdjust(v.id, 1)}
                      className="bg-emerald-800 px-2 py-1 font-mono text-white hover:bg-emerald-700"
                    >
                      +In
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdjust(v.id, -1)}
                      className="bg-[#B51220] px-2 py-1 font-mono text-white hover:bg-[#990e1a]"
                    >
                      -Out
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="border border-white/10 bg-[#08111C]/40 p-4">
        <h4 className="mb-3 font-display text-xs font-bold tracking-widest text-white">
          INVENTORY AUDIT HISTORY
        </h4>
        <div className="max-h-64 overflow-y-auto space-y-2 text-xs">
          {logs.map((l) => (
            <div
              key={l.id}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2"
            >
              <div>
                <span
                  className={`font-mono font-bold ${
                    l.changeQty >= 0 ? 'text-emerald-400' : 'text-[#B51220]'
                  }`}
                >
                  {l.changeQty >= 0 ? `+${l.changeQty}` : l.changeQty}
                </span>{' '}
                <span className="text-white">({l.previousQty} → {l.newQty})</span>
                <span className="ml-2 text-[#C6C6C6]">{l.reason}</span>
              </div>
              <span className="font-mono text-[11px] text-[#C6C6C6]/65">
                {l.actorEmail} · {formatDateTime(l.createdAt)}
              </span>
            </div>
          ))}
          {logs.length === 0 && (
            <p className="text-[#C6C6C6]/60">No inventory movements recorded yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};

// ==================== COUPONS PANEL ====================
export interface CouponRow {
  id: number;
  code: string;
  discountType: string;
  discountValue: number;
  minOrderValue: number;
  maxDiscountValue: number | null;
  expiresAt: string | null;
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
}

export const CouponsPanel: React.FC<{
  token: string;
  coupons: CouponRow[];
  onRefresh: () => void;
}> = ({ token, coupons, onRefresh }) => {
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState('15');
  const [minOrderValue, setMinOrderValue] = useState('1499');
  const [maxDiscountValue, setMaxDiscountValue] = useState('750');
  const [usageLimit, setUsageLimit] = useState('100');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        code,
        discountType,
        discountValue: Number(discountValue),
        minOrderValue: Number(minOrderValue),
        maxDiscountValue: maxDiscountValue ? Number(maxDiscountValue) : null,
        usageLimit: usageLimit ? Number(usageLimit) : null,
      }),
    });
    setCode('');
    onRefresh();
  };

  const handleToggle = async (c: CouponRow) => {
    await fetch(`/api/admin/coupons/${c.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ...c, isActive: !c.isActive }),
    });
    onRefresh();
  };

  const handleDelete = async (id: number) => {
    await fetch(`/api/admin/coupons/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="border border-white/10 bg-[#08111C]/60 p-5 space-y-4"
      >
        <h3 className="font-display text-sm font-bold tracking-wider text-white">
          CREATE COUPON
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          <input
            type="text"
            required
            placeholder="CODE (e.g. DROP20)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="border border-white/15 bg-[#050505] px-3 py-2 font-mono text-xs uppercase text-white"
          />
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
            className="border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
          >
            <option value="percentage">Percentage %</option>
            <option value="fixed">Fixed ₹</option>
          </select>
          <input
            type="number"
            required
            placeholder="Value"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            className="border border-white/15 bg-[#050505] px-3 py-2 font-mono text-xs text-white"
          />
          <input
            type="number"
            placeholder="Min Order ₹"
            value={minOrderValue}
            onChange={(e) => setMinOrderValue(e.target.value)}
            className="border border-white/15 bg-[#050505] px-3 py-2 font-mono text-xs text-white"
          />
          <input
            type="number"
            placeholder="Max Discount ₹"
            value={maxDiscountValue}
            onChange={(e) => setMaxDiscountValue(e.target.value)}
            className="border border-white/15 bg-[#050505] px-3 py-2 font-mono text-xs text-white"
          />
          <button
            type="submit"
            className="bg-[#B51220] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#990e1a]"
          >
            Create
          </button>
        </div>
      </form>

      <div className="overflow-x-auto border border-white/10 bg-[#08111C]/40">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 bg-[#08111C] text-[#C6C6C6]">
            <tr>
              <th className="p-3">Code</th>
              <th className="p-3">Discount</th>
              <th className="p-3">Min Order</th>
              <th className="p-3">Usage</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {coupons.map((c) => (
              <tr key={c.id} className="border-t border-white/10">
                <td className="p-3 font-mono font-bold text-white">{c.code}</td>
                <td className="p-3 font-mono text-white">
                  {c.discountType === 'percentage'
                    ? `${c.discountValue}%`
                    : formatINR(c.discountValue)}
                </td>
                <td className="p-3 font-mono text-[#C6C6C6] tabular-nums">
                  {formatINR(c.minOrderValue)}
                </td>
                <td className="p-3 font-mono text-[#C6C6C6] tabular-nums">
                  {c.usedCount} / {c.usageLimit ?? '∞'}
                </td>
                <td className="p-3">
                  <button
                    type="button"
                    onClick={() => handleToggle(c)}
                    className={`px-2 py-0.5 font-mono text-[11px] ${
                      c.isActive
                        ? 'bg-emerald-950 text-emerald-300'
                        : 'bg-white/10 text-[#C6C6C6]'
                    }`}
                  >
                    {c.isActive ? 'ACTIVE' : 'PAUSED'}
                  </button>
                </td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    className="text-[#C6C6C6] hover:text-[#B51220]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ==================== HOMEPAGE EDITOR PANEL ====================
export const HomepageEditorPanel: React.FC<{
  token: string;
  sections: HomepageSection[];
  onRefresh: () => void;
}> = ({ token, sections, onRefresh }) => {
  const [editing, setEditing] = useState<HomepageSection | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    await fetch(`/api/admin/homepage/${editing.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(editing),
    });
    setSaving(false);
    setEditing(null);
    onRefresh();
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    await fetch('/api/admin/homepage/reorder', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ orderedIds: copy.map((s) => s.id) }),
    });
    onRefresh();
  };

  const handleBannerUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'desktopBannerUrl' | 'mobileBannerUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    const prepared = await fileToResizedDataUrl(file, 1600);
    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(prepared),
    });
    const data = await res.json();
    if (res.ok) {
      setEditing({ ...editing, [field]: data.url });
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        {sections.map((sec, idx) => (
          <div
            key={sec.id}
            className="flex flex-wrap items-center justify-between gap-3 border border-white/10 bg-[#08111C]/50 p-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-[#C6C6C6]/65">
                  #{sec.sortOrder}
                </span>
                <span className="font-semibold text-white">{sec.title}</span>
                <span className="font-mono text-[11px] text-[#C6C6C6]/60">
                  ({sec.key})
                </span>
              </div>
              {sec.subtitle && (
                <p className="mt-0.5 text-xs text-[#C6C6C6]/80">{sec.subtitle}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`font-mono text-[11px] ${
                  sec.isEnabled ? 'text-emerald-400' : 'text-[#C6C6C6]/50'
                }`}
              >
                {sec.isEnabled ? 'VISIBLE' : 'HIDDEN'}
              </span>
              <button
                type="button"
                onClick={() => handleMove(idx, -1)}
                className="border border-white/15 p-1.5 text-[#C6C6C6] hover:text-white"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleMove(idx, 1)}
                className="border border-white/15 p-1.5 text-[#C6C6C6] hover:text-white"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditing(sec)}
                className="border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white hover:text-[#050505]"
              >
                Edit Section
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveSection}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-white/15 bg-[#050505] p-6 space-y-4"
          >
            <h4 className="font-display text-base font-bold tracking-wider text-white">
              EDIT SECTION · {editing.key.toUpperCase()}
            </h4>
            <label className="flex items-center gap-2 text-xs text-white">
              <input
                type="checkbox"
                checked={editing.isEnabled}
                onChange={(e) =>
                  setEditing({ ...editing, isEnabled: e.target.checked })
                }
                className="accent-[#B51220]"
              />
              <span>Enable this section on storefront</span>
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-[#C6C6C6]">Headline</label>
                <input
                  type="text"
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C6C6C6]">Subtitle</label>
                <input
                  type="text"
                  value={editing.subtitle || ''}
                  onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
                  className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#C6C6C6]">Description</label>
              <textarea
                rows={3}
                value={editing.description || ''}
                onChange={(e) =>
                  setEditing({ ...editing, description: e.target.value })
                }
                className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#C6C6C6]">Primary Button Label</label>
                <input
                  type="text"
                  value={editing.ctaLabel || ''}
                  onChange={(e) => setEditing({ ...editing, ctaLabel: e.target.value })}
                  className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C6C6C6]">Primary Button URL</label>
                <input
                  type="text"
                  value={editing.ctaUrl || ''}
                  onChange={(e) => setEditing({ ...editing, ctaUrl: e.target.value })}
                  className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-[#C6C6C6]">Desktop Banner URL</label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    value={editing.desktopBannerUrl || ''}
                    onChange={(e) =>
                      setEditing({ ...editing, desktopBannerUrl: e.target.value })
                    }
                    className="flex-1 border border-white/15 bg-[#08111C] px-2.5 py-1.5 text-xs text-white"
                  />
                  <label className="cursor-pointer border border-white/20 px-2.5 py-1.5 text-xs text-white">
                    <Upload className="h-3.5 w-3.5" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleBannerUpload(e, 'desktopBannerUrl')}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#C6C6C6]">Mobile Banner URL</label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    value={editing.mobileBannerUrl || ''}
                    onChange={(e) =>
                      setEditing({ ...editing, mobileBannerUrl: e.target.value })
                    }
                    className="flex-1 border border-white/15 bg-[#08111C] px-2.5 py-1.5 text-xs text-white"
                  />
                  <label className="cursor-pointer border border-white/20 px-2.5 py-1.5 text-xs text-white">
                    <Upload className="h-3.5 w-3.5" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleBannerUpload(e, 'mobileBannerUrl')}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="border border-white/20 px-4 py-2 text-xs text-[#C6C6C6]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 bg-[#B51220] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'Saving...' : 'Save Section'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

// ==================== SHIPPING & WEBSITE SETTINGS PANELS ====================
export const ShippingSettingsPanel: React.FC<{
  token: string;
  initial: ShippingSettings | null;
  onRefresh: () => void;
}> = ({ token, initial, onRefresh }) => {
  const [form, setForm] = useState({
    standardFee: initial?.standardFee ?? 149,
    freeShippingThreshold: initial?.freeShippingThreshold ?? 2999,
    expressFee: initial?.expressFee ?? 299,
    codAvailable: initial?.codAvailable ?? true,
    serviceablePinPrefixes: (initial?.serviceablePinPrefixes || []).join(', '),
    deliveryEstimate: initial?.deliveryEstimate ?? '3–6 Business Days Pan-India',
    shippingPolicy: initial?.shippingPolicy ?? '',
    returnPolicy: initial?.returnPolicy ?? '',
  });
  const [savedMsg, setSavedMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/admin/shipping', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...form,
        serviceablePinPrefixes: form.serviceablePinPrefixes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    });
    setSavedMsg('Shipping settings updated.');
    onRefresh();
    setTimeout(() => setSavedMsg(''), 2500);
  };

  return (
    <form
      onSubmit={handleSave}
      className="max-w-3xl border border-white/10 bg-[#08111C]/50 p-6 space-y-4"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs text-[#C6C6C6]">Standard Fee (₹)</label>
          <input
            type="number"
            value={form.standardFee}
            onChange={(e) => setForm({ ...form, standardFee: Number(e.target.value) })}
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 font-mono text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C6C6C6]">Free Shipping Threshold (₹)</label>
          <input
            type="number"
            value={form.freeShippingThreshold}
            onChange={(e) =>
              setForm({ ...form, freeShippingThreshold: Number(e.target.value) })
            }
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 font-mono text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C6C6C6]">Express Fee (₹)</label>
          <input
            type="number"
            value={form.expressFee}
            onChange={(e) => setForm({ ...form, expressFee: Number(e.target.value) })}
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 font-mono text-sm text-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs text-[#C6C6C6]">Delivery Estimate</label>
          <input
            type="text"
            value={form.deliveryEstimate}
            onChange={(e) => setForm({ ...form, deliveryEstimate: e.target.value })}
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C6C6C6]">
            Serviceable PIN Prefixes (empty = all India)
          </label>
          <input
            type="text"
            placeholder="e.g. 400, 110, 560"
            value={form.serviceablePinPrefixes}
            onChange={(e) =>
              setForm({ ...form, serviceablePinPrefixes: e.target.value })
            }
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 font-mono text-sm text-white"
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs text-white">
        <input
          type="checkbox"
          checked={form.codAvailable}
          onChange={(e) => setForm({ ...form, codAvailable: e.target.checked })}
          className="accent-[#B51220]"
        />
        <span>Cash on Delivery (COD) Available</span>
      </label>

      <div>
        <label className="block text-xs text-[#C6C6C6]">Shipping Policy</label>
        <textarea
          rows={3}
          value={form.shippingPolicy}
          onChange={(e) => setForm({ ...form, shippingPolicy: e.target.value })}
          className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white"
        />
      </div>

      <div>
        <label className="block text-xs text-[#C6C6C6]">Return & Exchange Policy</label>
        <textarea
          rows={3}
          value={form.returnPolicy}
          onChange={(e) => setForm({ ...form, returnPolicy: e.target.value })}
          className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white"
        />
      </div>

      <div className="flex items-center justify-between pt-2">
        <span className="text-xs text-emerald-400">{savedMsg}</span>
        <button
          type="submit"
          className="bg-[#B51220] px-6 py-2.5 text-xs font-bold uppercase tracking-widest text-white"
        >
          Save Shipping Settings
        </button>
      </div>
    </form>
  );
};

export const WebsiteSettingsPanel: React.FC<{
  token: string;
  initial: WebsiteSettings | null;
  onRefresh: () => void;
}> = ({ token, initial, onRefresh }) => {
  const [form, setForm] = useState<WebsiteSettings>(
    initial || {
      id: 1,
      brandName: 'LOST IN CULTURE',
      tagline: 'WEAR THE DIFFERENCE.',
      logoUrl: '/assets/aistudio/Lost_in_Culture_Gothic_Streetwear_Emblem_e3a9c5ca.png',
      faviconUrl: '/assets/aistudio/Lost_in_Culture_Gothic_Streetwear_Emblem_e3a9c5ca.png',
      contactEmail: 'concierge@lostinculture.in',
      contactPhone: '+91 93246 23604',
      whatsappNumber: '919324623604',
      whatsappDisplay: '+91 93246 23604',
      businessAddress: '',
      instagramUrl: '',
      facebookUrl: '',
      youtubeUrl: '',
      seoTitle: '',
      seoDescription: '',
      upiEnabled: true,
      codEnabled: true,
      upiId: '',
      upiReceiverName: '',
      upiInstructions: '',
      upiQrUrl: '',
      whatsappCloudEnabled: false,
      whatsappCloudPhoneId: '',
      privacyPolicy: '',
      termsConditions: '',
      aboutUs: '',
    }
  );
  const [savedMsg, setSavedMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(form),
    });
    setSavedMsg('Website settings saved & reflected across storefront.');
    onRefresh();
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const prepared = await fileToResizedDataUrl(file, 800);
    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(prepared),
    });
    const data = await res.json();
    if (res.ok) setForm({ ...form, logoUrl: data.url, faviconUrl: data.url });
  };

  return (
    <form
      onSubmit={handleSave}
      className="max-w-4xl border border-white/10 bg-[#08111C]/50 p-6 space-y-5"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs text-[#C6C6C6]">Brand Name</label>
          <input
            type="text"
            value={form.brandName}
            onChange={(e) => setForm({ ...form, brandName: e.target.value })}
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C6C6C6]">Tagline</label>
          <input
            type="text"
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C6C6C6]">
            Official WhatsApp Number (International digits e.g. 919324623604)
          </label>
          <input
            type="text"
            value={form.whatsappNumber}
            onChange={(e) =>
              setForm({
                ...form,
                whatsappNumber: e.target.value.replace(/\D/g, ''),
              })
            }
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 font-mono text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C6C6C6]">WhatsApp Display Format</label>
          <input
            type="text"
            value={form.whatsappDisplay}
            onChange={(e) => setForm({ ...form, whatsappDisplay: e.target.value })}
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 font-mono text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C6C6C6]">Contact Email</label>
          <input
            type="email"
            value={form.contactEmail}
            onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C6C6C6]">Contact Phone</label>
          <input
            type="text"
            value={form.contactPhone}
            onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs text-[#C6C6C6]">Brand Logo</label>
        <div className="mt-1.5 flex items-center gap-4">
          <img
            src={form.logoUrl}
            alt="Logo"
            referrerPolicy="no-referrer"
            className="h-12 w-12 border border-white/15 bg-[#050505] object-contain p-1"
          />
          <label className="cursor-pointer border border-white/20 px-3 py-2 text-xs text-white hover:border-white">
            Upload New Logo
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleLogoUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <div>
        <label className="block text-xs text-[#C6C6C6]">Business Address</label>
        <input
          type="text"
          value={form.businessAddress}
          onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
          className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-sm text-white"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <input
          type="text"
          placeholder="Instagram URL"
          value={form.instagramUrl}
          onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
          className="border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
        />
        <input
          type="text"
          placeholder="Facebook URL"
          value={form.facebookUrl}
          onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
          className="border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
        />
        <input
          type="text"
          placeholder="YouTube URL"
          value={form.youtubeUrl}
          onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })}
          className="border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs text-[#C6C6C6]">SEO Title</label>
          <input
            type="text"
            value={form.seoTitle}
            onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C6C6C6]">SEO Description</label>
          <input
            type="text"
            value={form.seoDescription}
            onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
          />
        </div>
      </div>

      <div className="border-t border-white/10 pt-4 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-widest text-white">
          WhatsApp Business Cloud API (Optional)
        </h4>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs text-white">
            <input
              type="checkbox"
              checked={form.whatsappCloudEnabled}
              onChange={(e) =>
                setForm({ ...form, whatsappCloudEnabled: e.target.checked })
              }
              className="accent-[#B51220]"
            />
            <span>Enable Automated Outbound Cloud API Alerts</span>
          </label>
          <input
            type="text"
            placeholder="WhatsApp Cloud Phone Number ID"
            value={form.whatsappCloudPhoneId}
            onChange={(e) =>
              setForm({ ...form, whatsappCloudPhoneId: e.target.value })
            }
            className="flex-1 border border-white/15 bg-[#050505] px-3 py-2 font-mono text-xs text-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs text-[#C6C6C6]">About Us</label>
          <textarea
            rows={3}
            value={form.aboutUs}
            onChange={(e) => setForm({ ...form, aboutUs: e.target.value })}
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C6C6C6]">Privacy Policy</label>
          <textarea
            rows={3}
            value={form.privacyPolicy}
            onChange={(e) => setForm({ ...form, privacyPolicy: e.target.value })}
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C6C6C6]">Terms & Conditions</label>
          <textarea
            rows={3}
            value={form.termsConditions}
            onChange={(e) => setForm({ ...form, termsConditions: e.target.value })}
            className="mt-1 w-full border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-2">
        <span className="text-xs text-emerald-400">{savedMsg}</span>
        <button
          type="submit"
          className="bg-[#B51220] px-6 py-2.5 text-xs font-bold uppercase tracking-widest text-white"
        >
          Save Website Settings
        </button>
      </div>
    </form>
  );
};

// ==================== ADMIN USERS PANEL ====================
export interface AdminAccountRow {
  id: number;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  lastLoginAt: string | null;
}

export const AdminUsersPanel: React.FC<{
  token: string;
  users: AdminAccountRow[];
  onRefresh: () => void;
}> = ({ token, users, onRefresh }) => {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('order_manager');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ email, name, role, password }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error || 'Could not add user.');
      return;
    }
    setEmail('');
    setName('');
    setPassword('');
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="border border-white/10 bg-[#08111C]/50 p-5 space-y-3"
      >
        <h3 className="font-display text-sm font-bold tracking-wider text-white">
          ADD TEAM ADMIN USER
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <input
            type="text"
            required
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
          />
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
          >
            <option value="super_admin">Super Admin</option>
            <option value="product_manager">Product Manager</option>
            <option value="order_manager">Order Manager</option>
            <option value="content_manager">Content Manager</option>
          </select>
          <input
            type="password"
            placeholder="Initial Password (8+ chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            className="flex items-center justify-center gap-1.5 bg-[#B51220] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add User</span>
          </button>
        </div>
        {err && <p className="text-xs text-[#B51220]">{err}</p>}
      </form>

      <div className="overflow-x-auto border border-white/10 bg-[#08111C]/40">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 bg-[#08111C] text-[#C6C6C6]">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Role</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-white/10">
                <td className="p-3 font-semibold text-white">{u.name}</td>
                <td className="p-3 font-mono text-[#C6C6C6]">{u.email}</td>
                <td className="p-3 font-mono uppercase text-white">{u.role}</td>
                <td className="p-3 font-mono">
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/admin/users/${u.id}`, {
                        method: 'PATCH',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${token}`,
                        },
                        body: JSON.stringify({ isActive: !u.isActive }),
                      });
                      onRefresh();
                    }}
                    className={`px-2 py-0.5 text-[11px] ${
                      u.isActive ? 'text-emerald-400' : 'text-[#B51220]'
                    }`}
                  >
                    {u.isActive ? 'ACTIVE' : 'DISABLED'}
                  </button>
                </td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/admin/users/${u.id}`, {
                        method: 'DELETE',
                        headers: { Authorization: `Bearer ${token}` },
                      });
                      onRefresh();
                    }}
                    className="text-[#C6C6C6] hover:text-[#B51220]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ==================== CSV EXPORT HELPER ====================
export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const NewsletterExportHeader: React.FC<{
  count: number;
  onExport: () => void;
}> = ({ count, onExport }) => (
  <div className="flex items-center justify-between">
    <p className="font-mono text-xs text-[#C6C6C6]">
      Total Subscribers: <span className="text-white">{count}</span>
    </p>
    <button
      type="button"
      onClick={onExport}
      className="flex items-center gap-2 border border-white/20 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:border-white"
    >
      <Download className="h-3.5 w-3.5" />
      <span>Export CSV</span>
    </button>
  </div>
);
