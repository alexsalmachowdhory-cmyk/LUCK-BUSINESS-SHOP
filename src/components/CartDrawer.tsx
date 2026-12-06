import React from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem, PublicSettings } from '../types/marketplace';
import { formatBDT, getEffectivePrice } from '../lib/formatters';
import { ProductVisual } from './ProductVisual';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  settings: PublicSettings;
  onClose: () => void;
  onUpdateQty: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) =>
      sum + getEffectivePrice(item.product.price, item.product.discountPrice) * item.quantity,
    0
  );
  const hasPhysical = items.some((i) => i.product.productType === 'physical');
  const deliveryFee = hasPhysical ? settings.deliveryPolicy.outsideDhakaFee : 0;
  const codFee = hasPhysical ? settings.deliveryPolicy.codFee : 0;
  const advanceRequired = hasPhysical ? deliveryFee + codFee : subtotal;
  const totalCost = subtotal + deliveryFee + codFee;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
    >
      <div className="bg-white w-full max-w-md h-full flex flex-col border-l border-slate-200 shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-[#0B1E3D] text-white">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-yellow-300" aria-hidden="true" />
            <h2 className="font-display font-bold text-base">
              Shopping Cart ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
              <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <p className="font-display font-semibold text-slate-900">Your cart is empty</p>
              <p className="text-sm text-slate-500 max-w-[28ch]">
                Browse physical gadgets, AI subscriptions, online courses, or digital kits to get started.
              </p>
            </div>
          ) : (
            items.map((item) => {
              const unitPrice = getEffectivePrice(
                item.product.price,
                item.product.discountPrice
              );
              const maxQty = Math.max(1, item.product.stock);
              return (
                <div
                  key={item.product.id}
                  className="flex gap-3.5 pb-4 border-b border-slate-100 last:border-none"
                >
                  <div className="w-20 h-16 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                    <ProductVisual product={item.product} className="w-full h-full" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#0B1E3D] line-clamp-2">
                        {item.product.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.product.id)}
                        aria-label={`Remove ${item.product.name}`}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                      {formatBDT(unitPrice)} each
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center border border-slate-200 rounded-md">
                        <button
                          type="button"
                          onClick={() =>
                            item.quantity > 1
                              ? onUpdateQty(item.product.id, item.quantity - 1)
                              : onRemoveItem(item.product.id)
                          }
                          aria-label="Decrease quantity"
                          className="p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-mono font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= maxQty}
                          onClick={() => onUpdateQty(item.product.id, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-mono font-bold text-[#0B1E3D] tabular-nums">
                        {formatBDT(unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="p-5 border-t border-slate-200 bg-slate-50 space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Product Subtotal</span>
                <span className="font-mono tabular-nums font-medium">{formatBDT(subtotal)}</span>
              </div>
              {hasPhysical && (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery Fee</span>
                    <span className="font-mono tabular-nums">{formatBDT(deliveryFee)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>COD Fee</span>
                    <span className="font-mono tabular-nums">{formatBDT(codFee)}</span>
                  </div>
                </>
              )}
              <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-[#0B1E3D]">
                <span>Estimated Total</span>
                <span className="font-mono tabular-nums">{formatBDT(totalCost)}</span>
              </div>
              <p className="text-xs text-slate-500 tabular-nums">
                {hasPhysical
                  ? `Advance required: ${formatBDT(advanceRequired)} (included in total). Remaining ${formatBDT(subtotal)} payable to courier on delivery.`
                  : 'Digital / course / subscription order: verified advance payment unlocks access.'}
              </p>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="w-full py-3 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Proceed to Guest Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
