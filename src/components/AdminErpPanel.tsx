import React, { useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Percent,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { GARMENT_TYPES } from '../data/erpSeed';
import {
  FabricItem,
  GarmentType,
  OrderRecord,
  OrderStatus,
  PricingRules,
  TailorProfile,
  WholesalerProfile,
} from '../types/erp';

interface AdminErpPanelProps {
  orders: OrderRecord[];
  fabrics: FabricItem[];
  wholesalers: WholesalerProfile[];
  tailors: TailorProfile[];
  pricing: PricingRules;
  onAssignTailor: (orderId: string, tailorId: string) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onRestockFabric: (fabricId: string, addMeters: number) => void;
  onAddFabric: (fabric: Omit<FabricItem, 'id'>) => void;
  onUpdatePricing: (patch: Partial<PricingRules>) => void;
  onToggleTailorActive: (tailorId: string) => void;
}

type AdminSection = 'overview' | 'orders' | 'stock' | 'partners' | 'pricing';

export const AdminErpPanel: React.FC<AdminErpPanelProps> = ({
  orders,
  fabrics,
  wholesalers,
  tailors,
  pricing,
  onAssignTailor,
  onUpdateOrderStatus,
  onRestockFabric,
  onAddFabric,
  onUpdatePricing,
  onToggleTailorActive,
}) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');

  // New Fabric Form
  const [newFabric, setNewFabric] = useState({
    code: 'SW-NEW-07',
    name: '',
    quality: 'A' as FabricItem['quality'],
    stockMeters: 150,
    lowStockThreshold: 80,
    ratePerMeter: 240,
    wholesaler: wholesalers[0]?.name ?? 'Surat Heritage Mills',
    colorHex: '#2B4C7E',
    composition: '100% Cotton Poplin',
  });

  const lowStockFabrics = fabrics.filter((f) => f.stockMeters <= f.lowStockThreshold);
  const stitchingCount = orders.filter((o) => o.status === 'Stitching').length;
  const activeTailorsCount = tailors.filter((t) => t.active).length;

  const filteredOrders = orders.filter((o) => {
    const matchesStatus = statusFilter === 'All' || o.status === statusFilter;
    const q = orderSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.fabricName.toLowerCase().includes(q) ||
      o.garmentType.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const handleAddFabric = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFabric.name.trim()) return;
    onAddFabric(newFabric);
    setNewFabric((p) => ({ ...p, name: '', code: `SW-NEW-0${fabrics.length + 2}` }));
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr]">
        {/* Left ERP Sidebar */}
        <aside className="flex flex-col justify-between rounded-xl border border-[#DCE1E7] bg-[#141820] p-4 text-white lg:min-h-[640px]">
          <div>
            <div className="border-b border-white/10 pb-3">
              <div className="text-[11px] font-medium text-[#9AA4B2]">VastraKraft ERP</div>
              <div className="font-display text-lg font-semibold">Admin Operations</div>
            </div>

            <nav className="mt-4 space-y-1">
              {(
                [
                  ['overview', 'Dashboard', LayoutDashboard],
                  ['orders', 'Orders & Dispatch', ClipboardList],
                  ['stock', 'Stock & Fabrics', Boxes],
                  ['partners', 'Wholesalers & Tailors', Users],
                  ['pricing', 'Pricing & GST', Percent],
                ] as [AdminSection, string, React.ElementType][]
              ).map(([id, label, Icon]) => {
                const active = section === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSection(id)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#E03E2D] text-white'
                        : 'text-[#C6CDD8] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-6 rounded-lg border border-white/10 bg-white/5 p-3 text-xs text-[#C6CDD8]">
            <div className="font-semibold text-white">Low Stock Alerts</div>
            <div className="mt-1 font-mono tabular-nums">
              {lowStockFabrics.length} fabric{lowStockFabrics.length === 1 ? '' : 's'} below threshold
            </div>
          </div>
        </aside>

        {/* Main ERP Viewport */}
        <div className="space-y-6">
          {/* OVERVIEW */}
          {section === 'overview' && (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-xl border border-[#DCE1E7] bg-white p-5">
                  <div className="text-xs font-medium text-[#5A6475]">Total Active Orders</div>
                  <div className="mt-2 font-mono text-2xl font-bold text-[#141820] tabular-nums">
                    {orders.length}
                  </div>
                </div>
                <div className="rounded-xl border border-[#DCE1E7] bg-white p-5">
                  <div className="text-xs font-medium text-[#5A6475]">In Stitching</div>
                  <div className="mt-2 font-mono text-2xl font-bold text-[#141820] tabular-nums">
                    {stitchingCount}
                  </div>
                </div>
                <div className="rounded-xl border border-[#DCE1E7] bg-white p-5">
                  <div className="text-xs font-medium text-[#5A6475]">Low Stock Fabrics</div>
                  <div className="mt-2 font-mono text-2xl font-bold text-[#E03E2D] tabular-nums">
                    {lowStockFabrics.length}
                  </div>
                </div>
                <div className="rounded-xl border border-[#DCE1E7] bg-white p-5">
                  <div className="text-xs font-medium text-[#5A6475]">Tailors Active</div>
                  <div className="mt-2 font-mono text-2xl font-bold text-[#141820] tabular-nums">
                    {activeTailorsCount}
                  </div>
                </div>
              </div>

              {/* Stock & Fabrics Summary Table */}
              <div className="rounded-xl border border-[#DCE1E7] bg-white">
                <div className="flex items-center justify-between border-b border-[#EEF1F4] px-5 py-4">
                  <h2 className="text-sm font-semibold text-[#141820]">
                    Fabric Inventory Watchlist
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSection('stock')}
                    className="text-xs font-semibold text-[#E03E2D] hover:underline"
                  >
                    Manage Stock
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#EEF1F4] bg-[#F8F9FA] text-[#5A6475]">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Fabric</th>
                        <th className="px-4 py-3 font-semibold">Quality</th>
                        <th className="px-4 py-3 font-semibold">Stock</th>
                        <th className="px-4 py-3 text-right font-semibold">Rate / m</th>
                        <th className="px-5 py-3 font-semibold">Wholesaler</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF1F4]">
                      {fabrics.map((fab) => {
                        const isLow = fab.stockMeters <= fab.lowStockThreshold;
                        return (
                          <tr key={fab.id} className="hover:bg-[#F8F9FA]">
                            <td className="px-5 py-3 font-semibold text-[#141820]">{fab.name}</td>
                            <td className="px-4 py-3 font-mono">{fab.quality}</td>
                            <td className="px-4 py-3 font-mono tabular-nums">
                              {fab.stockMeters} m{' '}
                              {isLow && (
                                <span className="ml-1.5 inline-flex items-center gap-1 font-sans font-semibold text-[#D97706]">
                                  <AlertTriangle className="h-3 w-3" /> Low stock
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              ₹{fab.ratePerMeter}
                            </td>
                            <td className="px-5 py-3 text-[#5A6475]">{fab.wholesaler}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* ORDERS & DISPATCH */}
          {section === 'orders' && (
            <div className="space-y-4 rounded-xl border border-[#DCE1E7] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-[#141820]">
                  Orders &amp; Tailor Assignment
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="absolute top-2 left-2.5 h-3.5 w-3.5 text-[#5A6475]" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search order #, customer, fabric..."
                      className="rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] py-1.5 pr-3 pl-8 text-xs"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'All' | OrderStatus)}
                    className="rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 text-xs font-medium"
                  >
                    <option value="All">All Statuses</option>
                    {(['Placed', 'Fabric Ready', 'Stitching', 'QC Check', 'Shipped', 'Delivered', 'Cancelled'] as OrderStatus[]).map(
                      (st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#EEF1F4] bg-[#F8F9FA] text-[#5A6475]">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">Order</th>
                      <th className="px-3 py-2.5 font-semibold">Customer</th>
                      <th className="px-3 py-2.5 font-semibold">Garment &amp; Fabric</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                      <th className="px-3 py-2.5 font-semibold">Assigned Tailor</th>
                      <th className="px-3 py-2.5 font-semibold">Lifecycle Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1F4]">
                    {filteredOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#F8F9FA]">
                        <td className="px-3 py-3 font-mono font-bold text-[#141820] tabular-nums">
                          {ord.orderNumber}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-semibold text-[#141820]">{ord.customerName}</div>
                          <div className="text-[11px] text-[#5A6475]">{ord.paymentMethod}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-[#141820]">{ord.garmentType}</div>
                          <div className="text-[11px] text-[#5A6475]">
                            {ord.fabricName} · {ord.yardageMeters}m
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums">
                          ₹{ord.costingBreakdown.totalAmount.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-3">
                          <select
                            value={ord.tailorId || ''}
                            onChange={(e) => onAssignTailor(ord.id, e.target.value)}
                            className="rounded border border-[#DCE1E7] bg-white px-2 py-1 text-xs font-medium"
                          >
                            <option value="">Unassigned</option>
                            {tailors.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-3">
                          <select
                            value={ord.status}
                            onChange={(e) =>
                              onUpdateOrderStatus(ord.id, e.target.value as OrderStatus)
                            }
                            className="rounded border border-[#DCE1E7] bg-white px-2 py-1 text-xs font-semibold"
                          >
                            {(['Placed', 'Fabric Ready', 'Stitching', 'QC Check', 'Shipped', 'Delivered', 'Cancelled'] as OrderStatus[]).map(
                              (st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              )
                            )}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STOCK & FABRICS */}
          {section === 'stock' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-[#DCE1E7] bg-white p-5">
                <h2 className="mb-4 text-base font-semibold text-[#141820]">
                  Fabric Stock &amp; Wholesaler Replenishment
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#EEF1F4] bg-[#F8F9FA] text-[#5A6475]">
                      <tr>
                        <th className="px-3 py-2.5 font-semibold">Code</th>
                        <th className="px-3 py-2.5 font-semibold">Fabric</th>
                        <th className="px-3 py-2.5 font-semibold">Quality</th>
                        <th className="px-3 py-2.5 font-semibold">Stock (m)</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Rate / m</th>
                        <th className="px-3 py-2.5 font-semibold">Wholesaler</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF1F4]">
                      {fabrics.map((fab) => {
                        const isLow = fab.stockMeters <= fab.lowStockThreshold;
                        return (
                          <tr key={fab.id}>
                            <td className="px-3 py-2.5 font-mono text-[#5A6475]">{fab.code}</td>
                            <td className="px-3 py-2.5 font-semibold text-[#141820]">
                              <span
                                className="mr-2 inline-block h-3 w-3 rounded border border-black/15 align-middle"
                                style={{ backgroundColor: fab.colorHex }}
                              />
                              {fab.name}
                            </td>
                            <td className="px-3 py-2.5 font-mono">{fab.quality}</td>
                            <td className="px-3 py-2.5 font-mono tabular-nums">
                              {fab.stockMeters} m
                              {isLow && (
                                <span className="ml-1.5 font-sans font-semibold text-[#D97706]">
                                  (Low)
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                              ₹{fab.ratePerMeter}
                            </td>
                            <td className="px-3 py-2.5 text-[#5A6475]">{fab.wholesaler}</td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => onRestockFabric(fab.id, 50)}
                                className="rounded border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1 text-xs font-semibold text-[#141820] hover:border-[#141820]"
                              >
                                +50 m
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <form
                onSubmit={handleAddFabric}
                className="grid grid-cols-1 gap-3 rounded-xl border border-[#DCE1E7] bg-white p-5 sm:grid-cols-3 lg:grid-cols-6"
              >
                <div className="sm:col-span-3 lg:col-span-6 text-sm font-semibold text-[#141820]">
                  Add New Fabric Bolt
                </div>
                <input
                  required
                  type="text"
                  placeholder="Fabric Name (e.g. Mulmul)"
                  value={newFabric.name}
                  onChange={(e) => setNewFabric((p) => ({ ...p, name: e.target.value }))}
                  className="rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 text-xs lg:col-span-2"
                />
                <input
                  type="number"
                  placeholder="Rate / m"
                  value={newFabric.ratePerMeter}
                  onChange={(e) =>
                    setNewFabric((p) => ({ ...p, ratePerMeter: Number(e.target.value) }))
                  }
                  className="rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-mono text-xs"
                />
                <input
                  type="number"
                  placeholder="Stock (m)"
                  value={newFabric.stockMeters}
                  onChange={(e) =>
                    setNewFabric((p) => ({ ...p, stockMeters: Number(e.target.value) }))
                  }
                  className="rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-mono text-xs"
                />
                <select
                  value={newFabric.wholesaler}
                  onChange={(e) => setNewFabric((p) => ({ ...p, wholesaler: e.target.value }))}
                  className="rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 text-xs"
                >
                  {wholesalers.map((w) => (
                    <option key={w.id} value={w.name}>
                      {w.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#E03E2D] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Fabric</span>
                </button>
              </form>
            </div>
          )}

          {/* WHOLESALERS & TAILORS */}
          {section === 'partners' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-[#DCE1E7] bg-white p-5">
                <h2 className="mb-3 text-base font-semibold text-[#141820]">
                  Fabric Wholesalers
                </h2>
                <div className="space-y-3">
                  {wholesalers.map((w) => (
                    <div
                      key={w.id}
                      className="rounded-lg border border-[#EEF1F4] bg-[#F8F9FA] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between font-semibold text-[#141820]">
                        <span>{w.name}</span>
                        <span className="text-[#5A6475]">{w.city}</span>
                      </div>
                      <div className="mt-1 text-[#5A6475]">{w.specialty}</div>
                      <div className="mt-1 font-mono text-[11px] text-[#141820] tabular-nums">
                        MOQ {w.minOrderMeters} m · Lead {w.leadDays} days
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#DCE1E7] bg-white p-5">
                <h2 className="mb-3 text-base font-semibold text-[#141820]">
                  Tailor Roster &amp; Payouts
                </h2>
                <div className="space-y-3">
                  {tailors.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#EEF1F4] bg-[#F8F9FA] p-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#141820]">
                          {t.name} · {t.city}
                        </div>
                        <div className="mt-0.5 text-[#5A6475]">{t.specialty}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-[#141820] tabular-nums">
                          Rating {t.rating} · {t.completedCount} done · Payout ₹
                          {t.weeklyPayoutPending.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleTailorActive(t.id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                          t.active
                            ? 'bg-[#16A34A]/10 text-[#16A34A]'
                            : 'bg-[#DCE1E7] text-[#5A6475]'
                        }`}
                      >
                        {t.active ? 'Active' : 'Paused'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PRICING & GST RULES */}
          {section === 'pricing' && (
            <div className="space-y-5 rounded-xl border border-[#DCE1E7] bg-white p-6">
              <div>
                <h2 className="text-base font-semibold text-[#141820]">
                  Editable Costing Formula, Yardage &amp; GST Rules
                </h2>
                <p className="mt-0.5 text-xs text-[#5A6475]">
                  Changes here immediately update Customer Design Studio estimates and checkout bills.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {(
                  [
                    ['gstPercent', 'GST %'],
                    ['deliveryCharge', 'Delivery ₹'],
                    ['freeDeliveryAbove', 'Free Delivery Above ₹'],
                    ['maxDiscountPercent', 'Max Discount %'],
                    ['swatchSampleFee', 'Swatch Sample ₹'],
                  ] as [keyof PricingRules, string][]
                ).map(([k, lbl]) => (
                  <label
                    key={k}
                    className="block rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] p-3 text-xs"
                  >
                    <span className="font-medium text-[#5A6475]">{lbl}</span>
                    <input
                      type="number"
                      value={Number(pricing[k])}
                      onChange={(e) => onUpdatePricing({ [k]: Number(e.target.value) })}
                      className="mt-1.5 w-full rounded border border-[#DCE1E7] bg-white px-2.5 py-1.5 font-mono font-semibold text-[#141820] tabular-nums"
                    />
                  </label>
                ))}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#EEF1F4] bg-[#F8F9FA] text-[#5A6475]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Garment Type</th>
                      <th className="px-4 py-2.5 font-semibold">Default Yardage (m)</th>
                      <th className="px-4 py-2.5 font-semibold">Tailor Base Stitching Rate (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1F4]">
                    {GARMENT_TYPES.map((gt: GarmentType) => (
                      <tr key={gt}>
                        <td className="px-4 py-2.5 font-semibold text-[#141820]">{gt}</td>
                        <td className="px-4 py-2.5">
                          <input
                            type="number"
                            step="0.1"
                            value={pricing.yardageByType[gt]}
                            onChange={(e) =>
                              onUpdatePricing({
                                yardageByType: {
                                  ...pricing.yardageByType,
                                  [gt]: Number(e.target.value),
                                },
                              })
                            }
                            className="w-24 rounded border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1 font-mono tabular-nums"
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <input
                            type="number"
                            step="10"
                            value={pricing.tailorBaseRateByType[gt]}
                            onChange={(e) =>
                              onUpdatePricing({
                                tailorBaseRateByType: {
                                  ...pricing.tailorBaseRateByType,
                                  [gt]: Number(e.target.value),
                                },
                              })
                            }
                            className="w-28 rounded border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1 font-mono tabular-nums"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
