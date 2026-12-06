import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Tag,
  Upload,
  X,
} from 'lucide-react';
import type { CartItem, PaymentMethodConfig, PublicSettings } from '../types/marketplace';
import { formatBDT, getEffectivePrice, sanitizeExternalUrl } from '../lib/formatters';

const BD_DISTRICTS = [
  'Dhaka', 'Chattogram', 'Gazipur', 'Narayanganj', 'Sylhet', 'Rajshahi', 'Khulna',
  'Barishal', 'Rangpur', 'Mymensingh', 'Cumilla', 'Bogura', 'Jashore', 'Cox\'s Bazar',
  'Brahmanbaria', 'Tangail', 'Narsingdi', 'Dinajpur', 'Feni', 'Noakhali', 'Pabna',
  'Sirajganj', 'Kushtia', 'Faridpur', 'Jamalpur', 'Bhola', 'Patuakhali', 'Satkhira',
  'Habiganj', 'Moulvibazar', 'Sunamganj', 'Kishoreganj', 'Manikganj', 'Munshiganj',
  'Netrokona', 'Sherpur', 'Chandpur', 'Lakshmipur', 'Rangamati', 'Bandarban', 'Khagrachhari',
  'Chapainawabganj', 'Joypurhat', 'Naogaon', 'Natore', 'Bagerhat', 'Chuadanga',
  'Jhenaidah', 'Magura', 'Meherpur', 'Narail', 'Barguna', 'Jhalokathi', 'Pirojpur',
  'Gaibandha', 'Kurigram', 'Lalmonirhat', 'Nilphamari', 'Panchagarh', 'Thakurgaon',
  'Gopalganj', 'Madaripur', 'Rajbari', 'Shariatpur',
];

interface OrderSuccessReceipt {
  orderId: string;
  status: string;
  paymentStatus: string;
  subtotal: number;
  couponDiscount: number;
  deliveryFee: number;
  codFee: number;
  advancePaymentRequired: number;
  remainingCodAmount: number;
  totalCost: number;
  whatsappUrl: string;
}

interface CheckoutModalProps {
  items: CartItem[];
  paymentMethods: PaymentMethodConfig[];
  settings: PublicSettings;
  onClose: () => void;
  onOrderCompleted: (orderId: string) => void;
  onNavigateTrack: (orderId: string) => void;
}

