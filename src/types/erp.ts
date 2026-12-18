export type AppSection = 'catalog' | 'studio' | 'orders' | 'tailor' | 'admin';

export type LanguageMode = 'en' | 'hi';

export type GarmentCategory =
  | 'Women'
  | 'Men'
  | 'Girls'
  | 'Boys'
  | 'Juniors'
  | 'Accessories';

export type GarmentType =
  | 'Kurta / Kurti'
  | 'Dress'
  | 'Varsity Jacket'
  | 'Top / Shirt'
  | 'Saree / Lehenga'
  | 'Pants / Skirt'
  | 'Jumpsuit'
  | 'Tie & Belt';

export type SilhouetteStyle = 'Straight' | 'A-Line' | 'Anarkali' | 'Tailored Fit' | 'Relaxed';
export type NecklineStyle = 'V-Neck' | 'Round' | 'Mandarin Collar' | 'Boat Neck' | 'Ribbed Varsity';
export type SleeveStyle = '3/4 Sleeve' | 'Full Sleeve' | 'Half Sleeve' | 'Sleeveless';
export type FabricPattern = 'solid' | 'stripes' | 'checks' | 'floral' | 'geometric' | 'polka';
export type FitEase = 'Slim' | 'Regular' | 'Loose';

export interface FabricItem {
  id: string;
  code: string;
  name: string;
  quality: 'A+' | 'A' | 'B+';
  stockMeters: number;
  lowStockThreshold: number;
  ratePerMeter: number;
  wholesaler: string;
  colorHex: string;
  composition: string;
}

export interface WholesalerProfile {
  id: string;
  name: string;
  city: string;
  specialty: string;
  minOrderMeters: number;
  leadDays: number;
}

export interface TailorProfile {
  id: string;
  name: string;
  city: string;
  specialty: string;
  baseRate: number;
  rating: number;
  completedCount: number;
  weeklyPayoutPending: number;
  active: boolean;
}

export interface MeasurementProfile {
  unit: 'cm' | 'in';
  height: number;
  bustChest: number;
  waist: number;
  hips: number;
  shoulder: number;
  sleeveLength: number;
  armhole: number;
  neckFront: number;
  neckBack: number;
  topLength: number;
  bottomLength: number;
  inseam: number;
  fitEase: FitEase;
  homeVisitRequested: boolean;
}

export interface PricingRules {
  yardageByType: Record<GarmentType, number>;
  tailorBaseRateByType: Record<GarmentType, number>;
  deliveryCharge: number;
  freeDeliveryAbove: number;
  maxDiscountPercent: number;
  gstPercent: number;
  swatchSampleFee: number;
}

export interface CostingBreakdown {
  fabricCost: number;
  tailorCost: number;
  extrasCost: number;
  deliveryCost: number;
  discountAmount: number;
  gstAmount: number;
  swatchFee: number;
  totalAmount: number;
}

export type OrderStatus =
  | 'Placed'
  | 'Fabric Ready'
  | 'Stitching'
  | 'QC Check'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'UPI' | 'Card' | 'COD' | '50% Advance';

export interface OrderChatMessage {
  id: string;
  sender: 'Customer' | 'Tailor' | 'Admin';
  text: string;
  timestamp: string;
}

export type PocketStyle = 'None' | 'Patch' | 'Angled' | 'Flap';
export type PocketPosition = 'left-chest' | 'right-chest' | 'both-chest';
export type PlacketStyle = 'None' | 'Buttons' | 'Piping';

export interface StudioDesignDraft {
  category: GarmentCategory;
  garmentType: GarmentType;
  silhouette: SilhouetteStyle;
  neckline: NecklineStyle;
  sleeveStyle: SleeveStyle;
  pocketStyle?: PocketStyle;
  pocketPosition?: PocketPosition;
  placketStyle?: PlacketStyle;
  primaryColor: string;
  fabricId: string;
  fabricPattern?: FabricPattern;
  trimsSummary: string[];
  extrasCount: number;
  designNotes: string;
  previewDataUrl: string;
  baseImageUrl?: string;
  baseLookTitle?: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  createdAt: string;
  deliveryEstimate: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  category: GarmentCategory;
  garmentType: GarmentType;
  silhouette: SilhouetteStyle;
  neckline: NecklineStyle;
  sleeveStyle: SleeveStyle;
  fabricId: string;
  fabricName: string;
  fabricRate: number;
  yardageMeters: number;
  trimsSummary: string[];
  designNotes: string;
  previewDataUrl: string;
  measurements: MeasurementProfile;
  paymentMethod: PaymentMethod;
  swatchFirst: boolean;
  costingBreakdown: CostingBreakdown;
  tailorId: string | null;
  tailorName: string | null;
  tailorQuotedRate: number | null;
  tailorAccepted: 'pending' | 'accepted' | 'rejected';
  status: OrderStatus;
  alterationRequested: boolean;
  messages: OrderChatMessage[];
}
