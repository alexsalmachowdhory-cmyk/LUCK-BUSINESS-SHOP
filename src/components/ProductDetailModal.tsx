import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Globe,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import type { Category, Product, PublicSettings } from '../types/marketplace';
import { formatBDT, getDiscountPercent, getEffectivePrice } from '../lib/formatters';
import { normalizeProductImages, ProductVisual } from './ProductVisual';

interface ProductDetailModalProps {
  product: Product;
  category?: Category;
  settings: PublicSettings;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
}

export function ProductDetailModal({
  product,
  category,
  settings,
  onClose,
  onAddToCart,
  onBuyNow,
}: ProductDetailModalProps) {
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const effectivePrice = getEffectivePrice(product.price, product.discountPrice);
  const discountPercent = getDiscountPercent(product.price, product.discountPrice);
  const isSoldOut = product.status === 'sold_out' || product.stock <= 0;
  const maxQty = Math.max(1, product.stock);
  const images = normalizeProductImages(product.images);
  const advanceTotal =
    settings.deliveryPolicy.outsideDhakaFee + settings.deliveryPolicy.codFee;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full overflow-hidden shadow-2xl my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="text-xs text-slate-600 flex items-center gap-2">
            <span>{category?.name || 'Catalog'}</span>
            {product.sku && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{product.sku}</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-6 max-h-[82vh] overflow-y-auto">
          {/* Left Image Gallery */}
          <div className="md:col-span-6 space-y-3">
            <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
              {images.length > 0 ? (
                <img
                  src={images[selectedImageIdx] || images[0]}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <ProductVisual product={product} className="w-full h-full" />
              )}
            </div>

            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-2">
                {images.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`aspect-[4/3] rounded-lg overflow-hidden border-2 cursor-pointer ${
                      selectedImageIdx === idx
                        ? 'border-blue-700'
                        : 'border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.name} preview ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="md:col-span-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-blue-700">
                  {product.productType === 'ai_subscription'
                    ? `${product.serviceName || 'AI Service'} · ${product.duration || 'Monthly'}`
                    : product.productType === 'online_course'
                    ? 'Online Course'
                    : product.productType === 'digital'
                    ? 'Digital Download'
                    : 'Physical Product'}
                </p>
                <h2 className="text-2xl font-display font-bold text-[#0B1E3D] mt-1">
                  {product.name}
                </h2>
              </div>

              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-mono font-bold text-[#0B1E3D] tabular-nums">
                  {formatBDT(effectivePrice)}
                </span>
                {discountPercent > 0 && (
                  <>
                    <span className="text-sm font-mono text-slate-400 line-through tabular-nums">
                      {formatBDT(product.price)}
                    </span>
                    <span className="text-xs font-semibold text-blue-700">
                      Save {discountPercent}%
                    </span>
                  </>
                )}
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>

              {/* Specialized details by product type */}
              {product.productType === 'ai_subscription' && (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-700">
                  <p className="font-semibold text-[#0B1E3D]">
                    Plan: {product.planName || product.name} · Duration: {product.duration}
                  </p>
                  {product.deliveryInstructions && <p>{product.deliveryInstructions}</p>}
                  {product.complianceNote && (
                    <p className="text-slate-500 flex items-start gap-1.5 pt-1 border-t border-slate-200">
                      <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                      <span>{product.complianceNote}</span>
                    </p>
                  )}
                </div>
              )}

              {product.productType === 'online_course' && (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5 text-xs text-slate-700">
                  <div className="flex flex-wrap gap-4 text-slate-700 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-blue-700" />
                      {product.instructorName || settings.ownerName}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-blue-700" />
                      {product.courseDuration}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-blue-700" />
                      {product.courseLanguage}
                    </span>
                  </div>
                  {product.courseDetails && product.courseDetails.length > 0 && (
                    <ul className="space-y-1 pt-2 border-t border-slate-200">
                      {product.courseDetails.map((item, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {product.productType === 'digital' && (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs text-slate-700">
                  <p className="font-semibold text-[#0B1E3D]">
                    Format: {product.digitalFormat || 'Digital Archive'} · Size:{' '}
                    {product.fileSizeLabel || 'Verified'}
                  </p>
                  <p className="flex items-start gap-1.5 text-slate-600">
                    <Lock className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                    <span>
                      Protected download unlocks automatically in Order Tracking once Admin verifies your payment.
                    </span>
                  </p>
                </div>
              )}

              {product.productType === 'physical' && (
                <div className="p-3.5 rounded-lg bg-blue-50/70 border border-blue-200 text-xs text-slate-700 space-y-1">
                  <p className="font-semibold text-[#0B1E3D]">
                    Delivery & COD Policy (Included in Total)
                  </p>
                  <p className="tabular-nums">
                    Delivery fee ৳{settings.deliveryPolicy.outsideDhakaFee} + COD fee ৳
                    {settings.deliveryPolicy.codFee} = <strong>৳{advanceTotal} Advance</strong>.
                    Remaining product price ({formatBDT(effectivePrice * quantity)}) is collected by courier on delivery.
                  </p>
                </div>
              )}
            </div>

            {/* Quantity & Action Buttons */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Quantity</span>
                <div className="inline-flex items-center border border-slate-300 rounded-lg bg-white">
                  <button
                    type="button"
                    disabled={quantity <= 1 || isSoldOut}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="p-2 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-4 text-sm font-mono font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={quantity >= maxQty || isSoldOut}
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    aria-label="Increase quantity"
                    className="p-2 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isSoldOut}
                  onClick={() => {
                    onAddToCart(product, quantity);
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-[#0B1E3D] text-[#0B1E3D] hover:bg-slate-100 font-semibold text-sm transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>Add to Cart</span>
                </button>

                <button
                  type="button"
                  disabled={isSoldOut}
                  onClick={() => onBuyNow(product, quantity)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold text-sm transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <span>{isSoldOut ? 'Sold Out' : 'Checkout Now'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
