import React, { useState } from 'react';
import { Check, MessageSquare, Ruler, Scissors, Send, Star, X } from 'lucide-react';
import { OrderRecord, OrderStatus, TailorProfile } from '../types/erp';

interface TailorPanelProps {
  orders: OrderRecord[];
  tailors: TailorProfile[];
  onRespondToOrder: (orderId: string, accepted: boolean, quotedRate: number) => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onAddMessage: (orderId: string, sender: 'Tailor', text: string) => void;
}

export const TailorPanel: React.FC<TailorPanelProps> = ({
  orders,
  tailors,
  onRespondToOrder,
  onUpdateStatus,
  onAddMessage,
}) => {
  const [selectedTailorId, setSelectedTailorId] = useState<string>(tailors[0]?.id ?? '');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id ?? '');
  const [rateInput, setRateInput] = useState<number>(350);
  const [replyText, setReplyText] = useState('');
  const [naapUnitView, setNaapUnitView] = useState<'cm' | 'in'>('cm');

  const activeTailor = tailors.find((t) => t.id === selectedTailorId) ?? tailors[0];
  const assignedOrders = orders.filter(
    (o) => !activeTailor || o.tailorId === activeTailor.id || o.tailorId === null
  );
  const activeOrder =
    assignedOrders.find((o) => o.id === selectedOrderId) ?? assignedOrders[0] ?? null;

  const formatMeasure = (val: number, origUnit: 'cm' | 'in') => {
    if (origUnit === naapUnitView) return `${val} ${naapUnitView}`;
    const converted = naapUnitView === 'in' ? val / 2.54 : val * 2.54;
    return `${(Math.round(converted * 10) / 10).toFixed(1)} ${naapUnitView}`;
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-8 sm:px-6">
      {/* Header & Tailor Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE1E7] pb-4">
        <div>
          <p className="text-xs font-medium text-[#5A6475]">
            Tailor Web Panel · Order Specs, Naap, Stitching Rate &amp; Status
          </p>
          <h1 className="font-display text-2xl font-semibold text-[#141820] sm:text-3xl">
            Tailor: Dekho, Rate Do, Banao
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-[#5A6475]">
            <span>Active Tailor:</span>
            <select
              value={selectedTailorId}
              onChange={(e) => setSelectedTailorId(e.target.value)}
              className="rounded-lg border border-[#DCE1E7] bg-white px-3 py-1.5 font-semibold text-[#141820]"
            >
              {tailors.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.city})
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Tailor Payout & Rating KPI Strip */}
      {activeTailor && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-[#DCE1E7] bg-white p-4">
            <div className="text-xs text-[#5A6475]">Specialty</div>
            <div className="mt-1 truncate text-sm font-semibold text-[#141820]">
              {activeTailor.specialty}
            </div>
          </div>
          <div className="rounded-xl border border-[#DCE1E7] bg-white p-4">
            <div className="text-xs text-[#5A6475]">Completed Orders</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#141820] tabular-nums">
              {activeTailor.completedCount}
            </div>
          </div>
          <div className="rounded-xl border border-[#DCE1E7] bg-white p-4">
            <div className="text-xs text-[#5A6475]">Weekly Payout Due</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#16A34A] tabular-nums">
              ₹{activeTailor.weeklyPayoutPending.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-xl border border-[#DCE1E7] bg-white p-4">
            <div className="text-xs text-[#5A6475]">Customer Rating</div>
            <div className="mt-1 flex items-center gap-1.5 font-mono text-xl font-bold text-[#141820] tabular-nums">
              <Star className="h-4 w-4 fill-[#D97706] text-[#D97706]" />
              <span>{activeTailor.rating}</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Split Queue + Order Workbench */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-4">
          <h2 className="text-sm font-semibold text-[#141820]">
            Assigned &amp; Open Orders ({assignedOrders.length})
          </h2>
          {assignedOrders.map((ord) => (
            <button
              key={ord.id}
              type="button"
              onClick={() => {
                setSelectedOrderId(ord.id);
                setRateInput(ord.tailorQuotedRate ?? ord.costingBreakdown.tailorCost);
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
                    ord.tailorAccepted === 'accepted'
                      ? 'text-[#16A34A]'
                      : ord.tailorAccepted === 'rejected'
                        ? 'text-[#DC2626]'
                        : 'text-[#D97706]'
                  }`}
                >
                  {ord.tailorAccepted === 'accepted'
                    ? `Accepted · ${ord.status}`
                    : ord.tailorAccepted === 'rejected'
                      ? 'Declined'
                      : 'Naya Order'}
                </span>
              </div>
              <div className="mt-1 text-xs font-semibold text-[#141820]">
                {ord.garmentType} ({ord.category})
              </div>
              <div className="mt-1 text-xs text-[#5A6475]">
                {ord.fabricName} · {ord.yardageMeters} m · Due {ord.deliveryEstimate}
              </div>
            </button>
          ))}
        </div>

        {/* Tailor Order Inspection & Action Workbench */}
        {activeOrder ? (
          <div className="space-y-5 rounded-xl border border-[#DCE1E7] bg-white p-6 lg:col-span-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EEF1F4] pb-4">
              <div>
                <div className="text-xs font-medium text-[#5A6475]">
                  Order {activeOrder.orderNumber} · {activeOrder.customerName} ·{' '}
                  {activeOrder.measurements.fitEase} Fit
                </div>
                <h2 className="mt-1 text-xl font-semibold text-[#141820]">
                  {activeOrder.garmentType} — {activeOrder.silhouette}, {activeOrder.neckline}
                </h2>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="font-medium text-[#5A6475]">Status:</span>
                <select
                  value={activeOrder.status}
                  onChange={(e) => onUpdateStatus(activeOrder.id, e.target.value as OrderStatus)}
                  className="rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-3 py-1.5 font-semibold text-[#141820]"
                >
                  {(['Placed', 'Fabric Ready', 'Stitching', 'QC Check', 'Shipped', 'Delivered'] as OrderStatus[]).map(
                    (st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            {/* Design Preview + Specs + Naap Table */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
              <div className="space-y-3 rounded-lg border border-[#EEF1F4] bg-[#F8F9FA] p-4 md:col-span-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#141820]">
                  <Scissors className="h-4 w-4 text-[#E03E2D]" />
                  <span>Design &amp; Cutting Sheet</span>
                </div>
                {activeOrder.previewDataUrl ? (
                  <img
                    src={activeOrder.previewDataUrl}
                    alt="Customer custom sketch"
                    className="h-44 w-full rounded border border-[#DCE1E7] bg-white object-contain"
                  />
                ) : (
                  <div className="flex h-36 items-center justify-center rounded border border-dashed border-[#DCE1E7] bg-white text-xs text-[#5A6475]">
                    Standard flat pattern ({activeOrder.garmentType})
                  </div>
                )}
                <dl className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#5A6475]">Fabric:</dt>
                    <dd className="font-semibold text-[#141820]">
                      {activeOrder.fabricName} ({activeOrder.yardageMeters} m)
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5A6475]">Sleeves:</dt>
                    <dd className="font-semibold text-[#141820]">{activeOrder.sleeveStyle}</dd>
                  </div>
                  <div>
                    <dt className="text-[#5A6475]">Trims / Work:</dt>
                    <dd className="mt-0.5 font-medium text-[#141820]">
                      {activeOrder.trimsSummary.length
                        ? activeOrder.trimsSummary.join(', ')
                        : 'Standard finish'}
                    </dd>
                  </div>
                  {activeOrder.designNotes && (
                    <div className="rounded border border-[#DCE1E7] bg-white p-2 text-[#141820]">
                      <span className="font-semibold">Customer Note:</span> “{activeOrder.designNotes}”
                    </div>
                  )}
                </dl>
              </div>

              <div className="space-y-3 rounded-lg border border-[#EEF1F4] bg-[#F8F9FA] p-4 md:col-span-7">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#141820]">
                    <Ruler className="h-4 w-4 text-[#E03E2D]" />
                    <span>Customer Naap (12 Points)</span>
                  </div>
                  <div className="inline-flex rounded border border-[#DCE1E7] bg-white p-0.5 text-[11px]">
                    {(['cm', 'in'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setNaapUnitView(u)}
                        className={`rounded px-2 py-0.5 font-semibold uppercase ${
                          naapUnitView === u ? 'bg-[#141820] text-white' : 'text-[#5A6475]'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                  {(
                    [
                      ['Height', activeOrder.measurements.height],
                      ['Bust / Chest', activeOrder.measurements.bustChest],
                      ['Waist', activeOrder.measurements.waist],
                      ['Hips', activeOrder.measurements.hips],
                      ['Shoulder', activeOrder.measurements.shoulder],
                      ['Sleeve', activeOrder.measurements.sleeveLength],
                      ['Armhole', activeOrder.measurements.armhole],
                      ['Neck Front', activeOrder.measurements.neckFront],
                      ['Neck Back', activeOrder.measurements.neckBack],
                      ['Top Length', activeOrder.measurements.topLength],
                      ['Bottom Len', activeOrder.measurements.bottomLength],
                      ['Inseam', activeOrder.measurements.inseam],
                    ] as [string, number][]
                  ).map(([lbl, v]) => (
                    <div
                      key={lbl}
                      className="flex items-center justify-between rounded border border-[#DCE1E7] bg-white px-2.5 py-1.5"
                    >
                      <span className="text-[#5A6475]">{lbl}</span>
                      <span className="font-mono font-semibold text-[#141820] tabular-nums">
                        {formatMeasure(v, activeOrder.measurements.unit)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Mera Rate + Accept / Reject */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DCE1E7] bg-white p-3">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#141820]">
                    <span>Mera Stitching Rate: ₹</span>
                    <input
                      type="number"
                      min={100}
                      step={10}
                      value={rateInput}
                      onChange={(e) => setRateInput(Number(e.target.value))}
                      className="w-24 rounded border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1 font-mono text-sm font-bold tabular-nums"
                    />
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRespondToOrder(activeOrder.id, true, rateInput)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#E03E2D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#c93424]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondToOrder(activeOrder.id, false, rateInput)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE1E7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141820] hover:border-[#DC2626] hover:text-[#DC2626]"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Tailor Message Box */}
            <div className="rounded-lg border border-[#EEF1F4] bg-[#F8F9FA] p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[#141820]">
                <MessageSquare className="h-4 w-4 text-[#E03E2D]" />
                <span>Order Notes &amp; Customer Chat</span>
              </div>
              <div className="mt-2 max-h-28 space-y-1.5 overflow-y-auto">
                {activeOrder.messages.map((m) => (
                  <div key={m.id} className="rounded border border-[#DCE1E7] bg-white px-3 py-1.5">
                    <span className="font-semibold text-[#141820]">{m.sender}: </span>
                    <span>{m.text}</span>
                    <span className="ml-2 text-[10px] text-[#5A6475]">{m.timestamp}</span>
                  </div>
                ))}
              </div>
              <form
                className="mt-2.5 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  onAddMessage(activeOrder.id, 'Tailor', replyText);
                  setReplyText('');
                }}
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Update customer or admin on stitching progress..."
                  className="flex-1 rounded-lg border border-[#DCE1E7] bg-white px-3 py-1.5"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#141820] px-3 py-1.5 font-semibold text-white"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Reply</span>
                </button>
              </form>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[#DCE1E7] bg-white p-8 text-center text-sm text-[#5A6475] lg:col-span-8">
            No orders assigned to this tailor yet.
          </div>
        )}
      </div>
    </div>
  );
};
