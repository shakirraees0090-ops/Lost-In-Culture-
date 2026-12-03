import React, { useState } from 'react';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import { Category, Product } from '../../types';
import { fileToResizedDataUrl } from '../../utils/format';

interface AdminProductEditorProps {
  token: string;
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}

const DEFAULT_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

export const AdminProductEditor: React.FC<AdminProductEditorProps> = ({
  token,
  product,
  categories,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState(product?.name || '');
  const [sku, setSku] = useState(product?.sku || '');
  const [categoryId, setCategoryId] = useState<string>(
    product?.categoryId ? String(product.categoryId) : String(categories[0]?.id || '')
  );
  const [gender, setGender] = useState(product?.gender || 'unisex');
  const [originalPrice, setOriginalPrice] = useState(
    String(product?.originalPrice || 2499)
  );
  const [sellingPrice, setSellingPrice] = useState(
    String(product?.sellingPrice || 1899)
  );
  const [description, setDescription] = useState(product?.description || '');
  const [fabricInfo, setFabricInfo] = useState(
    product?.fabricInfo || '100% Super Combed French Terry Cotton · 280 GSM'
  );
  const [washCare, setWashCare] = useState(
    product?.washCare || 'Cold wash inside out. Do not bleach or iron directly on print.'
  );
  const [deliveryInfo, setDeliveryInfo] = useState(
    product?.deliveryInfo || 'Dispatched within 24–48 hours across India.'
  );
  const [videoUrl, setVideoUrl] = useState(product?.videoUrl || '');
  const [tagsText, setTagsText] = useState((product?.tags || []).join(', '));

  const [isFeatured, setIsFeatured] = useState(product?.isFeatured ?? false);
  const [isTrending, setIsTrending] = useState(product?.isTrending ?? false);
  const [isBestSeller, setIsBestSeller] = useState(product?.isBestSeller ?? false);
  const [isNewArrival, setIsNewArrival] = useState(product?.isNewArrival ?? true);
  const [isLimitedDrop, setIsLimitedDrop] = useState(product?.isLimitedDrop ?? false);
  const [isPublished, setIsPublished] = useState(product?.isPublished ?? true);

  const [images, setImages] = useState<Array<{ url: string; alt: string }>>(
    product?.images?.map((i) => ({ url: i.url, alt: i.alt || product.name })) || []
  );
  const [newImageUrl, setNewImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  const [variants, setVariants] = useState<
    Array<{
      id?: number;
      size: string;
      colorName: string;
      colorHex: string;
      stockQty: number;
      lowStockThreshold: number;
    }>
  >(
    product?.variants?.length
      ? product.variants.map((v) => ({
          id: v.id,
          size: v.size,
          colorName: v.colorName,
          colorHex: v.colorHex,
          stockQty: v.stockQty,
          lowStockThreshold: v.lowStockThreshold,
        }))
      : DEFAULT_SIZES.map((s) => ({
          size: s,
          colorName: 'Obsidian Black',
          colorHex: '#050505',
          stockQty: 15,
          lowStockThreshold: 5,
        }))
  );

  const [newColorName, setNewColorName] = useState('Obsidian Black');
  const [newColorHex, setNewColorHex] = useState('#050505');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const mrpNum = Number(originalPrice || 0);
  const sellNum = Number(sellingPrice || 0);
  const autoDiscount =
    mrpNum > 0 && sellNum < mrpNum
      ? Math.round(((mrpNum - sellNum) / mrpNum) * 100)
      : 0;

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError('');
    try {
      const prepared = await fileToResizedDataUrl(file, 1400);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(prepared),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setImages((prev) => [...prev, { url: data.url, alt: name || 'Product' }]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAddColorSet = () => {
    if (!newColorName.trim()) return;
    const toAdd = DEFAULT_SIZES.map((s) => ({
      size: s,
      colorName: newColorName.trim(),
      colorHex: newColorHex || '#050505',
      stockQty: 10,
      lowStockThreshold: 5,
    }));
    setVariants((prev) => [...prev, ...toAdd]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const url = product
        ? `/api/admin/products/${product.id}`
        : '/api/admin/products';
      const method = product ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          sku,
          categoryId: categoryId ? Number(categoryId) : null,
          gender,
          originalPrice: Number(originalPrice),
          sellingPrice: Number(sellingPrice),
          description,
          fabricInfo,
          washCare,
          deliveryInfo,
          videoUrl,
          tags: tagsText
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          isFeatured,
          isTrending,
          isBestSeller,
          isNewArrival,
          isLimitedDrop,
          isPublished,
          images,
          variants,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to save product.');
        setSaving(false);
        return;
      }
      onSaved();
    } catch {
      setError('Network error saving product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 p-4 backdrop-blur-md">
      <div className="mx-auto max-w-4xl border border-white/15 bg-[#050505] p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h3 className="font-display text-lg font-bold tracking-wider text-white">
            {product ? `EDIT PRODUCT · ${product.sku}` : 'ADD NEW PRODUCT'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-[#C6C6C6] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#C6C6C6]">Product Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C6C6C6]">SKU *</label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="LIC-TEE-010"
                className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 font-mono text-sm uppercase text-white focus:border-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs text-[#C6C6C6]">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C6C6C6]">Target Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
              >
                <option value="unisex">Unisex</option>
                <option value="men">Men</option>
                <option value="women">Women</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C6C6C6]">Original MRP (₹) *</label>
              <input
                type="number"
                required
                min={1}
                value={originalPrice}
                onChange={(e) => setOriginalPrice(e.target.value)}
                className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 font-mono text-sm text-white focus:border-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C6C6C6]">
                Selling Price (₹) · <span className="text-emerald-400">-{autoDiscount}%</span>
              </label>
              <input
                type="number"
                required
                min={1}
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 font-mono text-sm text-white focus:border-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#C6C6C6]">Product Description *</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs text-[#C6C6C6]">Fabric Info</label>
              <input
                type="text"
                value={fabricInfo}
                onChange={(e) => setFabricInfo(e.target.value)}
                className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 text-xs text-white focus:border-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C6C6C6]">Wash Instructions</label>
              <input
                type="text"
                value={washCare}
                onChange={(e) => setWashCare(e.target.value)}
                className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 text-xs text-white focus:border-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C6C6C6]">Tags (comma separated)</label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Oversized, 280 GSM, Drop 01"
                className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-2 text-xs text-white focus:border-white focus:outline-none"
              />
            </div>
          </div>

          {/* Visibility Flags */}
          <div className="flex flex-wrap gap-4 border border-white/10 bg-[#08111C]/40 p-4 text-xs">
            {[
              ['Published', isPublished, setIsPublished],
              ['New Arrival', isNewArrival, setIsNewArrival],
              ['Featured', isFeatured, setIsFeatured],
              ['Trending', isTrending, setIsTrending],
              ['Best Seller', isBestSeller, setIsBestSeller],
              ['Limited Drop', isLimitedDrop, setIsLimitedDrop],
            ].map(([label, val, setter]) => (
              <label key={String(label)} className="flex items-center gap-2 cursor-pointer text-white">
                <input
                  type="checkbox"
                  checked={Boolean(val)}
                  onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
                  className="accent-[#B51220]"
                />
                <span>{String(label)}</span>
              </label>
            ))}
          </div>

          {/* Product Images */}
          <div className="space-y-3 border border-white/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-widest text-white">
                Product Images ({images.length})
              </h4>
              <label className="flex cursor-pointer items-center gap-2 border border-white/20 bg-[#08111C] px-3 py-1.5 text-xs text-white hover:border-white">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadImage}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Or paste image path/URL (e.g. /src/assets/images/...)"
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                className="flex-1 border border-white/15 bg-[#08111C] px-3 py-1.5 text-xs text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newImageUrl.trim()) return;
                  setImages((prev) => [...prev, { url: newImageUrl.trim(), alt: name }]);
                  setNewImageUrl('');
                }}
                className="border border-white/20 px-3 py-1.5 text-xs text-white hover:bg-white hover:text-[#050505]"
              >
                Add URL
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {images.map((img, idx) => (
                <div key={idx} className="group relative aspect-square border border-white/10 bg-[#08111C]">
                  <img
                    src={img.url}
                    alt={img.alt}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setImages((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute right-1 top-1 bg-black/80 p-1 text-white hover:text-[#B51220]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <label className="block text-xs text-[#C6C6C6]">Product Video URL (optional)</label>
              <input
                type="text"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full border border-white/15 bg-[#08111C] px-3 py-1.5 text-xs text-white focus:outline-none"
              />
            </div>
          </div>

          {/* Variants & Stock Matrix */}
          <div className="space-y-3 border border-white/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className="text-xs font-bold uppercase tracking-widest text-white">
                Size & Colour Stock Matrix ({variants.length} Variants)
              </h4>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Colour Name"
                  value={newColorName}
                  onChange={(e) => setNewColorName(e.target.value)}
                  className="w-32 border border-white/15 bg-[#08111C] px-2.5 py-1 text-xs text-white"
                />
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  className="h-7 w-9 cursor-pointer border border-white/15 bg-transparent"
                />
                <button
                  type="button"
                  onClick={handleAddColorSet}
                  className="flex items-center gap-1 border border-white/20 px-2.5 py-1 text-xs text-white hover:bg-white hover:text-[#050505]"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add S–XXL Set</span>
                </button>
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#08111C] text-[#C6C6C6]">
                  <tr>
                    <th className="p-2">Colour</th>
                    <th className="p-2">Size</th>
                    <th className="p-2">Stock Qty</th>
                    <th className="p-2">Low Alert</th>
                    <th className="p-2 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody>
                  {variants.map((v, idx) => (
                    <tr key={idx} className="border-t border-white/10">
                      <td className="p-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-3 w-3 border border-white/30"
                            style={{ backgroundColor: v.colorHex }}
                          />
                          <input
                            type="text"
                            value={v.colorName}
                            onChange={(e) => {
                              const next = [...variants];
                              next[idx].colorName = e.target.value;
                              setVariants(next);
                            }}
                            className="w-28 bg-transparent text-white focus:outline-none"
                          />
                        </div>
                      </td>
                      <td className="p-2 font-mono">
                        <select
                          value={v.size}
                          onChange={(e) => {
                            const next = [...variants];
                            next[idx].size = e.target.value;
                            setVariants(next);
                          }}
                          className="bg-[#08111C] px-2 py-1 text-white"
                        >
                          {['S', 'M', 'L', 'XL', 'XXL', 'ONE SIZE'].map((sz) => (
                            <option key={sz} value={sz}>
                              {sz}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min={0}
                          value={v.stockQty}
                          onChange={(e) => {
                            const next = [...variants];
                            next[idx].stockQty = Number(e.target.value);
                            setVariants(next);
                          }}
                          className="w-20 border border-white/15 bg-[#08111C] px-2 py-1 font-mono text-white tabular-nums"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min={1}
                          value={v.lowStockThreshold}
                          onChange={(e) => {
                            const next = [...variants];
                            next[idx].lowStockThreshold = Number(e.target.value);
                            setVariants(next);
                          }}
                          className="w-16 border border-white/15 bg-[#08111C] px-2 py-1 font-mono text-white tabular-nums"
                        />
                      </td>
                      <td className="p-2 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setVariants((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-[#C6C6C6] hover:text-[#B51220]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {error && (
            <div className="border border-[#B51220] bg-[#B51220]/15 p-3 text-xs text-white">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="border border-white/20 px-5 py-2.5 text-xs font-semibold uppercase tracking-widest text-[#C6C6C6] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-[#B51220] px-6 py-2.5 text-xs font-bold uppercase tracking-widest text-white hover:bg-[#990e1a] disabled:opacity-50"
            >
              {saving ? 'Saving...' : product ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
