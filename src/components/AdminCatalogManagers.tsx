import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Category, Coupon, Product, ProductStatus, ProductType } from '../types/marketplace';
import { formatBDT, safeReadJson } from '../lib/formatters';
import { prepareProductImageUrl } from '../lib/imageUploadHelper';
import {
  AI_DEFAULT_IMAGE,
  COURSE_DEFAULT_IMAGE,
  DIGITAL_DEFAULT_IMAGE,
  normalizeProductImages,
} from './ProductVisual';

interface ProductManagerProps {
  products: Product[];
  categories: Category[];
  filterType?: ProductType;
  title: string;
  adminFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onRefresh: () => Promise<void>;
}

export function AdminProductManager({
  products,
  categories,
  filterType,
  title,
  adminFetch,
  onRefresh,
}: ProductManagerProps) {
  const [editing, setEditing] = useState<Partial<Product> & { protectedStoragePath?: string } | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [error, setError] = useState('');

  const filtered = filterType
    ? products.filter((p) => p.productType === filterType)
    : products;

  const openNew = () => {
    setError('');
    setEditing({
      name: '',
      description: '',
      categoryId:
        filterType === 'ai_subscription'
          ? 'cat-ai-subs'
          : filterType === 'online_course'
          ? 'cat-courses'
          : filterType === 'digital'
          ? 'cat-digital'
          : categories[0]?.id || 'cat-electronics',
      productType: filterType || 'physical',
      price: 1000,
      discountPrice: undefined,
      costPrice: undefined,
      stock: filterType && filterType !== 'physical' ? 100 : 10,
      images: [],
      featured: false,
      isNewArrival: false,
      isSpecialOffer: false,
      status: 'active',
    });
  };

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || !editing) return;
    setUploading(true);
    setError('');
    try {
      const nextImages = [...normalizeProductImages(editing.images)];
      const folder =
        editing.productType === 'online_course' ? 'public/courses' : 'public/products';
      for (const file of Array.from(files)) {
        if (nextImages.length >= 6) break;
        const imageUrl = await prepareProductImageUrl(file, folder);
        nextImages.push(imageUrl);
      }
      setEditing({ ...editing, images: nextImages });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleAddImageUrl = () => {
    if (!editing) return;
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://') && !trimmed.startsWith('/')) {
      setError('Please enter a valid image URL starting with https:// or http://');
      return;
    }
    const nextImages = [...normalizeProductImages(editing.images), trimmed].slice(0, 6);
    setEditing({ ...editing, images: nextImages });
    setImageUrlInput('');
    setError('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...editing,
        price: Number(editing.price || 0),
        discountPrice: editing.discountPrice ? Number(editing.discountPrice) : undefined,
        costPrice: editing.costPrice ? Number(editing.costPrice) : undefined,
        stock: Number(editing.stock ?? 0),
      };
      const res = await adminFetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const parsed = await safeReadJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(parsed.data?.error || 'Could not save product.');
      setEditing(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await adminFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
    if (res.ok) await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#0B1E3D]">{title}</h2>
          <p className="text-xs text-slate-500">{filtered.length} items</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Item</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 className="font-display font-bold text-sm text-[#0B1E3D]">
              {editing.id ? 'Edit Product' : 'Create Product'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {error && <p className="text-xs text-rose-700 font-medium">{error}</p>}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={editing.name || ''}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Type *
              </label>
              <select
                value={editing.productType || 'physical'}
                onChange={(e) =>
                  setEditing({ ...editing, productType: e.target.value as ProductType })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="physical">Physical Product</option>
                <option value="ai_subscription">AI Subscription</option>
                <option value="online_course">Online Course</option>
                <option value="digital">Digital Product</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description *
            </label>
            <textarea
              required
              rows={3}
              value={editing.description || ''}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Regular Price (৳) *
              </label>
              <input
                type="number"
                required
                min={0}
                value={editing.price ?? 0}
                onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Discount Price (৳)
              </label>
              <input
                type="number"
                min={0}
                value={editing.discountPrice ?? ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    discountPrice: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Stock Quantity *
              </label>
              <input
                type="number"
                required
                min={0}
                value={editing.stock ?? 0}
                onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={editing.categoryId || ''}
                onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={editing.status || 'active'}
                onChange={(e) =>
                  setEditing({ ...editing, status: e.target.value as ProductStatus })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="sold_out">Sold Out</option>
              </select>
            </div>
          </div>

          {/* Type-Specific Fields */}
          {editing.productType === 'ai_subscription' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
              <input
                type="text"
                placeholder="Service Name (e.g. ChatGPT)"
                value={editing.serviceName || ''}
                onChange={(e) => setEditing({ ...editing, serviceName: e.target.value })}
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded"
              />
              <input
                type="text"
                placeholder="Plan Name (e.g. Plus Monthly)"
                value={editing.planName || ''}
                onChange={(e) => setEditing({ ...editing, planName: e.target.value })}
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded"
              />
              <input
                type="text"
                placeholder="Duration (e.g. 1 Month)"
                value={editing.duration || ''}
                onChange={(e) => setEditing({ ...editing, duration: e.target.value })}
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded"
              />
              <input
                type="text"
                placeholder="Delivery Instructions"
                value={editing.deliveryInstructions || ''}
                onChange={(e) => setEditing({ ...editing, deliveryInstructions: e.target.value })}
                className="md:col-span-3 px-3 py-2 text-xs bg-white border border-slate-300 rounded"
              />
            </div>
          )}

          {editing.productType === 'online_course' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
              <input
                type="text"
                placeholder="Instructor Name"
                value={editing.instructorName || ''}
                onChange={(e) => setEditing({ ...editing, instructorName: e.target.value })}
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded"
              />
              <input
                type="text"
                placeholder="Duration (e.g. 14 Hours)"
                value={editing.courseDuration || ''}
                onChange={(e) => setEditing({ ...editing, courseDuration: e.target.value })}
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded"
              />
              <input
                type="text"
                placeholder="Language (e.g. Bengali)"
                value={editing.courseLanguage || ''}
                onChange={(e) => setEditing({ ...editing, courseLanguage: e.target.value })}
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded"
              />
            </div>
          )}

          {editing.productType === 'digital' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
              <input
                type="text"
                placeholder="Format (e.g. ZIP / PDF)"
                value={editing.digitalFormat || ''}
                onChange={(e) => setEditing({ ...editing, digitalFormat: e.target.value })}
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded"
              />
              <input
                type="text"
                placeholder="File Size (e.g. 120 MB)"
                value={editing.fileSizeLabel || ''}
                onChange={(e) => setEditing({ ...editing, fileSizeLabel: e.target.value })}
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded"
              />
              <input
                type="text"
                placeholder="Protected Storage Path"
                value={editing.protectedStoragePath || ''}
                onChange={(e) => setEditing({ ...editing, protectedStoragePath: e.target.value })}
                className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded"
              />
            </div>
          )}

          {/* Multiple Images / Course Thumbnail Upload */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-700">
              {editing.productType === 'online_course'
                ? 'Course Thumbnail & Gallery Photos'
                : 'Product Images (Multiple Supported)'}
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {normalizeProductImages(editing.images).map((url, idx) => (
                <div key={idx} className="relative w-20 h-16 rounded-lg border border-slate-200 overflow-hidden bg-slate-100">
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        images: normalizeProductImages(editing.images).filter((_, i) => i !== idx),
                      })
                    }
                    className="absolute top-0.5 right-0.5 bg-slate-900/80 text-white rounded p-0.5 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}

              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-slate-300 hover:border-blue-600 text-xs font-medium text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? 'Processing...' : 'Upload Photo(s)'}</span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handleImageUpload(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  const preset =
                    editing.productType === 'online_course'
                      ? COURSE_DEFAULT_IMAGE
                      : editing.productType === 'ai_subscription'
                      ? AI_DEFAULT_IMAGE
                      : DIGITAL_DEFAULT_IMAGE;
                  setEditing({
                    ...editing,
                    images: [...normalizeProductImages(editing.images), preset],
                  });
                }}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Use Studio Cover Photo
              </button>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 max-w-xl pt-1">
              <input
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddImageUrl();
                  }
                }}
                placeholder="Or paste direct image URL (https://...)"
                className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Add Image URL
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.featured)}
                  onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                />
                <span>Featured Product</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.isNewArrival)}
                  onChange={(e) => setEditing({ ...editing, isNewArrival: e.target.checked })}
                />
                <span>New Arrival</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.isSpecialOffer)}
                  onChange={(e) => setEditing({ ...editing, isSpecialOffer: e.target.checked })}
                />
                <span>Special Offer</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={saving || uploading}
              className="px-5 py-2 rounded-lg bg-[#0B1E3D] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {uploading ? 'Processing Image...' : saving ? 'Saving...' : 'Save Product'}
            </button>
          </div>
        </form>
      )}

      {/* Products Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Product</th>
              <th className="px-4 py-3 font-semibold">Type</th>
              <th className="px-4 py-3 font-semibold text-right">Price</th>
              <th className="px-4 py-3 font-semibold text-right">Stock</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((p) => {
              const thumb = normalizeProductImages(p.images)[0];
              return (
              <tr key={p.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-medium text-[#0B1E3D]">
                  <div className="flex items-center gap-3">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={p.name}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-[10px] text-slate-400 shrink-0">
                        No Pic
                      </div>
                    )}
                    <div>
                      <p className="line-clamp-1">{p.name}</p>
                      <p className="text-slate-400 font-mono text-[11px]">{p.sku || p.id}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">{p.productType}</td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {p.discountPrice ? (
                    <span>
                      <strong>{formatBDT(p.discountPrice)}</strong>{' '}
                      <span className="line-through text-slate-400">{formatBDT(p.price)}</span>
                    </span>
                  ) : (
                    formatBDT(p.price)
                  )}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">{p.stock}</td>
                <td className="px-4 py-3">
                  <span
                    className={`font-semibold ${
                      p.status === 'active'
                        ? 'text-emerald-700'
                        : p.status === 'sold_out'
                        ? 'text-rose-700'
                        : 'text-slate-500'
                    }`}
                  >
                    {p.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setEditing(p)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(p.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-200 hover:bg-rose-50 text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface CategoryManagerProps {
  categories: Category[];
  adminFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onRefresh: () => Promise<void>;
}

export function AdminCategoryManager({
  categories,
  adminFetch,
  onRefresh,
}: CategoryManagerProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [editId, setEditId] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: editId || undefined, name, description }),
    });
    if (res.ok) {
      setName('');
      setDescription('');
      setEditId(null);
      await onRefresh();
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= categories.length) return;
    const copy = [...categories];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    await adminFetch('/api/admin/categories/reorder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: copy.map((c) => c.id) }),
    });
    await onRefresh();
  };

  const handleDelete = async (id: string) => {
    const res = await adminFetch(`/api/admin/categories/${id}`, { method: 'DELETE' });
    if (res.ok) await onRefresh();
  };

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-display font-bold text-[#0B1E3D]">Category Management</h2>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Category Name"
          className="md:col-span-4 px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description"
          className="md:col-span-6 px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <button
          type="submit"
          className="md:col-span-2 px-4 py-2 rounded-lg bg-[#0B1E3D] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
        >
          {editId ? 'Update' : 'Add Category'}
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {categories.map((cat, idx) => (
          <div key={cat.id} className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
            <div>
              <p className="font-semibold text-[#0B1E3D]">
                <span className="font-mono text-xs text-slate-400 mr-2">#{cat.order}</span>
                {cat.name}
              </p>
              <p className="text-xs text-slate-500">{cat.description}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleMove(idx, -1)}
                disabled={idx === 0}
                className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleMove(idx, 1)}
                disabled={idx === categories.length - 1}
                className="p-1.5 rounded border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditId(cat.id);
                  setName(cat.name);
                  setDescription(cat.description);
                }}
                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(cat.id)}
                className="p-1.5 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface CouponManagerProps {
  coupons: Coupon[];
  adminFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onRefresh: () => Promise<void>;
}

export function AdminCouponManager({ coupons, adminFetch, onRefresh }: CouponManagerProps) {
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'fixed' | 'percent'>('fixed');
  const [discountValue, setDiscountValue] = useState(100);
  const [minOrderAmount, setMinOrderAmount] = useState(500);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/api/admin/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, discountType, discountValue, minOrderAmount, maxUses: 500 }),
    });
    if (res.ok) {
      setCode('');
      await onRefresh();
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-display font-bold text-[#0B1E3D]">Coupons & Offers</h2>
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3"
      >
        <input
          type="text"
          required
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Code (e.g. EID200)"
          className="px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg"
        />
        <select
          value={discountType}
          onChange={(e) => setDiscountType(e.target.value as 'fixed' | 'percent')}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="fixed">Fixed (৳)</option>
          <option value="percent">Percent (%)</option>
        </select>
        <input
          type="number"
          min={1}
          value={discountValue}
          onChange={(e) => setDiscountValue(Number(e.target.value))}
          placeholder="Value"
          className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
        />
        <input
          type="number"
          min={0}
          value={minOrderAmount}
          onChange={(e) => setMinOrderAmount(Number(e.target.value))}
          placeholder="Min Order (৳)"
          className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
        >
          Create Coupon
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {coupons.map((c) => (
          <div key={c.id} className="px-4 py-3 flex items-center justify-between text-xs">
            <div>
              <p className="font-mono font-bold text-sm text-[#0B1E3D]">{c.code}</p>
              <p className="text-slate-500">
                {c.discountType === 'percent' ? `${c.discountValue}%` : formatBDT(c.discountValue)}{' '}
                off · Min {formatBDT(c.minOrderAmount)} · Used {c.usedCount}/{c.maxUses}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await adminFetch(`/api/admin/coupons/${c.id}`, { method: 'DELETE' });
                await onRefresh();
              }}
              className="p-1.5 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
