import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Home,
  MessageSquare,
  Printer,
  Ruler,
  Send,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { calculateOrderCosting } from '../store/useErpStore';
import {
  FabricItem,
  FitEase,
  LanguageMode,
  MeasurementProfile,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PricingRules,
  StudioDesignDraft,
} from '../types/erp';

interface NaapAndOrdersSectionProps {
  draft: StudioDesignDraft;
  fabrics: FabricItem[];
  pricing: PricingRules;
  measurements: MeasurementProfile;
  orders: OrderRecord[];
  lang: LanguageMode;
  initialView?: 'naap' | 'checkout' | 'track';
  onSaveMeasurements: (m: MeasurementProfile) => void;
  onCreateOrder: (input: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    paymentMethod: PaymentMethod;
    swatchFirst: boolean;
    discountPercent: number;
  }) => OrderRecord;
  onAddMessage: (orderId: string, sender: 'Customer', text: string) => void;
  onRequestAlterationOrCancel: (orderId: string, kind: 'alteration' | 'cancel') => void;
}

const MEASUREMENT_FIELDS: {
  key: keyof Pick<
    MeasurementProfile,
    | 'height'
    | 'bustChest'
    | 'waist'
    | 'hips'
    | 'shoulder'
    | 'sleeveLength'
    | 'armhole'
    | 'neckFront'
    | 'neckBack'
    | 'topLength'
    | 'bottomLength'
    | 'inseam'
  >;
  label: string;
  guide: string;
}[] = [
  { key: 'height', label: 'Height', guide: 'Floor to crown without shoes' },
  { key: 'bustChest', label: 'Bust / Chest', guide: 'Fullest part around chest' },
  { key: 'waist', label: 'Waist', guide: 'Natural narrowest waist line' },
  { key: 'hips', label: 'Hips', guide: 'Widest seat circumference' },
  { key: 'shoulder', label: 'Shoulder', guide: 'Bone to bone across back' },
  { key: 'sleeveLength', label: 'Sleeve Length', guide: 'Shoulder tip to cuff point' },
  { key: 'armhole', label: 'Armhole', guide: 'Loop around shoulder joint' },
  { key: 'neckFront', label: 'Neck Front Drop', guide: 'Collarbone to desired V/round' },
  { key: 'neckBack', label: 'Neck Back Depth', guide: 'Nape bone to back cutout' },
  { key: 'topLength', label: 'Kurta / Top Length', guide: 'Shoulder seam down to hem' },
  { key: 'bottomLength', label: 'Pant / Skirt Length', guide: 'Waistband to ankle' },
  { key: 'inseam', label: 'Inseam', guide: 'Crotch seam to ankle bone' },
];

const LIFECYCLE_STEPS: OrderStatus[] = [
  'Placed',
  'Fabric Ready',
  'Stitching',
  'QC Check',
  'Shipped',
  'Delivered',
];

