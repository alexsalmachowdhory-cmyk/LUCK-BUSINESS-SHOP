import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Lock,
  MessageCircle,
  PackageCheck,
  Search,
  Upload,
} from 'lucide-react';
import type {
  PaymentMethodConfig,
  PublicSettings,
  TrackedOrderView,
} from '../types/marketplace';
import { formatBDT, formatDateTime, sanitizeExternalUrl } from '../lib/formatters';

interface OrderTrackingViewProps {
  initialOrderId?: string;
  paymentMethods: PaymentMethodConfig[];
  settings: PublicSettings;
}

const STATUS_STEPS = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'] as const;

export function OrderTrackingView({
  initialOrderId = '',
  paymentMethods,
  settings,
}: OrderTrackingViewProps) {
  const [orderId, setOrderId] = useState(initialOrderId);
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tracked, setTracked] = useState<TrackedOrderView | null>(null);

  // Late advance payment submission state
  const [methodId, setMethodId] = useState(paymentMethods[0]?.id || 'pm-bkash');
  const [trxId, setTrxId] = useState('');
  const [senderNumber, setSenderNumber] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState('');

  useEffect(() => {
    if (initialOrderId) setOrderId(initialOrderId);
  }, [initialOrderId]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setPaymentSuccess('');
    setLoading(true);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: orderId.trim(), phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Order not found.');
      setTracked(data);
    } catch (err) {
      setTracked(null);
      setError(err instanceof Error ? err.message : 'Unable to track order.');
    } finally {
      setLoading(false);
    }
  };

  const handleProofUpload = async (file: File) => {
    if (file.size > 4 * 1024 * 1024) {
      setError('Payment proof screenshot must be 4MB or smaller.');
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Read failed'));
      reader.readAsDataURL(file);
    });
    const res = await fetch('/api/payments/upload-proof', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl, fileName: file.name }),
    });
    const data = await res.json();
    if (res.ok && data.url) setProofUrl(data.url);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tracked) return;
    setSubmittingPayment(true);
    setError('');
    setPaymentSuccess('');
    try {
      const res = await fetch('/api/payments/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: tracked.orderId,
          phone: phone.trim(),
          methodId,
          transactionId: trxId.trim(),
          senderNumber: senderNumber.trim(),
          proofUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Payment submission failed.');
      setPaymentSuccess('Advance payment details submitted for Admin verification.');
      // Refresh tracked state
      const refreshRes = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: tracked.orderId, phone: phone.trim() }),
      });
      if (refreshRes.ok) {
        setTracked(await refreshRes.json());
      }
      setTrxId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit payment.');
    } finally {
      setSubmittingPayment(false);
    }
  };

  const currentStepIndex = tracked
    ? STATUS_STEPS.indexOf(tracked.status as (typeof STATUS_STEPS)[number])
    : -1;

  return (
    <section className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-blue-700">VERIFIED ORDER LOOKUP</p>
          <h2 className="text-2xl font-display font-bold text-[#0B1E3D]">
            Track Your Order & Digital Access
          </h2>
          <p className="text-sm text-slate-600">
            Enter both your unique Order ID and the mobile number used during checkout. For your privacy, orders are only accessible with matching verification details.
          </p>
        </div>

        <form onSubmit={handleTrack} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Order ID</label>
            <input
              type="text"
              required
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="e.g. LBS-2026-A1B2C3"
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg uppercase focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mobile Number
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0B1E3D] hover:bg-[#1D4ED8] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Search className="w-4 h-4" />
              <span>{loading ? 'Checking...' : 'Track Order'}</span>
            </button>
          </div>
        </form>

        {error && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {tracked && (
        <div className="space-y-6">
          {/* Status Overview */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-mono text-slate-500">
                  Placed {formatDateTime(tracked.createdAt)}
                </p>
                <h3 className="text-xl font-display font-bold text-[#0B1E3D] mt-0.5 font-mono">
                  {tracked.orderId}
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  {tracked.customerName} · {tracked.upazila}, {tracked.district}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="text-right">
                  <p className="text-xs text-slate-500">Order Status</p>
                  <p
                    className={`text-sm font-bold ${
                      tracked.status === 'Cancelled' ? 'text-rose-700' : 'text-[#0B1E3D]'
                    }`}
                  >
                    {tracked.status}
                  </p>
                </div>
                <div className="h-8 w-px bg-slate-200" />
                <div className="text-right">
                  <p className="text-xs text-slate-500">Payment Status</p>
                  <p className="text-sm font-bold text-blue-700">{tracked.paymentStatus}</p>
                </div>
              </div>
            </div>

            {tracked.status !== 'Cancelled' && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {STATUS_STEPS.map((step, idx) => {
                  const completed = idx <= currentStepIndex;
                  return (
                    <div
                      key={step}
                      className={`p-3 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
                        completed
                          ? 'bg-blue-50 border-blue-200 text-[#0B1E3D]'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      <PackageCheck
                        className={`w-4 h-4 shrink-0 ${
                          completed ? 'text-blue-700' : 'text-slate-300'
                        }`}
                      />
                      <span>{step}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Digital / Course Access Panel */}
            {tracked.digitalAccess.length > 0 && (
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <h4 className="font-display font-bold text-sm text-[#0B1E3D]">
                  Digital Downloads, Courses & AI Subscriptions
                </h4>
                <div className="space-y-2.5">
                  {tracked.digitalAccess.map((item) => (
                    <div
                      key={item.productId}
                      className="p-3 bg-white border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#0B1E3D]">{item.name}</p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {item.deliveryInstructions}
                        </p>
                      </div>
                      {item.unlocked && item.downloadUrl ? (
                        <a
                          href={item.downloadUrl}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download Verified Package</span>
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                          {item.unlocked ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              <span className="text-emerald-700">Enrollment Verified</span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              <span>Locked until Payment Verified</span>
                            </>
                          )}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Submit Advance Payment TrxID if unpaid */}
            {tracked.paymentStatus === 'Advance Unpaid' && (
              <form
                onSubmit={handleSubmitPayment}
                className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display font-bold text-sm text-[#0B1E3D]">
                    Submit Advance Payment Proof ({formatBDT(tracked.advancePaymentRequired)})
                  </h4>
                  <a
                    href={sanitizeExternalUrl(tracked.whatsappUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Ask Admin on WhatsApp (+{settings.whatsappNumber})</span>
                  </a>
                </div>

                {paymentSuccess && (
                  <p className="text-xs font-medium text-emerald-700">{paymentSuccess}</p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={methodId}
                    onChange={(e) => setMethodId(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    {paymentMethods.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.name} {pm.accountNumber ? `(${pm.accountNumber})` : ''}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder="Transaction ID (TrxID)"
                    className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    value={senderNumber}
                    onChange={(e) => setSenderNumber(e.target.value)}
                    placeholder="Sender Number"
                    className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{proofUrl ? 'Screenshot Attached' : 'Attach Proof Screenshot'}</span>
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
                  <button
                    type="submit"
                    disabled={submittingPayment}
                    className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer"
                  >
                    {submittingPayment ? 'Submitting...' : 'Submit for Admin Verification'}
                  </button>
                </div>
              </form>
            )}

            {/* Items & History */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="space-y-2.5 text-sm">
                <h4 className="font-display font-bold text-[#0B1E3D]">Items & Totals</h4>
                {tracked.items.map((item) => (
                  <div
                    key={item.productId}
                    className="flex justify-between text-xs py-1.5 border-b border-slate-100"
                  >
                    <span className="text-slate-700">
                      {item.name} x{item.quantity}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatBDT(item.lineTotal)}
                    </span>
                  </div>
                ))}
                <div className="space-y-1 text-xs pt-2">
                  <div className="flex justify-between text-slate-600">
                    <span>Advance Payment</span>
                    <span className="font-mono tabular-nums">
                      {formatBDT(tracked.advancePaymentRequired)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Remaining COD</span>
                    <span className="font-mono tabular-nums">
                      {formatBDT(tracked.remainingCodAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-[#0B1E3D] pt-1 border-t border-slate-200">
                    <span>Total Cost</span>
                    <span className="font-mono tabular-nums">{formatBDT(tracked.totalCost)}</span>
                  </div>
                </div>
                <a
                  href={sanitizeExternalUrl(tracked.whatsappUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline pt-2"
                >
                  <span>Open Order in WhatsApp</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="space-y-2.5">
                <h4 className="font-display font-bold text-sm text-[#0B1E3D]">Order Timeline</h4>
                <div className="space-y-2.5 max-h-56 overflow-y-auto">
                  {tracked.history.map((h, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div className="flex items-center justify-between font-semibold text-[#0B1E3D]">
                        <span>{h.status}</span>
                        <span className="font-mono text-slate-400">
                          {formatDateTime(h.timestamp)}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-1">{h.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
