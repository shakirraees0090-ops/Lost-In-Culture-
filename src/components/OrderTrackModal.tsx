import React, { useEffect, useState } from 'react';
import { PackageCheck, Printer, Search, Truck, X } from 'lucide-react';
import { OrderRecord } from '../types';
import { formatDateTime, formatINR } from '../utils/format';

interface OrderTrackModalProps {
  isOpen: boolean;
  initialOrderCode?: string;
  onClose: () => void;
}

const ORDER_STEPS = [
  'PENDING CONFIRMATION',
  'CONFIRMED',
  'PROCESSING',
  'PACKED',
  'SHIPPED',
  'DELIVERED',
];

export const OrderTrackModal: React.FC<OrderTrackModalProps> = ({
  isOpen,
  initialOrderCode = '',
  onClose,
}) => {
  const [orderCode, setOrderCode] = useState(initialOrderCode);
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (initialOrderCode) setOrderCode(initialOrderCode);
  }, [initialOrderCode]);

  if (!isOpen) return null;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(
        `/api/orders/track?orderCode=${encodeURIComponent(orderCode)}&phone=${encodeURIComponent(
          phone
        )}`
      );
      const data = await res.json();
      if (!res.ok) {
        setOrder(null);
        setError(data.error || 'Unable to locate order.');
      } else {
        setOrder(data.order);
      }
    } catch {
      setError('Network error checking order status.');
    } finally {
      setLoading(false);
    }
  };

  const currentIdx = order ? ORDER_STEPS.indexOf(order.orderStatus) : -1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-white/15 bg-[#050505] p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <Truck className="h-5 w-5 text-[#C6C6C6]" />
            <h2 className="font-display text-base font-bold tracking-[0.16em] text-white">
              TRACK YOUR ORDER
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center border border-white/15 text-[#C6C6C6] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSearch} className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Order ID (e.g. LIC-10001)"
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value)}
            className="border border-white/15 bg-[#08111C] px-3.5 py-2.5 font-mono text-xs uppercase text-white placeholder-[#C6C6C6]/45 focus:border-white focus:outline-none"
          />
          <input
            type="tel"
            required
            placeholder="Registered Phone Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="border border-white/15 bg-[#08111C] px-3.5 py-2.5 text-xs text-white placeholder-[#C6C6C6]/45 focus:border-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex items-center justify-center gap-2 bg-[#B51220] px-4 py-2.5 text-xs font-bold uppercase tracking-widest text-white hover:bg-[#990e1a] disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" />
            <span>{loading ? 'Checking...' : 'Track Order'}</span>
          </button>
        </form>

        {error && (
          <div className="mt-4 border border-[#B51220] bg-[#B51220]/15 p-3 text-xs text-white">
            {error}
          </div>
        )}

        {order && (
          <div className="mt-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-white/10 bg-[#08111C] p-4">
              <div>
                <p className="font-mono text-xs text-[#C6C6C6]">
                  ORDER #{order.orderCode} · Placed {formatDateTime(order.createdAt)}
                </p>
                <p className="mt-1 font-display text-lg font-bold text-white">
                  {order.orderStatus}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#C6C6C6]">
                  Payment: <span className="font-mono text-white">{order.paymentStatus}</span>
                </p>
                {order.trackingNumber && (
                  <p className="mt-1 font-mono text-xs text-emerald-400">
                    AWB / Tracking: {order.trackingNumber}
                  </p>
                )}
              </div>
            </div>

            {/* Step Progress */}
            {order.orderStatus !== 'CANCELLED' && order.orderStatus !== 'REFUNDED' && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                {ORDER_STEPS.map((st, idx) => {
                  const done = idx <= currentIdx;
                  return (
                    <div
                      key={st}
                      className={`border p-2.5 text-center ${
                        done
                          ? 'border-emerald-500/60 bg-emerald-950/30 text-white'
                          : 'border-white/10 text-[#C6C6C6]/45'
                      }`}
                    >
                      <PackageCheck className="mx-auto h-4 w-4" />
                      <p className="mt-1.5 text-[10px] font-semibold tracking-wider leading-tight">
                        {st}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Items */}
            <div className="border border-white/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-xs font-bold tracking-widest text-white">
                  ITEMS ORDERED
                </h4>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="no-print flex items-center gap-1 text-xs text-[#C6C6C6] hover:text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print Receipt</span>
                </button>
              </div>
              {order.items?.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between border-t border-white/10 pt-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{item.productName}</p>
                    <p className="font-mono text-[#C6C6C6]/75">
                      {item.size} · {item.colorName} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="font-mono text-white tabular-nums">
                    {formatINR(item.lineTotal)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between border-t border-white/15 pt-2.5 font-mono text-sm font-bold text-white tabular-nums">
                <span>TOTAL PAID / DUE</span>
                <span>{formatINR(order.totalAmount)}</span>
              </div>
            </div>

            {/* History Timeline */}
            {order.history && order.history.length > 0 && (
              <div className="border border-white/10 p-4 space-y-2">
                <h4 className="font-display text-xs font-bold tracking-widest text-white">
                  TIMELINE
                </h4>
                <div className="space-y-2 pt-1">
                  {order.history.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-start justify-between gap-4 border-t border-white/5 pt-2 text-xs"
                    >
                      <div>
                        <span className="font-mono font-semibold text-white">{h.status}</span>
                        {h.note && <p className="text-[#C6C6C6]/80">{h.note}</p>}
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-[#C6C6C6]/60">
                        {formatDateTime(h.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