export function CheckoutModal({
  items,
  paymentMethods,
  settings,
  onClose,
  onOrderCompleted,
  onNavigateTrack,
}: CheckoutModalProps) {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [district, setDistrict] = useState('Dhaka');
  const [upazila, setUpazila] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [instructions, setInstructions] = useState('');
  const [paymentMethodId, setPaymentMethodId] = useState(paymentMethods[0]?.id || 'pm-bkash');
  const [transactionId, setTransactionId] = useState('');
  const [paymentSenderNumber, setPaymentSenderNumber] = useState('');
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(
    null
  );
  const [couponMessage, setCouponMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<OrderSuccessReceipt | null>(null);

  const subtotal = items.reduce(
    (sum, item) =>
      sum + getEffectivePrice(item.product.price, item.product.discountPrice) * item.quantity,
    0
  );
  const hasPhysical = items.some((i) => i.product.productType === 'physical');
  const isDhaka = district.trim().toLowerCase() === 'dhaka';
  const deliveryFee = hasPhysical
    ? isDhaka
      ? settings.deliveryPolicy.insideDhakaFee
      : settings.deliveryPolicy.outsideDhakaFee
    : 0;
  const codFee = hasPhysical ? settings.deliveryPolicy.codFee : 0;
  const discount = appliedCoupon ? appliedCoupon.discount : 0;
  const netProduct = Math.max(0, subtotal - discount);
  const totalCost = netProduct + deliveryFee + codFee;
  const advancePayment = hasPhysical ? deliveryFee + codFee : netProduct;
  const remainingCod = Math.max(0, totalCost - advancePayment);

  const selectedMethod = paymentMethods.find((m) => m.id === paymentMethodId);

  const handleApplyCoupon = async () => {
    setCouponMessage('');
    if (!couponInput.trim()) return;
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput.trim(), subtotal }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAppliedCoupon(null);
        setCouponMessage(data.error || 'Invalid coupon.');
        return;
      }
      setAppliedCoupon({ code: data.code, discount: data.discount });
      setCouponMessage(`Applied ${data.code}: -${formatBDT(data.discount)}`);
    } catch {
      setCouponMessage('Could not validate coupon right now.');
    }
  };

  const handleProofUpload = async (file: File) => {
    if (file.size > 4 * 1024 * 1024) {
      setError('Payment proof screenshot must be 4MB or smaller.');
      return;
    }
    setUploadingProof(true);
    setError('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/payments/upload-proof', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, fileName: file.name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      setPaymentProofUrl(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload proof image.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          phone,
          district,
          upazila,
          fullAddress,
          instructions,
          paymentMethodId,
          transactionId,
          paymentSenderNumber,
          paymentProofUrl,
          couponCode: appliedCoupon?.code || '',
          items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to place order.');
      }
      setReceipt(data);
      onOrderCompleted(data.orderId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout error.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Guest Checkout"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full overflow-hidden shadow-2xl my-auto">
        <div className="px-6 py-4 bg-[#0B1E3D] text-white flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-lg">
              {receipt ? 'Order Submitted Successfully' : 'Express Guest Checkout'}
            </h2>
            <p className="text-xs text-blue-200">
              No account or registration required · Secure server-side pricing
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {receipt ? (
          <div className="p-6 sm:p-8 space-y-6 max-h-[82vh] overflow-y-auto">
            <div className="flex items-start gap-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-display font-bold text-emerald-950">
                  Order Saved · ID:{' '}
                  <span className="font-mono select-all">{receipt.orderId}</span>
                </p>
                <p className="text-sm text-emerald-900">
                  Initial status: <strong>{receipt.status}</strong> · Payment:{' '}
                  <strong>{receipt.paymentStatus}</strong>. Save your Order ID and mobile number to track status anytime.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-5 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5 text-sm">
                <h3 className="font-display font-bold text-[#0B1E3D]">Verified Cost Breakdown</h3>
                <div className="flex justify-between text-slate-600">
                  <span>Product Price</span>
                  <span className="font-mono tabular-nums">{formatBDT(receipt.subtotal)}</span>
                </div>
                {receipt.couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon Discount</span>
                    <span className="font-mono tabular-nums">-{formatBDT(receipt.couponDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Delivery Fee</span>
                  <span className="font-mono tabular-nums">{formatBDT(receipt.deliveryFee)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>COD Fee</span>
                  <span className="font-mono tabular-nums">{formatBDT(receipt.codFee)}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-[#0B1E3D]">
                  <span>Total Customer Cost</span>
                  <span className="font-mono tabular-nums">{formatBDT(receipt.totalCost)}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 space-y-1 text-xs">
                  <div className="flex justify-between font-semibold text-blue-800">
                    <span>Advance Payment (Included)</span>
                    <span className="font-mono tabular-nums">
                      {formatBDT(receipt.advancePaymentRequired)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-slate-700">
                    <span>Remaining COD on Delivery</span>
                    <span className="font-mono tabular-nums">
                      {formatBDT(receipt.remainingCodAmount)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-xl border border-blue-200 bg-blue-50/70 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <h3 className="font-display font-bold text-[#0B1E3D] flex items-center gap-2">
                    <MessageCircle className="w-5 h-5 text-emerald-600" />
                    <span>Confirm via WhatsApp</span>
                  </h3>
                  <p className="text-sm text-slate-700">
                    Your order is safely stored in our database. Click below to open WhatsApp with your prefilled order summary and press <strong>Send</strong> to notify {settings.ownerName}.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <a
                    href={sanitizeExternalUrl(receipt.whatsappUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Open WhatsApp & Press Send</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>

                  <button
                    type="button"
                    onClick={() => onNavigateTrack(receipt.orderId)}
                    className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-semibold text-sm cursor-pointer"
                  >
                    Track Order Status
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 max-h-[82vh] overflow-y-auto"
          >
            {/* Left Form Column */}
            <div className="lg:col-span-7 space-y-5">
              {error && (
                <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Tanvir Hasan"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    District *
                  </label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-600"
                  >
                    {BD_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Upazila / Thana *
                  </label>
                  <input
                    type="text"
                    required
                    value={upazila}
                    onChange={(e) => setUpazila(e.target.value)}
                    placeholder="e.g. Mirpur / Savar / Sadar"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Delivery Address *
                </label>
                <textarea
                  required
                  rows={2}
                  value={fullAddress}
                  onChange={(e) => setFullAddress(e.target.value)}
                  placeholder="House, Road, Village/Area, Landmark (or email/WhatsApp for digital delivery)"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Additional Instructions (Optional)
                </label>
                <input
                  type="text"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Preferred courier call time, size/color note, or delivery email"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              {/* Payment Method */}
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <label className="block text-sm font-display font-bold text-[#0B1E3D]">
                  Payment Method
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {paymentMethods.map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPaymentMethodId(method.id)}
                      className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                        paymentMethodId === method.id
                          ? 'border-blue-700 bg-blue-50/70'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#0B1E3D]">{method.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{method.accountType}</p>
                    </button>
                  ))}
                </div>

                {selectedMethod && (
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2">
                    <p>{selectedMethod.instructions}</p>
                    <p className="font-mono font-semibold text-[#0B1E3D]">
                      Merchant Account:{' '}
                      {selectedMethod.accountNumber
                        ? selectedMethod.accountNumber
                        : `Not configured in settings yet — confirm via WhatsApp (+${settings.whatsappNumber})`}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Advance TrxID (Optional now)
                        </label>
                        <input
                          type="text"
                          value={transactionId}
                          onChange={(e) => setTransactionId(e.target.value)}
                          placeholder="e.g. BKS84920X"
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Sender Mobile Number
                        </label>
                        <input
                          type="text"
                          value={paymentSenderNumber}
                          onChange={(e) => setPaymentSenderNumber(e.target.value)}
                          placeholder="01XXXXXXXXX"
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingProof ? 'Uploading...' : 'Upload Payment Proof'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleProofUpload(f);
                          }}
                        />
                      </label>
                      {paymentProofUrl && (
                        <span className="text-emerald-700 font-medium">Screenshot attached</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Summary Column */}
            <div className="lg:col-span-5">
              <div className="p-5 rounded-xl border border-slate-200 bg-slate-50 space-y-4 sticky top-0">
                <h3 className="font-display font-bold text-[#0B1E3D]">Order Summary</h3>

                <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                  {items.map((item) => {
                    const unit = getEffectivePrice(
                      item.product.price,
                      item.product.discountPrice
                    );
                    return (
                      <div key={item.product.id} className="flex justify-between gap-2 text-xs">
                        <span className="text-slate-700">
                          {item.product.name} <strong className="font-mono">x{item.quantity}</strong>
                        </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                          {formatBDT(unit * item.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Coupon */}
                <div className="pt-3 border-t border-slate-200 space-y-1.5">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="Coupon code (e.g. SMART100)"
                        className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg uppercase"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  {couponMessage && (
                    <p
                      className={`text-xs ${
                        appliedCoupon ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {couponMessage}
                    </p>
                  )}
                </div>

                {/* Totals */}
                <div className="pt-3 border-t border-slate-200 space-y-2 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Product Price</span>
                    <span className="font-mono tabular-nums">{formatBDT(subtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Coupon Discount</span>
                      <span className="font-mono tabular-nums">-{formatBDT(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery Fee</span>
                    <span className="font-mono tabular-nums">{formatBDT(deliveryFee)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>COD Fee</span>
                    <span className="font-mono tabular-nums">{formatBDT(codFee)}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-300 flex justify-between font-bold text-[#0B1E3D]">
                    <span>Total Customer Cost</span>
                    <span className="font-mono tabular-nums">{formatBDT(totalCost)}</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs space-y-1">
                  <div className="flex justify-between font-semibold text-blue-900">
                    <span>Advance Payment Required</span>
                    <span className="font-mono tabular-nums">{formatBDT(advancePayment)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-slate-800">
                    <span>Remaining COD (Courier)</span>
                    <span className="font-mono tabular-nums">{formatBDT(remainingCod)}</span>
                  </div>
                  <p className="text-slate-600 pt-1">
                    {hasPhysical
                      ? `The ${formatBDT(advancePayment)} advance is included in your ${formatBDT(totalCost)} total, not charged on top.`
                      : 'Digital/course access unlocks after Admin verifies advance payment.'}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-display font-bold text-sm transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Submitting Order...' : 'Confirm & Generate Order ID'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
