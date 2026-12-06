import React from 'react';
import { ShoppingCart, Zap } from 'lucide-react';
import type { Category, Product } from '../types/marketplace';
import { formatBDT, getDiscountPercent, getEffectivePrice } from '../lib/formatters';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  category?: Category;
  onSelect: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onBuyNow: (product: Product) => void;
}

export function ProductCard({
  product,
  category,
  onSelect,
  onAddToCart,
  onBuyNow,
}: ProductCardProps) {
  const effectivePrice = getEffectivePrice(product.price, product.discountPrice);
  const discountPercent = getDiscountPercent(product.price, product.discountPrice);
  const isSoldOut = product.status === 'sold_out' || product.stock <= 0;

  const availabilityLabel = isSoldOut
    ? 'Sold Out'
    : product.productType === 'physical'
    ? `${product.stock} in stock`
    : 'Available';

  return (
    <article className="group bg-white border border-blue-100/90 hover:border-blue-300 rounded-2xl overflow-hidden flex flex-col shadow-xs transition-all duration-200 hover:-translate-y-1 hover:shadow-xl">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-[4/3] w-full bg-gradient-to-br from-slate-50 to-blue-50/40 overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
      >
        <ProductVisual
          product={product}
          className="w-full h-full transition-transform duration-300 group-hover:scale-[1.04]"
        />
        {discountPercent > 0 && !isSoldOut && (
          <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#DC2626] to-[#F97316] text-white text-[11px] font-extrabold shadow-sm tabular-nums">
            -{discountPercent}% OFF
          </span>
        )}
        {product.isNewArrival && !isSoldOut && (
          <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-[#FACC15] text-[#061A3E] text-[10px] font-extrabold shadow-xs">
            NEW
          </span>
        )}
        {isSoldOut && (
          <div className="absolute inset-0 bg-slate-900/55 flex items-center justify-center">
            <span className="px-3 py-1 bg-white text-slate-900 text-xs font-bold tracking-wide rounded-full">
              Sold Out
            </span>
          </div>
        )}
      </button>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
            <span className="font-semibold text-[#1D4ED8] truncate">
              {category?.name || 'Marketplace'}
            </span>
            <span aria-hidden="true">·</span>
            <span className={isSoldOut ? 'text-rose-600 font-semibold' : 'text-emerald-700 font-medium'}>
              {availabilityLabel}
            </span>
          </p>

          <h3 className="text-base font-display font-bold text-[#061A3E] leading-snug line-clamp-2">
            <button
              type="button"
              onClick={() => onSelect(product)}
              className="text-left hover:text-[#1D4ED8] transition-colors cursor-pointer"
            >
              {product.name}
            </button>
          </h3>
        </div>

        <div className="pt-2.5 border-t border-slate-100 space-y-3">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-mono font-extrabold text-[#061A3E] tabular-nums">
              {formatBDT(effectivePrice)}
            </span>
            {discountPercent > 0 && (
              <span className="text-xs font-mono text-slate-400 line-through tabular-nums">
                {formatBDT(product.price)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isSoldOut}
              onClick={() => onAddToCart(product)}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap ${
                isSoldOut
                  ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                  : 'border-[#08245B] text-[#08245B] hover:bg-blue-50 cursor-pointer'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add to Cart</span>
            </button>

            <button
              type="button"
              disabled={isSoldOut}
              onClick={() => onBuyNow(product)}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shadow-xs ${
                isSoldOut
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-[#0B2C6F] to-[#1D63DC] hover:from-[#1D4ED8] hover:to-[#2563EB] text-white cursor-pointer'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-[#FACC15]" aria-hidden="true" />
              <span>{isSoldOut ? 'Sold Out' : 'Buy Now'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
