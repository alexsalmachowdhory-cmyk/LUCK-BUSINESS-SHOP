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
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 hover:shadow-lg">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
      >
        <ProductVisual
          product={product}
          className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {isSoldOut && (
          <div className="absolute inset-0 bg-slate-900/55 flex items-center justify-center">
            <span className="px-3 py-1 bg-white text-slate-900 text-xs font-bold tracking-wide rounded">
              Sold Out
            </span>
          </div>
        )}
      </button>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
            <span className="truncate">{category?.name || 'Marketplace'}</span>
            <span aria-hidden="true">·</span>
            <span className={isSoldOut ? 'text-rose-600 font-medium' : 'text-slate-600'}>
              {availabilityLabel}
            </span>
            {discountPercent > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-blue-700 font-semibold tabular-nums">-{discountPercent}%</span>
              </>
            )}
          </p>

          <h3 className="text-base font-display font-semibold text-[#0B1E3D] leading-snug line-clamp-2">
            <button
              type="button"
              onClick={() => onSelect(product)}
              className="text-left hover:text-blue-700 transition-colors cursor-pointer"
            >
              {product.name}
            </button>
          </h3>
        </div>

        <div className="pt-2.5 border-t border-slate-100 space-y-3">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-mono font-bold text-[#0B1E3D] tabular-nums">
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
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                isSoldOut
                  ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                  : 'border-[#0B1E3D] text-[#0B1E3D] hover:bg-slate-100 cursor-pointer'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add to Cart</span>
            </button>

            <button
              type="button"
              disabled={isSoldOut}
              onClick={() => onBuyNow(product)}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                isSoldOut
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  : 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white cursor-pointer'
              }`}
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isSoldOut ? 'Sold Out' : 'Buy Now'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