export const NaapAndOrdersSection: React.FC<NaapAndOrdersSectionProps> = ({
  draft,
  fabrics,
  pricing,
  measurements,
  orders,
  lang,
  initialView = 'naap',
  onSaveMeasurements,
  onCreateOrder,
  onAddMessage,
  onRequestAlterationOrCancel,
}) => {
  const [subTab, setSubTab] = useState<'naap' | 'checkout' | 'track'>(initialView);
  const [localNaap, setLocalNaap] = useState<MeasurementProfile>(measurements);
  const [naapSavedNotice, setNaapSavedNotice] = useState(false);

  // Checkout fields
  const [customerName, setCustomerName] = useState('Priya Sharma');
  const [customerPhone, setCustomerPhone] = useState('+91 98201 44210');
  const [customerAddress, setCustomerAddress] = useState('B-402, Malviya Nagar, Jaipur 302017');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [swatchFirst, setSwatchFirst] = useState(false);
  const [discountPercent, setDiscountPercent] = useState(10);

  // Tracking & chat
  const [activeOrderId, setActiveOrderId] = useState<string>(orders[0]?.id ?? '');
  const [chatInput, setChatInput] = useState('');
  const [showInvoice, setShowInvoice] = useState(false);

  const selectedFabric = fabrics.find((f) => f.id === draft.fabricId) ?? fabrics[0];
  const yardage = pricing.yardageByType[draft.garmentType] ?? 2.5;
  const costing = useMemo(
    () =>
      calculateOrderCosting({
        garmentType: draft.garmentType,
        fabricRate: selectedFabric?.ratePerMeter ?? 180,
        extrasCount: draft.extrasCount,
        pricing,
        discountPercent,
        swatchFirst,
      }),
    [discountPercent, draft.extrasCount, draft.garmentType, pricing, selectedFabric, swatchFirst]
  );

  const activeOrder = orders.find((o) => o.id === activeOrderId) ?? orders[0] ?? null;

  const toggleUnit = (nextUnit: 'cm' | 'in') => {
    if (localNaap.unit === nextUnit) return;
    const factor = nextUnit === 'in' ? 1 / 2.54 : 2.54;
    const updated: MeasurementProfile = { ...localNaap, unit: nextUnit };
    MEASUREMENT_FIELDS.forEach(({ key }) => {
      updated[key] = Math.round(localNaap[key] * factor * 10) / 10;
    });
    setLocalNaap(updated);
  };

  const handleSaveNaap = () => {
    onSaveMeasurements(localNaap);
    setNaapSavedNotice(true);
    setTimeout(() => setNaapSavedNotice(false), 2000);
  };

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveMeasurements(localNaap);
    const created = onCreateOrder({
      customerName,
      customerPhone,
      customerAddress,
      paymentMethod,
      swatchFirst,
      discountPercent,
    });
    setActiveOrderId(created.id);
    setSubTab('track');
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-8 sm:px-6">
      {/* Header & Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE1E7] pb-4">
        <div>
          <p className="text-xs font-medium text-[#5A6475]">
            12-Point Measurements · Costing &amp; GST · Live Order Tracking
          </p>
          <h1 className="font-display text-2xl font-semibold text-[#141820] sm:text-3xl">
            {lang === 'hi' ? 'Naap, Bill aur Order Tracking' : 'Measurements, Checkout & Orders'}
          </h1>
        </div>

        <div className="inline-flex rounded-lg border border-[#DCE1E7] bg-[#EEF1F4] p-1">
          {(
            [
              ['naap', '1. Body Naap (12 Points)'],
              ['checkout', '2. Costing Bill & Order'],
              ['track', `3. Track Orders (${orders.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                subTab === id
                  ? 'bg-white text-[#141820] shadow-xs'
                  : 'text-[#5A6475] hover:text-[#141820]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* SUBTAB 1: 12-POINT NAAP */}
      {subTab === 'naap' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-5 rounded-xl border border-[#DCE1E7] bg-white p-6 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF1F4] pb-4">
              <div>
                <h2 className="text-lg font-semibold text-[#141820]">
                  Body Measurement Profile
                </h2>
                <p className="text-xs text-[#5A6475]">
                  Saved measurements automatically convert between CM and Inches.
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] p-1">
                {(['cm', 'in'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => toggleUnit(u)}
                    className={`rounded px-3 py-1 text-xs font-semibold uppercase ${
                      localNaap.unit === u
                        ? 'bg-[#141820] text-white'
                        : 'text-[#5A6475] hover:text-[#141820]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {MEASUREMENT_FIELDS.map(({ key, label, guide }) => (
                <label
                  key={key}
                  className="block rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#141820]">{label}</span>
                    <span className="font-mono text-[11px] text-[#5A6475]">{localNaap.unit}</span>
                  </div>
                  <input
                    type="number"
                    step="0.5"
                    value={localNaap[key]}
                    onChange={(e) =>
                      setLocalNaap((prev) => ({
                        ...prev,
                        [key]: Math.max(0, Number(e.target.value)),
                      }))
                    }
                    className="mt-1.5 w-full rounded-md border border-[#DCE1E7] bg-white px-2.5 py-1.5 font-mono text-sm font-semibold text-[#141820] tabular-nums"
                  />
                  <span className="mt-1 block text-[11px] text-[#5A6475]">{guide}</span>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#EEF1F4] pt-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold text-[#5A6475]">Fit Ease:</span>
                {(['Slim', 'Regular', 'Loose'] as FitEase[]).map((ease) => (
                  <button
                    key={ease}
                    type="button"
                    onClick={() => setLocalNaap((p) => ({ ...p, fitEase: ease }))}
                    className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                      localNaap.fitEase === ease
                        ? 'border-[#E03E2D] bg-[#E03E2D]/10 text-[#E03E2D]'
                        : 'border-[#DCE1E7] bg-[#F8F9FA] text-[#141820]'
                    }`}
                  >
                    {ease}
                  </button>
                ))}
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#141820]">
                <input
                  type="checkbox"
                  checked={localNaap.homeVisitRequested}
                  onChange={(e) =>
                    setLocalNaap((p) => ({ ...p, homeVisitRequested: e.target.checked }))
                  }
                  className="accent-[#E03E2D]"
                />
                <Home className="h-3.5 w-3.5 text-[#5A6475]" />
                <span>Request Tailor Home Visit for Naap</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleSaveNaap}
                className="rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-4 py-2 text-xs font-semibold text-[#141820] hover:bg-[#EEF1F4]"
              >
                {naapSavedNotice ? 'Naap Saved' : 'Save Naap Profile'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveMeasurements(localNaap);
                  setSubTab('checkout');
                }}
                className="rounded-lg bg-[#E03E2D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#c93424]"
              >
                Continue to Costing &amp; Checkout
              </button>
            </div>
          </div>

          {/* Measurement Guide Sidebar */}
          <aside className="space-y-4 rounded-xl border border-[#DCE1E7] bg-white p-6 lg:col-span-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#141820]">
              <Ruler className="h-4 w-4 text-[#E03E2D]" />
              <span>Kaise Naapein · Measuring Guide</span>
            </div>
            <div className="rounded-lg bg-[#F8F9FA] p-4">
              <svg viewBox="0 0 220 260" className="mx-auto h-52 w-full">
                <circle cx="110" cy="30" r="18" fill="#DCE1E7" />
                <path
                  d="M74 62 Q110 52 146 62 L162 115 L142 120 L138 92 L138 228 L114 228 L112 152 L108 152 L106 228 L82 228 L82 92 L78 120 L58 115 Z"
                  fill="#EEF1F4"
                  stroke="#5A6475"
                  strokeWidth="1.5"
                />
                {/* Guide lines */}
                <line x1="74" y1="62" x2="146" y2="62" stroke="#E03E2D" strokeWidth="1.8" strokeDasharray="3 2" />
                <line x1="80" y1="95" x2="140" y2="95" stroke="#141820" strokeWidth="1.6" />
                <line x1="82" y1="125" x2="138" y2="125" stroke="#E03E2D" strokeWidth="1.6" />
                <line x1="80" y1="152" x2="140" y2="152" stroke="#141820" strokeWidth="1.6" />
                <text x="150" y="65" fontSize="9" fill="#E03E2D" fontWeight="600">Shoulder</text>
                <text x="145" y="98" fontSize="9" fill="#141820" fontWeight="600">Bust/Chest</text>
                <text x="145" y="128" fontSize="9" fill="#E03E2D" fontWeight="600">Waist</text>
                <text x="145" y="155" fontSize="9" fill="#141820" fontWeight="600">Hips</text>
              </svg>
            </div>
            <ul className="space-y-2 text-xs text-[#5A6475]">
              <li>1. Keep tape snug but never tight; insert one finger underneath.</li>
              <li>2. Stand straight with heels together when measuring length.</li>
              <li>3. Free alteration or remake guarantee applies if fitting differs from submitted Naap.</li>
            </ul>
          </aside>
        </div>
      )}

      {/* SUBTAB 2: COSTING BILL & CHECKOUT */}
      {subTab === 'checkout' && (
        <form
          onSubmit={handlePlaceOrder}
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          <div className="space-y-5 rounded-xl border border-[#DCE1E7] bg-white p-6 lg:col-span-7">
            <h2 className="text-lg font-semibold text-[#141820]">
              Delivery &amp; Payment Details
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[#5A6475]">Full Name</span>
                <input
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-3 py-2 text-sm text-[#141820]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[#5A6475]">Mobile / WhatsApp</span>
                <input
                  required
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-3 py-2 text-sm text-[#141820]"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[#5A6475]">Delivery Address</span>
              <input
                required
                type="text"
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                className="w-full rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-3 py-2 text-sm text-[#141820]"
              />
            </label>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#5A6475]">Payment Option</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(['UPI', 'Card', 'COD', '50% Advance'] as PaymentMethod[]).map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setPaymentMethod(pm)}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      paymentMethod === pm
                        ? 'border-[#141820] bg-[#141820] text-white'
                        : 'border-[#DCE1E7] bg-[#F8F9FA] text-[#141820]'
                    }`}
                  >
                    {pm}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] p-4 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#141820]">
                <input
                  type="checkbox"
                  checked={swatchFirst}
                  onChange={(e) => setSwatchFirst(e.target.checked)}
                  className="accent-[#E03E2D]"
                />
                <span>
                  Send Physical Fabric Swatch First (+₹{pricing.swatchSampleFee})
                </span>
              </label>

              <label className="flex items-center gap-2">
                <span className="font-medium text-[#5A6475]">
                  Promo Discount (max {pricing.maxDiscountPercent}%):
                </span>
                <input
                  type="number"
                  min={0}
                  max={pricing.maxDiscountPercent}
                  value={discountPercent}
                  onChange={(e) =>
                    setDiscountPercent(
                      Math.min(pricing.maxDiscountPercent, Math.max(0, Number(e.target.value)))
                    )
                  }
                  className="w-16 rounded border border-[#DCE1E7] bg-white px-2 py-1 font-mono font-semibold tabular-nums"
                />
                <span>%</span>
              </label>
            </div>
          </div>

          {/* Transparent ERP Costing Breakdown */}
          <div className="flex flex-col justify-between rounded-xl border border-[#DCE1E7] bg-white p-6 lg:col-span-5">
            <div>
              <h2 className="text-lg font-semibold text-[#141820]">Auto-Costing Bill</h2>
              <p className="mt-0.5 text-xs text-[#5A6475]">
                {draft.category} · {draft.garmentType} ({draft.silhouette}, {draft.neckline})
              </p>

              {draft.previewDataUrl && (
                <div className="mt-4 flex items-center gap-4 rounded-lg border border-[#EEF1F4] bg-[#F8F9FA] p-3">
                  <img
                    src={draft.previewDataUrl}
                    alt="Designed garment preview"
                    className="h-20 w-24 rounded border border-[#DCE1E7] bg-white object-contain"
                  />
                  <div className="text-xs text-[#5A6475]">
                    <div className="font-semibold text-[#141820]">
                      {selectedFabric?.name} · {yardage} m
                    </div>
                    <div className="mt-0.5">
                      Naap: {localNaap.bustChest}/{localNaap.waist}/{localNaap.hips} {localNaap.unit} ({localNaap.fitEase})
                    </div>
                    {draft.trimsSummary.length > 0 && (
                      <div className="mt-0.5 truncate max-w-[220px]">
                        Extras: {draft.trimsSummary.join(', ')}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <dl className="mt-5 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#5A6475]">
                    Fabric ({yardage} m × ₹{selectedFabric?.ratePerMeter})
                  </dt>
                  <dd className="font-mono font-medium tabular-nums">₹{costing.fabricCost}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5A6475]">Tailor Stitching Charge</dt>
                  <dd className="font-mono font-medium tabular-nums">₹{costing.tailorCost}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5A6475]">
                    Design &amp; Trims ({draft.extrasCount} items)
                  </dt>
                  <dd className="font-mono font-medium tabular-nums">₹{costing.extrasCost}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5A6475]">Delivery</dt>
                  <dd className="font-mono font-medium tabular-nums">
                    {costing.deliveryCost === 0 ? 'Free' : `₹${costing.deliveryCost}`}
                  </dd>
                </div>
                {costing.swatchFee > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-[#5A6475]">Fabric Swatch Dispatch</dt>
                    <dd className="font-mono font-medium tabular-nums">₹{costing.swatchFee}</dd>
                  </div>
                )}
                {costing.discountAmount > 0 && (
                  <div className="flex justify-between text-[#16A34A]">
                    <dt>Discount ({discountPercent}%)</dt>
                    <dd className="font-mono font-medium tabular-nums">
                      −₹{costing.discountAmount}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#EEF1F4] pt-2.5">
                  <dt className="text-[#5A6475]">GST ({pricing.gstPercent}%)</dt>
                  <dd className="font-mono font-medium tabular-nums">₹{costing.gstAmount}</dd>
                </div>
                <div className="flex justify-between border-t border-[#DCE1E7] pt-3 text-base font-bold text-[#141820]">
                  <dt>Total Payable</dt>
                  <dd className="font-mono tabular-nums">
                    ₹{costing.totalAmount.toLocaleString('en-IN')}
                  </dd>
                </div>
              </dl>
            </div>

            <button
              type="submit"
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-[#E03E2D] px-5 py-3 text-sm font-semibold text-white hover:bg-[#c93424]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Confirm Custom Order · ₹{costing.totalAmount.toLocaleString('en-IN')}</span>
            </button>
          </div>
        </form>
      )}

      {/* SUBTAB 3: ORDER TRACKING, GST INVOICE & TAILOR CHAT */}
      {subTab === 'track' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Order List */}
          <div className="space-y-3 lg:col-span-4">
            <h2 className="text-sm font-semibold text-[#141820]">Your Orders</h2>
            {orders.map((ord) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => {
                  setActiveOrderId(ord.id);
                  setShowInvoice(false);
                }}
                className={`w-full rounded-xl border p-4 text-left transition-colors ${
                  activeOrder?.id === ord.id
                    ? 'border-[#141820] bg-white shadow-xs'
                    : 'border-[#DCE1E7] bg-white/70 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-[#141820] tabular-nums">
                    Order {ord.orderNumber}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      ord.status === 'Delivered'
                        ? 'text-[#16A34A]'
                        : ord.status === 'Cancelled'
                          ? 'text-[#DC2626]'
                          : 'text-[#E03E2D]'
                    }`}
                  >
                    {ord.status}
                  </span>
                </div>
                <div className="mt-1 text-xs font-medium text-[#141820]">
                  {ord.garmentType} · {ord.fabricName}
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-[#5A6475]">
                  <span>Est. {ord.deliveryEstimate}</span>
                  <span className="font-mono font-semibold text-[#141820] tabular-nums">
                    ₹{ord.costingBreakdown.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Selected Order Detail */}
          {activeOrder && (
            <div className="space-y-5 rounded-xl border border-[#DCE1E7] bg-white p-6 lg:col-span-8 print-only-card">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EEF1F4] pb-4">
                <div>
                  <div className="text-xs font-medium text-[#5A6475]">
                    Order {activeOrder.orderNumber} · {activeOrder.category} ·{' '}
                    {activeOrder.paymentMethod}
                  </div>
                  <h2 className="mt-1 text-xl font-semibold text-[#141820]">
                    {activeOrder.garmentType} in {activeOrder.fabricName}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5A6475]">
                    Tailor: {activeOrder.tailorName ?? 'Assigning Master Tailor'} · Delivery est.{' '}
                    {activeOrder.deliveryEstimate}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 no-print">
                  <button
                    type="button"
                    onClick={() => setShowInvoice((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-3 py-1.5 text-xs font-semibold text-[#141820] hover:bg-[#EEF1F4]"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>{showInvoice ? 'Hide GST Invoice' : 'GST Invoice'}</span>
                  </button>
                  {(activeOrder.status === 'Placed' || activeOrder.status === 'Fabric Ready') && (
                    <button
                      type="button"
                      onClick={() => onRequestAlterationOrCancel(activeOrder.id, 'cancel')}
                      className="rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/5 px-3 py-1.5 text-xs font-semibold text-[#DC2626]"
                    >
                      Free Cancel
                    </button>
                  )}
                  {activeOrder.status !== 'Cancelled' && !activeOrder.alterationRequested && (
                    <button
                      type="button"
                      onClick={() => onRequestAlterationOrCancel(activeOrder.id, 'alteration')}
                      className="rounded-lg border border-[#DCE1E7] px-3 py-1.5 text-xs font-semibold text-[#141820]"
                    >
                      Request Alteration
                    </button>
                  )}
                </div>
              </div>

              {/* 6-Step Progress Timeline */}
              {activeOrder.status !== 'Cancelled' ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                  {LIFECYCLE_STEPS.map((st, idx) => {
                    const currentIdx = LIFECYCLE_STEPS.indexOf(activeOrder.status);
                    const done = idx <= currentIdx;
                    const active = idx === currentIdx;
                    return (
                      <div
                        key={st}
                        className={`rounded-lg border p-2.5 text-xs ${
                          active
                            ? 'border-[#E03E2D] bg-[#E03E2D]/5'
                            : done
                              ? 'border-[#141820]/25 bg-[#F8F9FA]'
                              : 'border-[#EEF1F4] bg-white text-[#9AA4B2]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] font-bold">0{idx + 1}</span>
                          {done && <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />}
                        </div>
                        <div className="mt-1 font-semibold text-[#141820]">{st}</div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/5 px-4 py-3 text-xs font-semibold text-[#DC2626]">
                  Order cancelled before fabric cutting (eligible for full refund).
                </div>
              )}

              {/* Printable GST Invoice */}
              {showInvoice && (
                <div className="rounded-xl border border-[#DCE1E7] bg-[#F8F9FA] p-5">
                  <div className="flex items-center justify-between border-b border-[#DCE1E7] pb-3">
                    <div>
                      <div className="font-display text-base font-bold text-[#141820]">
                        VastraKraft Tax Invoice
                      </div>
                      <div className="text-xs text-[#5A6475]">
                        Invoice #{activeOrder.orderNumber.replace('#', 'VK-')} · GSTIN 08AABCV1234F1Z5
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#141820] px-3 py-1.5 text-xs font-semibold text-white no-print"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print / Save PDF</span>
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <div className="font-semibold text-[#141820]">{activeOrder.customerName}</div>
                      <div className="text-[#5A6475]">{activeOrder.customerPhone}</div>
                      <div className="text-[#5A6475]">{activeOrder.customerAddress}</div>
                    </div>
                    <div className="space-y-1 text-right font-mono tabular-nums">
                      <div>Fabric ({activeOrder.yardageMeters}m): ₹{activeOrder.costingBreakdown.fabricCost}</div>
                      <div>Stitching: ₹{activeOrder.costingBreakdown.tailorCost}</div>
                      <div>Trims &amp; Extras: ₹{activeOrder.costingBreakdown.extrasCost}</div>
                      <div>GST ({pricing.gstPercent}%): ₹{activeOrder.costingBreakdown.gstAmount}</div>
                      <div className="font-bold text-[#141820]">
                        Grand Total: ₹{activeOrder.costingBreakdown.totalAmount.toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Garment Preview + Measurements + Tailor Chat */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-3 rounded-lg border border-[#EEF1F4] bg-[#F8F9FA] p-4 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[#141820]">
                    <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
                    <span>Specs &amp; Submitted Naap ({activeOrder.measurements.unit})</span>
                  </div>
                  {activeOrder.previewDataUrl && (
                    <img
                      src={activeOrder.previewDataUrl}
                      alt="Order design sketch"
                      className="h-36 w-full rounded border border-[#DCE1E7] bg-white object-contain"
                    />
                  )}
                  <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                    <div>Bust: {activeOrder.measurements.bustChest}</div>
                    <div>Waist: {activeOrder.measurements.waist}</div>
                    <div>Hips: {activeOrder.measurements.hips}</div>
                    <div>Shoulder: {activeOrder.measurements.shoulder}</div>
                    <div>Sleeve: {activeOrder.measurements.sleeveLength}</div>
                    <div>Length: {activeOrder.measurements.topLength}</div>
                  </div>
                  {activeOrder.trimsSummary.length > 0 && (
                    <div className="text-[#5A6475]">
                      Trims: {activeOrder.trimsSummary.join(' · ')}
                    </div>
                  )}
                </div>

                {/* Chat with Tailor */}
                <div className="flex flex-col justify-between rounded-lg border border-[#EEF1F4] bg-[#F8F9FA] p-4 text-xs no-print">
                  <div>
                    <div className="flex items-center gap-2 font-semibold text-[#141820]">
                      <MessageSquare className="h-4 w-4 text-[#E03E2D]" />
                      <span>Updates &amp; Tailor Chat</span>
                    </div>
                    <div className="mt-3 max-h-40 space-y-2 overflow-y-auto pr-1">
                      {activeOrder.messages.length === 0 ? (
                        <p className="text-[#5A6475]">No messages yet. Message your tailor below.</p>
                      ) : (
                        activeOrder.messages.map((m) => (
                          <div
                            key={m.id}
                            className="rounded-lg border border-[#DCE1E7] bg-white p-2.5"
                          >
                            <div className="flex items-center justify-between text-[11px] font-semibold text-[#141820]">
                              <span>{m.sender}</span>
                              <span className="font-normal text-[#5A6475]">{m.timestamp}</span>
                            </div>
                            <p className="mt-1 text-[#141820]">{m.text}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <form
                    className="mt-3 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      onAddMessage(activeOrder.id, 'Customer', chatInput);
                      setChatInput('');
                    }}
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Message tailor about fit or delivery..."
                      className="flex-1 rounded-lg border border-[#DCE1E7] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#141820] px-3 py-1.5 font-semibold text-white hover:bg-[#E03E2D]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
