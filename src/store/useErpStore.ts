import { useEffect, useState } from 'react';
import {
  INITIAL_DRAFT,
  INITIAL_FABRICS,
  INITIAL_MEASUREMENTS,
  INITIAL_ORDERS,
  INITIAL_PRICING_RULES,
  INITIAL_TAILORS,
  INITIAL_WHOLESALERS,
} from '../data/erpSeed';
import {
  CostingBreakdown,
  FabricItem,
  GarmentType,
  MeasurementProfile,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PricingRules,
  StudioDesignDraft,
  TailorProfile,
  WholesalerProfile,
} from '../types/erp';

const STORAGE_KEY = 'vastrakraft_erp_state_v1';

interface PersistedErpState {
  fabrics: FabricItem[];
  wholesalers: WholesalerProfile[];
  tailors: TailorProfile[];
  pricing: PricingRules;
  measurements: MeasurementProfile;
  draft: StudioDesignDraft;
  orders: OrderRecord[];
}

function loadState(): PersistedErpState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedErpState>;
      const savedDraft = parsed.draft;
      const isOldStarterDraft =
        savedDraft?.garmentType === 'Kurta / Kurti' &&
        savedDraft.category === 'Women' &&
        savedDraft.primaryColor === '#1F4D32' &&
        savedDraft.fabricId === 'fab-rayon' &&
        savedDraft.designNotes === 'V-neck with crisp 3/4 sleeves and subtle neckline gota trim.';
      return {
        fabrics: parsed.fabrics ?? INITIAL_FABRICS,
        wholesalers: parsed.wholesalers ?? INITIAL_WHOLESALERS,
        tailors: parsed.tailors ?? INITIAL_TAILORS,
        pricing: parsed.pricing ?? INITIAL_PRICING_RULES,
        measurements: parsed.measurements ?? INITIAL_MEASUREMENTS,
        draft: isOldStarterDraft ? INITIAL_DRAFT : savedDraft ?? INITIAL_DRAFT,
        orders: parsed.orders ?? INITIAL_ORDERS,
      };
    }
  } catch {
    // fallback to seed state
  }
  return {
    fabrics: INITIAL_FABRICS,
    wholesalers: INITIAL_WHOLESALERS,
    tailors: INITIAL_TAILORS,
    pricing: INITIAL_PRICING_RULES,
    measurements: INITIAL_MEASUREMENTS,
    draft: INITIAL_DRAFT,
    orders: INITIAL_ORDERS,
  };
}

export function calculateOrderCosting(params: {
  garmentType: GarmentType;
  fabricRate: number;
  extrasCount: number;
  pricing: PricingRules;
  discountPercent?: number;
  swatchFirst?: boolean;
}): CostingBreakdown {
  const yardage = params.pricing.yardageByType[params.garmentType] ?? 2.5;
  const fabricCost = Math.round(yardage * params.fabricRate);
  const tailorCost = params.pricing.tailorBaseRateByType[params.garmentType] ?? 350;
  const extrasCost = Math.max(0, params.extrasCount) * 75;
  const subtotal = fabricCost + tailorCost + extrasCost;
  const deliveryCost = subtotal >= params.pricing.freeDeliveryAbove ? 0 : params.pricing.deliveryCharge;
  const clampedDiscPct = Math.min(params.pricing.maxDiscountPercent, Math.max(0, params.discountPercent ?? 0));
  const discountAmount = Math.round((subtotal * clampedDiscPct) / 100);
  const taxable = Math.max(0, subtotal + deliveryCost - discountAmount);
  const gstAmount = Math.round(((taxable * params.pricing.gstPercent) / 100) * 100) / 100;
  const swatchFee = params.swatchFirst ? params.pricing.swatchSampleFee : 0;
  const totalAmount = Math.round((taxable + gstAmount + swatchFee) * 100) / 100;

  return {
    fabricCost,
    tailorCost,
    extrasCost,
    deliveryCost,
    discountAmount,
    gstAmount,
    swatchFee,
    totalAmount,
  };
}

