import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CartItem, OrderRecord, ShippingSettings, WebsiteSettings } from '../types';
import { fileToResizedDataUrl, formatINR } from '../utils/format';

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  initialStep?: 'cart' | 'checkout';
  items: CartItem[];
  settings: WebsiteSettings | null;
  shipping: ShippingSettings | null;
  onClose: () => void;
  onUpdateQty: (variantId: number, qty: number) => void;
  onRemoveItem: (variantId: number) => void;
  onClearCart: () => void;
  onOrderCreated: () => void;
  onOpenTrackOrder: (orderCode: string) => void;
}

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  isOpen,
  initialStep = 'cart',
  items,
  settings,
  shipping,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderCreated,
  onOpenTrackOrder,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>(initialStep);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(null);
  const [couponError, setCouponError] = useState('');

  // Customer & Delivery form
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [expressShipping, setExpressShipping] = useState(false);

  // Payment
  const upiAllowed = settings?.upiEnabled !== false;
  const codAllowed = settings?.codEnabled !== false && shipping?.codAvailable !== false;
  const [paymentMethod, setPaymentMethod] = useState<'UPI_QR' | 'COD'>(
    upiAllowed ? 'UPI_QR' : 'COD'
  );
  const [utrNumber, setUtrNumber] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [confirmedData, setConfirmedData] = useState<{
    order: OrderRecord;
    whatsappUrl: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStep(initialStep);
      setCheckoutError('');
    }
  }, [isOpen, initialStep]);

  if (!isOpen) return null;

  const subtotal = items.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0);
  const discountAmount = appliedCoupon?.discountAmount || 0;
  const subtotalAfterDiscount = Math.max(0, subtotal - discountAmount);
  const freeThreshold = shipping?.freeShippingThreshold ?? 2999;
  const shippingFee = expressShipping
    ? shipping?.expressFee ?? 299
    : subtotalAfterDiscount >= freeThreshold || items.length === 0
    ? 0
    : shipping?.standardFee ?? 149;
  const finalTotal = subtotalAfterDiscount + shippingFee;

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCouponError('');
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: couponInput.trim(),
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setAppliedCoupon(null);
        setCouponError(data.error || 'Invalid coupon.');
      } else {
        setAppliedCoupon({ code: data.code, discountAmount: data.discountAmount });
        setCouponError('');
      }
    } catch {
      setCouponError('Could not verify coupon right now.');
    }
  };

  const handleUploadReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    setCheckoutError('');
    try {
      const prepared = await fileToResizedDataUrl(file, 1200);
      const res = await fetch('/api/upload-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(prepared),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setScreenshotUrl(data.url);
    } catch (err: unknown) {
      setCheckoutError(err instanceof Error ? err.message : 'Receipt upload failed.');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleConfirmOrderOnWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError('');

    if (items.length === 0) {
      setCheckoutError('Your shopping bag is empty.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          addressLine,
          city,
          state: stateName,
          pinCode,
          paymentMethod,
          couponCode: appliedCoupon?.code || '',
          expressShipping,
          utrNumber,
          screenshotUrl,
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
            imageUrl: i.imageUrl,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCheckoutError(data.error || 'Could not place order.');
        setSubmitting(false);
        return;
      }

      setConfirmedData({
        order: data.order,
        whatsappUrl: data.whatsappUrl,
      });
      onClearCart();
      onOrderCreated();
      setStep('confirmed');

      // Open WhatsApp directed to business number
      window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer');
    } catch {
      setCheckoutError('Network error creating your order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const upiId = settings?.upiId || 'lostinculture@okicici';
  const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    settings?.upiReceiverName || 'LOST IN CULTURE'
  )}&am=${finalTotal}&cu=INR`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-white/10 bg-[#050505]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[#C6C6C6]" />
            <h2 className="font-display text-sm font-bold tracking-[0.18em] text-white">
              {step === 'cart'
                ? `SHOPPING BAG (${items.reduce((a, b) => a + b.quantity, 0)})`
                : step === 'checkout'
                ? 'CHECKOUT & WHATSAPP ORDER'
                : 'ORDER CREATED'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="flex h-9 w-9 items-center justify-center border border-white/15 text-[#C6C6C6] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="flex h-64 flex-col items-center justify-center text-center space-y-4">
                  <ShoppingBag className="h-10 w-10 text-[#C6C6C6]/30" />
                  <p className="text-sm text-[#C6C6C6]">Your shopping bag is currently empty.</p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="border border-white/20 px-5 py-2.5 text-xs font-semibold uppercase tracking-widest text-white hover:border-white"
                  >
                    Explore Drops
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map((item) => (
                    <div
                      key={item.variantId}
                      className="flex gap-4 border border-white/10 bg-[#08111C]/50 p-3.5"
                    >
                      <div className="h-24 w-20 shrink-0 overflow-hidden bg-[#050505]">
                        {item.imageUrl && (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="flex flex-1 flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-white">{item.name}</p>
                            <p className="mt-0.5 font-mono text-xs text-[#C6C6C6]/75">
                              {item.size} · {item.colorName}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.variantId)}
                            aria-label="Remove item"
                            className="text-[#C6C6C6]/60 hover:text-[#B51220]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-2">
                          <div className="flex items-center border border-white/15 bg-[#050505]">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.variantId, item.quantity - 1)}
                              className="flex h-7 w-7 items-center justify-center text-[#C6C6C6] hover:text-white"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs text-white tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQty(
                                  item.variantId,
                                  Math.min(item.maxStock, item.quantity + 1)
                                )
                              }
                              className="flex h-7 w-7 items-center justify-center text-[#C6C6C6] hover:text-white"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="font-mono text-sm font-semibold text-white tabular-nums">
                            {formatINR(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Coupon Box */}
                  <div className="border-t border-white/10 pt-4">
                    <label className="text-xs uppercase tracking-widest text-[#C6C6C6]">
                      Promo / Drop Code
                    </label>
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        placeholder="Try CULTURE10"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        className="flex-1 border border-white/15 bg-[#08111C] px-3 py-2 font-mono text-xs uppercase text-white placeholder-[#C6C6C6]/40 focus:border-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        className="border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-white hover:text-[#050505]"
                      >
                        Apply
                      </button>
                    </div>
                    {couponError && <p className="mt-1.5 text-xs text-[#B51220]">{couponError}</p>}
                    {appliedCoupon && (
                      <p className="mt-1.5 font-mono text-xs text-emerald-400">
                        Code {appliedCoupon.code} applied (-{formatINR(appliedCoupon.discountAmount)})
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="lic-checkout-form" onSubmit={handleConfirmOrderOnWhatsApp} className="space-y-5">
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="text-xs text-[#C6C6C6] underline-offset-4 hover:text-white hover:underline"
              >
                ← Back to Bag
              </button>

              <div className="space-y-3">
                <h3 className="font-display text-xs font-bold tracking-[0.16em] text-white">
                  1. CUSTOMER DETAILS
                </h3>
                <input
                  type="text"
                  required
                  placeholder="Full Name *"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full border border-white/15 bg-[#08111C] px-3.5 py-2.5 text-sm text-white placeholder-[#C6C6C6]/45 focus:border-white focus:outline-none"
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="tel"
                    required
                    placeholder="WhatsApp / Phone Number *"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full border border-white/15 bg-[#08111C] px-3.5 py-2.5 text-sm text-white placeholder-[#C6C6C6]/45 focus:border-white focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Email Address *"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full border border-white/15 bg-[#08111C] px-3.5 py-2.5 text-sm text-white placeholder-[#C6C6C6]/45 focus:border-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-3 border-t border-white/10 pt-4">
                <h3 className="font-display text-xs font-bold tracking-[0.16em] text-white">
                  2. DELIVERY ADDRESS
                </h3>
                <textarea
                  required
                  rows={2}
                  placeholder="House / Flat No., Street, Landmark *"
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  className="w-full border border-white/15 bg-[#08111C] px-3.5 py-2.5 text-sm text-white placeholder-[#C6C6C6]/45 focus:border-white focus:outline-none"
                />
                <div className="grid grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    required
                    placeholder="City *"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full border border-white/15 bg-[#08111C] px-3 py-2.5 text-sm text-white placeholder-[#C6C6C6]/45 focus:border-white focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    placeholder="State *"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full border border-white/15 bg-[#08111C] px-3 py-2.5 text-sm text-white placeholder-[#C6C6C6]/45 focus:border-white focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    pattern="\d{6}"
                    maxLength={6}
                    placeholder="PIN (6 digits)*"
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    className="w-full border border-white/15 bg-[#08111C] px-3 py-2.5 font-mono text-sm text-white placeholder-[#C6C6C6]/45 focus:border-white focus:outline-none"
                  />
                </div>

                {/* Shipping speed */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setExpressShipping(false)}
                    className={`border p-3 text-left text-xs ${
                      !expressShipping
                        ? 'border-white bg-[#08111C] text-white'
                        : 'border-white/15 text-[#C6C6C6]'
                    }`}
                  >
                    <div className="font-semibold">Standard Delivery</div>
                    <div className="mt-0.5 font-mono text-[11px] text-[#C6C6C6]">
                      {subtotalAfterDiscount >= freeThreshold
                        ? 'FREE'
                        : formatINR(shipping?.standardFee ?? 149)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpressShipping(true)}
                    className={`border p-3 text-left text-xs ${
                      expressShipping
                        ? 'border-white bg-[#08111C] text-white'
                        : 'border-white/15 text-[#C6C6C6]'
                    }`}
                  >
                    <div className="font-semibold">Express Air (1–3 Days)</div>
                    <div className="mt-0.5 font-mono text-[11px] text-[#C6C6C6]">
                      {formatINR(shipping?.expressFee ?? 299)}
                    </div>
                  </button>
                </div>
              </div>

              {/* Payment Method */}
              <div className="space-y-3 border-t border-white/10 pt-4">
                <h3 className="font-display text-xs font-bold tracking-[0.16em] text-white">
                  3. PAYMENT METHOD
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {upiAllowed && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('UPI_QR')}
                      className={`border p-3 text-left text-xs ${
                        paymentMethod === 'UPI_QR'
                          ? 'border-[#B51220] bg-[#08111C] text-white'
                          : 'border-white/15 text-[#C6C6C6]'
                      }`}
                    >
                      <div className="font-semibold">UPI QR Code</div>
                      <div className="mt-0.5 text-[11px] text-[#C6C6C6]/75">
                        GPay · PhonePe · Paytm
                      </div>
                    </button>
                  )}
                  {codAllowed && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('COD')}
                      className={`border p-3 text-left text-xs ${
                        paymentMethod === 'COD'
                          ? 'border-[#B51220] bg-[#08111C] text-white'
                          : 'border-white/15 text-[#C6C6C6]'
                      }`}
                    >
                      <div className="font-semibold">Cash on Delivery</div>
                      <div className="mt-0.5 text-[11px] text-[#C6C6C6]/75">
                        Pay upon arrival
                      </div>
                    </button>
                  )}
                </div>

                {paymentMethod === 'UPI_QR' && (
                  <div className="border border-white/15 bg-[#08111C] p-4 space-y-3.5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-white">
                          Pay {formatINR(finalTotal)} to {settings?.upiReceiverName || 'LOST IN CULTURE'}
                        </p>
                        <div className="flex items-center gap-2">
                          <code className="bg-[#050505] px-2 py-1 font-mono text-xs text-white">
                            {upiId}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(upiId);
                              setCopiedUpi(true);
                              setTimeout(() => setCopiedUpi(false), 1500);
                            }}
                            className="flex items-center gap-1 border border-white/15 px-2 py-1 text-[11px] text-[#C6C6C6] hover:text-white"
                          >
                            <Copy className="h-3 w-3" />
                            <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                        <p className="text-[11px] leading-relaxed text-[#C6C6C6]/80">
                          {settings?.upiInstructions}
                        </p>
                        <a
                          href={upiLink}
                          className="inline-block text-[11px] font-semibold text-white underline underline-offset-4"
                        >
                          Open UPI App directly →
                        </a>
                      </div>

                      <div className="shrink-0 border border-white/15 bg-white p-2">
                        {settings?.upiQrUrl ? (
                          <img
                            src={settings.upiQrUrl}
                            alt="UPI QR Code"
                            referrerPolicy="no-referrer"
                            className="h-28 w-28 object-contain"
                          />
                        ) : (
                          <div className="flex h-28 w-28 flex-col items-center justify-center bg-white text-[#050505] text-center p-2">
                            <QrCode className="h-14 w-14" />
                            <span className="mt-1 font-mono text-[9px] font-bold">
                              {upiId}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="UTR / Transaction ID (12 digits)"
                        value={utrNumber}
                        onChange={(e) => setUtrNumber(e.target.value)}
                        className="w-full border border-white/15 bg-[#050505] px-3 py-2 font-mono text-xs text-white placeholder-[#C6C6C6]/45 focus:border-white focus:outline-none"
                      />
                      <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-white/25 bg-[#050505] px-3 py-2 text-xs text-[#C6C6C6] hover:border-white hover:text-white">
                        <Upload className="h-3.5 w-3.5" />
                        <span>
                          {uploadingReceipt
                            ? 'Uploading...'
                            : screenshotUrl
                            ? 'Screenshot Uploaded ✓'
                            : 'Upload Payment Screenshot'}
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleUploadReceipt}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {checkoutError && (
                <div className="border border-[#B51220] bg-[#B51220]/15 p-3 text-xs text-white">
                  {checkoutError}
                </div>
              )}
            </form>
          )}

          {step === 'confirmed' && confirmedData && (
            <div className="space-y-6 py-4">
              <div className="border border-[#092C30] bg-[#08111C] p-6 space-y-3">
                <div className="flex items-center gap-2.5 text-emerald-400">
                  <CheckCircle2 className="h-6 w-6" />
                  <span className="font-mono text-sm font-bold tracking-wider">
                    ORDER #{confirmedData.order.orderCode} CREATED
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-white">
                  Your order has been created! Please send the order inquiry on WhatsApp to complete your confirmation.
                </p>
                <p className="font-mono text-xs text-[#C6C6C6]">
                  Status: PENDING CONFIRMATION · Verification completed by our team once WhatsApp inquiry is received.
                </p>
              </div>

              <div className="border border-white/10 bg-[#08111C]/40 p-5 space-y-3 text-xs">
                <h4 className="font-display text-xs font-bold tracking-widest text-white">
                  ORDER SUMMARY
                </h4>
                <div className="flex justify-between text-[#C6C6C6]">
                  <span>Customer</span>
                  <span className="text-white">{confirmedData.order.customerName}</span>
                </div>
                <div className="flex justify-between text-[#C6C6C6]">
                  <span>Payment Method</span>
                  <span className="text-white">
                    {confirmedData.order.paymentMethod === 'UPI_QR'
                      ? 'UPI QR'
                      : 'Cash on Delivery'}
                  </span>
                </div>
                <div className="flex justify-between border-t border-white/10 pt-2 font-mono text-sm font-bold text-white tabular-nums">
                  <span>TOTAL</span>
                  <span>{formatINR(confirmedData.order.totalAmount)}</span>
                </div>
              </div>

              <div className="space-y-3">
                <a
                  href={confirmedData.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-12 w-full items-center justify-center gap-2 bg-[#092C30] text-xs font-bold uppercase tracking-[0.16em] text-white hover:bg-[#0c3d42]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>SEND ORDER INQUIRY ON WHATSAPP</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenTrackOrder(confirmedData.order.orderCode);
                  }}
                  className="flex h-11 w-full items-center justify-center border border-white/20 text-xs font-semibold uppercase tracking-widest text-white hover:border-white"
                >
                  Track Order Status
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-11 w-full items-center justify-center bg-white text-xs font-bold uppercase tracking-widest text-[#050505] hover:bg-[#C6C6C6]"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Totals & Action Button */}
        {step !== 'confirmed' && items.length > 0 && (
          <div className="border-t border-white/10 bg-[#08111C]/70 p-6 space-y-4">
            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-[#C6C6C6]">
                <span>Subtotal</span>
                <span className="font-mono text-white">{formatINR(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span className="font-mono">-{formatINR(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#C6C6C6]">
                <span>Shipping</span>
                <span className="font-mono text-white">
                  {shippingFee === 0 ? 'FREE' : formatINR(shippingFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-bold text-white">
                <span>TOTAL</span>
                <span className="font-mono text-base">{formatINR(finalTotal)}</span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="flex h-12 w-full items-center justify-center gap-2 bg-[#B51220] text-xs font-bold uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#990e1a]"
              >
                <span>PROCEED TO CHECKOUT</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                form="lic-checkout-form"
                disabled={submitting}
                className="flex h-12 w-full items-center justify-center gap-2 bg-[#092C30] border border-white/20 text-xs font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#0d4046] disabled:opacity-50"
              >
                <MessageCircle className="h-4 w-4" />
                <span>
                  {submitting ? 'CREATING ORDER...' : 'CONFIRM ORDER ON WHATSAPP'}
                </span>
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
};