export function useErpStore() {
  const [state, setState] = useState<PersistedErpState>(() => loadState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota overflow on large dataURL snapshots
    }
  }, [state]);

  const updateDraft = (patch: Partial<StudioDesignDraft>) => {
    setState((prev) => ({ ...prev, draft: { ...prev.draft, ...patch } }));
  };

  const saveMeasurements = (measurements: MeasurementProfile) => {
    setState((prev) => ({ ...prev, measurements }));
  };

  const createOrder = (input: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    paymentMethod: PaymentMethod;
    swatchFirst: boolean;
    discountPercent: number;
  }): OrderRecord => {
    const fabric =
      state.fabrics.find((f) => f.id === state.draft.fabricId) ?? state.fabrics[0];
    const yardage = state.pricing.yardageByType[state.draft.garmentType] ?? 2.5;
    const costingBreakdown = calculateOrderCosting({
      garmentType: state.draft.garmentType,
      fabricRate: fabric.ratePerMeter,
      extrasCount: state.draft.extrasCount,
      pricing: state.pricing,
      discountPercent: input.discountPercent,
      swatchFirst: input.swatchFirst,
    });

    const nextNum = 2044 + state.orders.length;
    const deliveryDate = new Date(Date.now() + 6 * 86400000);
    const deliveryEstimate = deliveryDate.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const defaultTailor = state.tailors.find((t) => t.active) ?? null;

    const newOrder: OrderRecord = {
      id: `ord-${nextNum}-${Date.now()}`,
      orderNumber: `#${nextNum}`,
      createdAt: new Date().toISOString(),
      deliveryEstimate,
      customerName: input.customerName.trim() || 'Guest Customer',
      customerPhone: input.customerPhone.trim() || '+91 98000 00000',
      customerAddress: input.customerAddress.trim() || 'Jaipur, Rajasthan',
      category: state.draft.category,
      garmentType: state.draft.garmentType,
      silhouette: state.draft.silhouette,
      neckline: state.draft.neckline,
      sleeveStyle: state.draft.sleeveStyle,
      fabricId: fabric.id,
      fabricName: fabric.name,
      fabricRate: fabric.ratePerMeter,
      yardageMeters: yardage,
      trimsSummary: [...state.draft.trimsSummary],
      designNotes: state.draft.designNotes,
      previewDataUrl: state.draft.previewDataUrl,
      measurements: { ...state.measurements },
      paymentMethod: input.paymentMethod,
      swatchFirst: input.swatchFirst,
      costingBreakdown,
      tailorId: defaultTailor ? defaultTailor.id : null,
      tailorName: defaultTailor ? defaultTailor.name : null,
      tailorQuotedRate: null,
      tailorAccepted: 'pending',
      status: 'Placed',
      alterationRequested: false,
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: 'Admin',
          text: `Order #${nextNum} received. Fabric (${fabric.name}, ${yardage}m) reserved in inventory.`,
          timestamp: 'Just now',
        },
      ],
    };

    setState((prev) => ({
      ...prev,
      orders: [newOrder, ...prev.orders],
      fabrics: prev.fabrics.map((f) =>
        f.id === fabric.id
          ? { ...f, stockMeters: Math.max(0, Math.round((f.stockMeters - yardage) * 10) / 10) }
          : f
      ),
    }));

    return newOrder;
  };

  const assignTailor = (orderId: string, tailorId: string) => {
    const tailor = state.tailors.find((t) => t.id === tailorId);
    if (!tailor) return;
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              tailorId: tailor.id,
              tailorName: tailor.name,
              tailorAccepted: 'pending',
              messages: [
                ...o.messages,
                {
                  id: `msg-${Date.now()}`,
                  sender: 'Admin',
                  text: `Assigned to ${tailor.name}.`,
                  timestamp: 'Just now',
                },
              ],
            }
          : o
      ),
    }));
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status,
              messages: [
                ...o.messages,
                {
                  id: `msg-${Date.now()}`,
                  sender: 'Admin',
                  text: `Status updated to: ${status}.`,
                  timestamp: 'Just now',
                },
              ],
            }
          : o
      ),
    }));
  };

  const tailorRespondToOrder = (
    orderId: string,
    accepted: boolean,
    quotedRate: number
  ) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => {
        if (o.id !== orderId) return o;
        return {
          ...o,
          tailorAccepted: accepted ? 'accepted' : 'rejected',
          tailorQuotedRate: quotedRate,
          status: accepted && o.status === 'Placed' ? 'Fabric Ready' : o.status,
          messages: [
            ...o.messages,
            {
              id: `msg-${Date.now()}`,
              sender: 'Tailor',
              text: accepted
                ? `Accepted order with stitching rate ₹${quotedRate}.`
                : `Declined order (quoted ₹${quotedRate}). Needs reassignment.`,
              timestamp: 'Just now',
            },
          ],
        };
      }),
    }));
  };

  const addOrderMessage = (
    orderId: string,
    sender: 'Customer' | 'Tailor' | 'Admin',
    text: string
  ) => {
    const clean = text.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              messages: [
                ...o.messages,
                {
                  id: `msg-${Date.now()}`,
                  sender,
                  text: clean,
                  timestamp: new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                },
              ],
            }
          : o
      ),
    }));
  };

  const requestAlterationOrCancel = (orderId: string, kind: 'alteration' | 'cancel') => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => {
        if (o.id !== orderId) return o;
        if (kind === 'cancel' && (o.status === 'Placed' || o.status === 'Fabric Ready')) {
          return {
            ...o,
            status: 'Cancelled',
            messages: [
              ...o.messages,
              {
                id: `msg-${Date.now()}`,
                sender: 'Customer',
                text: 'Cancelled before fabric cutting (free cancellation policy).',
                timestamp: 'Just now',
              },
            ],
          };
        }
        return {
          ...o,
          alterationRequested: true,
          messages: [
            ...o.messages,
            {
              id: `msg-${Date.now()}`,
              sender: 'Customer',
              text: 'Requested free fitting alteration under alteration guarantee.',
              timestamp: 'Just now',
            },
          ],
        };
      }),
    }));
  };

  const restockFabric = (fabricId: string, addMeters: number) => {
    setState((prev) => ({
      ...prev,
      fabrics: prev.fabrics.map((f) =>
        f.id === fabricId ? { ...f, stockMeters: f.stockMeters + addMeters } : f
      ),
    }));
  };

  const addFabric = (fabric: Omit<FabricItem, 'id'>) => {
    setState((prev) => ({
      ...prev,
      fabrics: [
        ...prev.fabrics,
        { ...fabric, id: `fab-${Date.now()}` },
      ],
    }));
  };

  const updatePricingRules = (patch: Partial<PricingRules>) => {
    setState((prev) => ({ ...prev, pricing: { ...prev.pricing, ...patch } }));
  };

  const toggleTailorActive = (tailorId: string) => {
    setState((prev) => ({
      ...prev,
      tailors: prev.tailors.map((t) =>
        t.id === tailorId ? { ...t, active: !t.active } : t
      ),
    }));
  };

  return {
    ...state,
    updateDraft,
    saveMeasurements,
    createOrder,
    assignTailor,
    updateOrderStatus,
    tailorRespondToOrder,
    addOrderMessage,
    requestAlterationOrCancel,
    restockFabric,
    addFabric,
    updatePricingRules,
    toggleTailorActive,
  };
}
