import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Crop,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Image as ImageIcon,
  Layers,
  Lock,
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Scissors,
  Shirt,
  Sparkles,
  Trash2,
  Type as TypeIcon,
  Undo2,
  Unlock,
  Upload,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CATEGORIES, GARMENT_TYPES } from '../data/erpSeed';
import { calculateOrderCosting } from '../store/useErpStore';
import {
  FabricItem,
  GarmentCategory,
  GarmentType,
  LanguageMode,
  NecklineStyle,
  PlacketStyle,
  PocketStyle,
  PricingRules,
  SilhouetteStyle,
  SleeveStyle,
  StudioDesignDraft,
} from '../types/erp';
import {
  ACC_STICKERS,
  BlendModeId,
  buildMask,
  CSHAPES,
  CustomGarmentState,
  detectCloth,
  eraseSpotToPlain,
  finalizeClothFromArr,
  GARMENT_PARTS,
  GarmentPartOption,
  kindOf,
  lacePath,
  mot,
  partSvg,
  PlacedVarsityTrim,
  plainOutfitImg,
  rmbg,
  shapePathD,
  StudioLayerItem,
  tightTrim,
  tintImg,
  TRIM_ZONES,
  trimSvg,
  VARSITY_PRESETS,
  WORK_CARDS,
  ZN,
  zonePoints,
} from '../utils/garmentStudioHelpers';

interface GarmentStudioProps {
  draft: StudioDesignDraft;
  fabrics: FabricItem[];
  pricing: PricingRules;
  lang: LanguageMode;
  onUpdateDraft: (patch: Partial<StudioDesignDraft>) => void;
  onProceedToCheckout: () => void;
}

type StudioBaseMode = 'sketch' | 'varsity' | 'custom';
type StudioTab = 'colors' | 'text' | 'design' | 'trims' | 'edit';
type WandMode = 'none' | 'erase' | 'cloth' | 'plain';

const VARSITY_COLOR_KEYS: [keyof typeof VARSITY_PRESETS['Classic green'], string][] = [
  ['body', 'Body'],
  ['sleeve', 'Sleeves'],
  ['rib', 'Collar / Hem'],
  ['s1', 'Stripe 1'],
  ['s2', 'Stripe 2'],
  ['snap', 'Snaps'],
  ['pocket', 'Pockets'],
  ['text', 'Text Fill'],
  ['outline', 'Outline'],
];

const clamp = (mn: number, mx: number, v: number) => Math.max(mn, Math.min(mx, v));
const nr = (r: number) => (((r + 180) % 360) + 360) % 360 - 180;
const clampc = (v: number, other?: number) => Math.max(0, Math.min(90 - (other || 0), v));

const EMPTY_CG: CustomGarmentState = {
  src: '',
  base: '',
  orig: '',
  mask: '',
  clothMask: '',
  clothOverlay: '',
  clothArr: null,
  clothW: 0,
  clothH: 0,
  clothStats: null,
  w: 0,
  h: 0,
  x: 300,
  y: 250,
  s: 1,
  r: 0,
  f: 1,
  tol: 40,
  tint: '#E03E2D',
  tintAmt: 0,
};

export const GarmentStudio: React.FC<GarmentStudioProps> = ({
  draft,
  fabrics,
  pricing,
  lang,
  onUpdateDraft,
  onProceedToCheckout,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const cgFileRef = useRef<HTMLInputElement | null>(null);
  const designFileRef = useRef<HTMLInputElement | null>(null);

  const [baseMode, setBaseMode] = useState<StudioBaseMode>(
    draft.baseImageUrl
      ? 'custom'
      : draft.garmentType === 'Varsity Jacket'
        ? 'varsity'
        : 'sketch'
  );
  const [activeTab, setActiveTab] = useState<StudioTab>('colors');
  const [editDot, setEditDot] = useState(false);
  const loadedBaseUrlRef = useRef<string>('');
  const [isLoadingBasePhoto, setIsLoadingBasePhoto] = useState(false);

  // Varsity state
  const [varsityColors, setVarsityColors] = useState(VARSITY_PRESETS['Classic green']);
  const [showSnaps, setShowSnaps] = useState(true);
  const [showPockets, setShowPockets] = useState(true);
  const [showStitch, setShowStitch] = useState(true);
  const [embroidery, setEmbroidery] = useState({
    mono: 'VK',
    l1: '26',
    l2: 'Atelier',
    l3: 'Bespoke',
    font: 'Georgia,serif',
  });
  const [placedVarsityTrims, setPlacedVarsityTrims] = useState<PlacedVarsityTrim[]>([]);

  // Sketch state (synced with ERP draft)
  const selectedFabric = useMemo(
    () => fabrics.find((f) => f.id === draft.fabricId) ?? fabrics[0],
    [fabrics, draft.fabricId]
  );

  // Custom photo state
  const [cg, setCg] = useState<CustomGarmentState>(EMPTY_CG);
  const [showClothOverlay, setShowClothOverlay] = useState(false);
  const [moveDress, setMoveDress] = useState(false);
  const [wandMode, setWandMode] = useState<WandMode>('none');
  const [spotBrushSize, setSpotBrushSize] = useState<number>(26);
  const [isPlaining, setIsPlaining] = useState(false);
  const [partAccentColor, setPartAccentColor] = useState<string>('#e3b23c');

  // Layers & editing
  const [items, setItems] = useState<StudioLayerItem[]>([]);
  const [selId, setSelId] = useState<number | null>(null);
  const uidRef = useRef(1);
  const [cropMode, setCropMode] = useState(false);
  const [polyDraw, setPolyDraw] = useState(false);

  // Stage zoom & pan
  const [viewBox, setViewBox] = useState({ z: 1, x: 0, y: 0 });
  const dragRef = useRef<{
    type: 'layer' | 'cg' | 'pan' | 'handle';
    dx?: number;
    dy?: number;
    vx?: number;
    vy?: number;
    clientX?: number;
    clientY?: number;
    h?: string;
    lx?: number;
    ly?: number;
  } | null>(null);

  // Controls state
  const [newText, setNewText] = useState('CUSTOM PRINT');
  const [uploadZone, setUploadZone] = useState('auto-fabric');
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [trimColor, setTrimColor] = useState('#e3b23c');
  const [zoneSelections, setZoneSelections] = useState<Record<string, string>>({});
  const [cardVariants, setCardVariants] = useState<Record<string, { opt: string; zone: string }>>(() => {
    const init: Record<string, { opt: string; zone: string }> = {};
    WORK_CARDS.forEach(([title, opts]) => {
      init[title] = { opt: opts[0], zone: 'neck' };
    });
    return init;
  });

  // Undo / Redo snapshots
  interface StudioSnapshot {
    baseMode: StudioBaseMode;
    items: StudioLayerItem[];
    placedVarsityTrims: PlacedVarsityTrim[];
    varsityColors: typeof varsityColors;
    cg: CustomGarmentState;
  }
  const histRef = useRef<StudioSnapshot[]>([]);
  const histIdxRef = useRef(-1);
  const [histState, setHistState] = useState({ canUndo: false, canRedo: false });

  const pushHistory = useCallback(
    (snap: StudioSnapshot) => {
      const copy: StudioSnapshot = {
        baseMode: snap.baseMode,
        items: JSON.parse(JSON.stringify(snap.items)),
        placedVarsityTrims: JSON.parse(JSON.stringify(snap.placedVarsityTrims)),
        varsityColors: { ...snap.varsityColors },
        cg: {
          ...snap.cg,
          clothArr: snap.cg.clothArr ? new Uint8Array(snap.cg.clothArr) : null,
        },
      };
      const next = histRef.current.slice(0, histIdxRef.current + 1);
      next.push(copy);
      if (next.length > 40) next.shift();
      histRef.current = next;
      histIdxRef.current = next.length - 1;
      setHistState({
        canUndo: histIdxRef.current > 0,
        canRedo: histIdxRef.current < next.length - 1,
      });
    },
    []
  );

  useEffect(() => {
    if (histRef.current.length === 0) {
      pushHistory({
        baseMode,
        items,
        placedVarsityTrims,
        varsityColors,
        cg,
      });
    }
  }, [baseMode, cg, items, placedVarsityTrims, pushHistory, varsityColors]);

  const handleUndoRedo = useCallback((dir: -1 | 1) => {
    const target = histIdxRef.current + dir;
    if (target < 0 || target >= histRef.current.length) return;
    histIdxRef.current = target;
    const s = histRef.current[target];
    setBaseMode(s.baseMode);
    setItems(JSON.parse(JSON.stringify(s.items)));
    setPlacedVarsityTrims(JSON.parse(JSON.stringify(s.placedVarsityTrims)));
    setVarsityColors({ ...s.varsityColors });
    setCg({
      ...s.cg,
      clothArr: s.cg.clothArr ? new Uint8Array(s.cg.clothArr) : null,
    });
    setCropMode(false);
    setPolyDraw(false);
    setHistState({
      canUndo: target > 0,
      canRedo: target < histRef.current.length - 1,
    });
  }, []);

  const selItem = useMemo(
    () => items.find((i) => i.id === selId) || null,
    [items, selId]
  );

  // Sync trims summary & extras count back to ERP draft
  useEffect(() => {
    const trimLabels: string[] = [];
    if (baseMode === 'varsity') {
      placedVarsityTrims.forEach((p) => {
        trimLabels.push(`${ZN[p.zone]?.[0].replace(' Accessories', '') || p.zone}: ${p.label}`);
      });
    }
    items.forEach((it) => {
      if (it.t === 'trim') trimLabels.push(`Trim: ${it.label || it.kind}`);
      else if (it.t === 'part') trimLabels.push(`Part: ${it.label || it.partId}`);
      else if (it.t === 'acc') trimLabels.push(`Patch: ${it.k}`);
      else if (it.t === 'img') trimLabels.push('Custom Print / Photo Overlay');
      else if (it.t === 'txt') trimLabels.push(`Text: ${it.v}`);
    });
    if (baseMode === 'sketch') {
      if (draft.pocketStyle && draft.pocketStyle !== 'None') {
        trimLabels.push(`Pockets: ${draft.pocketStyle}`);
      }
      if (draft.placketStyle && draft.placketStyle !== 'None') {
        trimLabels.push(`Placket: ${draft.placketStyle}`);
      }
    }
    onUpdateDraft({
      trimsSummary: trimLabels,
      extrasCount: trimLabels.length,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, placedVarsityTrims, baseMode, draft.pocketStyle, draft.placketStyle]);

  // Coordinate conversions
  const cgPtToWorld = useCallback(
    (x: number, y: number): [number, number] => {
      const a = (cg.r * Math.PI) / 180;
      const px = x * cg.s * cg.f;
      const py = y * cg.s;
      return [
        cg.x + px * Math.cos(a) - py * Math.sin(a),
        cg.y + px * Math.sin(a) + py * Math.cos(a),
      ];
    },
    [cg.f, cg.r, cg.s, cg.x, cg.y]
  );

  const worldPtToCg = useCallback(
    (X: number, Y: number): [number, number] => {
      const a = (cg.r * Math.PI) / 180;
      const dx = X - cg.x;
      const dy = Y - cg.y;
      return [
        (dx * Math.cos(a) + dy * Math.sin(a)) / (cg.s * cg.f),
        (-dx * Math.sin(a) + dy * Math.cos(a)) / cg.s,
      ];
    },
    [cg.f, cg.r, cg.s, cg.x, cg.y]
  );

  const worldToCg = useCallback(
    (o: StudioLayerItem): StudioLayerItem => {
      if (o.pinned || !cg.src) return o;
      const a = (cg.r * Math.PI) / 180;
      const dx = o.x - cg.x;
      const dy = o.y - cg.y;
      const ux = dx * Math.cos(a) + dy * Math.sin(a);
      const uy = -dx * Math.sin(a) + dy * Math.cos(a);
      return {
        ...o,
        x: ux / (cg.s * cg.f),
        y: uy / cg.s,
        s: o.s / cg.s,
        r: nr(cg.f * (o.r - cg.r)),
        f: o.f * cg.f,
        pinned: true,
      };
    },
    [cg.f, cg.r, cg.s, cg.src, cg.x, cg.y]
  );

  const cgToWorld = useCallback(
    (o: StudioLayerItem): StudioLayerItem => {
      if (!o.pinned) return o;
      const a = (cg.r * Math.PI) / 180;
      const px = o.x * cg.s * cg.f;
      const py = o.y * cg.s;
      return {
        ...o,
        x: cg.x + px * Math.cos(a) - py * Math.sin(a),
        y: cg.y + px * Math.sin(a) + py * Math.cos(a),
        s: o.s * cg.s,
        r: nr(cg.r + cg.f * o.r),
        f: o.f * cg.f,
        pinned: false,
      };
    },
    [cg.f, cg.r, cg.s, cg.x, cg.y]
  );

  const toAbs = useCallback(
    (o: StudioLayerItem, lx: number, ly: number): [number, number] => {
      const sx = o.s * o.f;
      const sy = o.s * (o.fv || 1);
      const a = (o.r * Math.PI) / 180;
      const px = lx * sx;
      const py = ly * sy;
      const p: [number, number] = [
        o.x + px * Math.cos(a) - py * Math.sin(a),
        o.y + px * Math.sin(a) + py * Math.cos(a),
      ];
      return o.pinned ? cgPtToWorld(p[0], p[1]) : p;
    },
    [cgPtToWorld]
  );

  const toLoc = useCallback(
    (o: StudioLayerItem, X: number, Y: number): [number, number] => {
      let wx = X;
      let wy = Y;
      if (o.pinned) {
        const cp = worldPtToCg(X, Y);
        wx = cp[0];
        wy = cp[1];
      }
      const a = (o.r * Math.PI) / 180;
      const dx = wx - o.x;
      const dy = wy - o.y;
      return [
        (dx * Math.cos(a) + dy * Math.sin(a)) / (o.s * o.f),
        (-dx * Math.sin(a) + dy * Math.cos(a)) / (o.s * (o.fv || 1)),
      ];
    },
    [worldPtToCg]
  );

  const switchBaseMode = (nextMode: StudioBaseMode) => {
    if (nextMode === baseMode) return;
    setWandMode('none');
    setCropMode(false);
    setPolyDraw(false);
    let nextItems = items;
    if (nextMode !== 'custom') {
      nextItems = items.map((it) => (it.pinned ? cgToWorld(it) : it));
    } else if (cg.src) {
      nextItems = items.map((it) => (it.locked && !it.pinned ? worldToCg(it) : it));
    }
    setItems(nextItems);
    setBaseMode(nextMode);
    if (nextMode === 'varsity') {
      onUpdateDraft({ garmentType: 'Varsity Jacket' });
    } else if (draft.garmentType === 'Varsity Jacket') {
      onUpdateDraft({ garmentType: 'Kurta / Kurti' });
    }
    pushHistory({
      baseMode: nextMode,
      items: nextItems,
      placedVarsityTrims,
      varsityColors,
      cg,
    });
  };

  // Auto-fit logic
  const computeAutoFit = useCallback(
    (o: StudioLayerItem, fitType: string): StudioLayerItem => {
      if (o.t !== 'img' || o.locked) return o;
      const baseW = o.w || 150;
      const baseH = o.h || 150;
      let next: StudioLayerItem = {
        ...o,
        cl: 0,
        cr: 0,
        ct: 0,
        cb: 0,
        shape: 'rect',
        poly: null,
        r: 0,
        f: 1,
        fv: 1,
      };
      if (next.pinned) next = cgToWorld(next);

      if (baseMode === 'custom' && cg.src) {
        const S = cg.clothStats || {
          minX: -cg.w / 2,
          maxX: cg.w / 2,
          minY: -cg.h / 2,
          maxY: cg.h / 2,
          w: cg.w,
          h: cg.h,
          cx: 0,
          cy: 0,
          topY: -cg.h / 2,
          botY: cg.h / 2,
          neckX: 0,
          shoulderW: cg.w * 0.65,
          torsoW: cg.w * 0.65,
          hemW: cg.w * 0.75,
          hemX: 0,
          avgLum: 200,
        };
        if (fitType === 'auto-fabric') {
          next.x = S.cx;
          next.y = S.cy;
          next.s = Math.max(S.w / Math.max(1, baseW), S.h / Math.max(1, baseH)) * 1.05;
          next.clip = 'cloth';
          next.blend = S.avgLum > 125 ? 'multiply' : 'soft-light';
          next.o = 0.92;
        } else if (fitType === 'auto-top') {
          const tw = Math.max(40, S.shoulderW * 1.12);
          next.s = tw / Math.max(1, baseW);
          next.x = S.neckX;
          next.y = S.topY + baseH * next.s * 0.47;
          next.clip = null;
          next.blend = 'normal';
          next.o = 0.97;
        } else if (fitType === 'auto-dress') {
          next.x = S.cx;
          next.y = S.cy;
          next.s = Math.max(S.w / Math.max(1, baseW), S.h / Math.max(1, baseH)) * 1.02;
          next.clip = null;
          next.blend = 'normal';
          next.o = 0.97;
        } else if (fitType === 'auto-neck') {
          const nw = Math.max(30, S.shoulderW * 0.42);
          next.s = nw / Math.max(1, baseW);
          next.x = S.neckX;
          next.y = S.topY + baseH * next.s * 0.52;
          next.clip = 'cloth';
          next.blend = S.avgLum > 140 ? 'multiply' : 'normal';
          next.o = 0.96;
        } else if (fitType === 'auto-hem') {
          const hw = Math.max(50, S.hemW * 1.02);
          next.s = hw / Math.max(1, baseW);
          next.x = S.hemX;
          next.y = S.botY - baseH * next.s * 0.48;
          next.clip = 'cloth';
          next.blend = S.avgLum > 140 ? 'multiply' : 'normal';
          next.o = 0.96;
        }
        next.pinned = true;
        next = cgToWorld(next);
      } else {
        if (fitType === 'auto-fabric' || fitType === 'auto-dress') {
          next.x = 300;
          next.y = 252;
          next.s = Math.max(230 / baseW, 288 / baseH);
          next.clip = 'body';
          next.blend = 'multiply';
          next.o = 0.92;
        } else if (fitType === 'auto-top') {
          next.x = 300;
          next.y = 252;
          next.s = 228 / baseW;
          next.clip = 'body';
          next.blend = 'normal';
          next.o = 0.96;
        } else if (fitType === 'auto-neck') {
          next.x = 300;
          next.y = 162;
          next.s = 82 / baseW;
          next.clip = 'body';
          next.blend = 'multiply';
          next.o = 0.95;
        } else if (fitType === 'auto-hem') {
          next.x = 300;
          next.y = 406;
          next.s = 228 / baseW;
          next.clip = baseMode === 'varsity' ? 'hem' : 'body';
          next.blend = 'multiply';
          next.o = 0.95;
        }
      }
      return next;
    },
    [baseMode, cg.clothStats, cg.h, cg.src, cg.w, cgToWorld]
  );

  // Add item helper
  const addItem = useCallback(
    (partial: Partial<StudioLayerItem> & { t: StudioLayerItem['t'] }) => {
      const id = uidRef.current++;
      const item: StudioLayerItem = {
        id,
        x: 300,
        y: 250,
        s: 1,
        r: 0,
        o: 1,
        f: 1,
        locked: false,
        pinned: false,
        clip: null,
        ...partial,
      };
      setItems((prev) => {
        const next = [...prev, item];
        pushHistory({ baseMode, items: next, placedVarsityTrims, varsityColors, cg });
        return next;
      });
      setSelId(id);
      setCropMode(false);
      setPolyDraw(false);
      if (activeTab !== 'edit') setEditDot(true);
      return item;
    },
    [activeTab, baseMode, cg, placedVarsityTrims, pushHistory, varsityColors]
  );

  // Load selected catalog garment photo into custom mode automatically
  useEffect(() => {
    const url = draft.baseImageUrl?.trim() || '';
    if (!url) {
      loadedBaseUrlRef.current = '';
      return;
    }
    if (loadedBaseUrlRef.current === url) return;
    loadedBaseUrlRef.current = url;

    let cancelled = false;
    setIsLoadingBasePhoto(true);
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = async () => {
      if (cancelled) return;
      const m = Math.min(1, 640 / Math.max(im.width, im.height));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(im.width * m));
      cv.height = Math.max(1, Math.round(im.height * m));
      cv.getContext('2d')!.drawImage(im, 0, 0, cv.width, cv.height);
      const u = cv.toDataURL('image/png');
      const k = Math.min(480 / cv.width, 410 / cv.height);
      const cgW = cv.width * k;
      const cgH = cv.height * k;

      const [mask, cloth] = await Promise.all([
        buildMask(u),
        detectCloth(u, cgW, cgH),
      ]);
      if (cancelled) return;
      const nextCg: CustomGarmentState = {
        src: u,
        base: u,
        orig: u,
        mask,
        clothMask: cloth.mask,
        clothOverlay: cloth.overlay,
        clothArr: cloth.arr,
        clothW: cloth.w,
        clothH: cloth.h,
        clothStats: cloth.stats,
        w: cgW,
        h: cgH,
        x: 300,
        y: 250,
        s: 1,
        r: 0,
        f: 1,
        tol: 40,
        tint: draft.primaryColor || '#EDEAE0',
        tintAmt: 0,
      };
      setCg(nextCg);
      setBaseMode('custom');
      setIsLoadingBasePhoto(false);
      pushHistory({ baseMode: 'custom', items, placedVarsityTrims, varsityColors, cg: nextCg });
    };
    im.onerror = () => {
      if (!cancelled) setIsLoadingBasePhoto(false);
    };
    im.src = url;
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.baseImageUrl]);

  // Upload Custom Garment Photo
  const handleCustomPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      const im = new Image();
      im.onload = () => {
        const m = Math.min(1, 800 / Math.max(im.width, im.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(im.width * m);
        cv.height = Math.round(im.height * m);
        cv.getContext('2d')!.drawImage(im, 0, 0, cv.width, cv.height);
        const u = cv.toDataURL('image/png');
        const k = Math.min(480 / cv.width, 410 / cv.height);
        const cgW = cv.width * k;
        const cgH = cv.height * k;

        const finishLoad = async (baseUrl: string) => {
          const [mask, cloth] = await Promise.all([
            buildMask(baseUrl),
            detectCloth(baseUrl, cgW, cgH),
          ]);
          const nextCg: CustomGarmentState = {
            src: baseUrl,
            base: baseUrl,
            orig: u,
            mask,
            clothMask: cloth.mask,
            clothOverlay: cloth.overlay,
            clothArr: cloth.arr,
            clothW: cloth.w,
            clothH: cloth.h,
            clothStats: cloth.stats,
            w: cgW,
            h: cgH,
            x: 300,
            y: 250,
            s: 1,
            r: 0,
            f: 1,
            tol: 40,
            tint: '#E03E2D',
            tintAmt: 0,
          };
          loadedBaseUrlRef.current = '';
          onUpdateDraft({ baseImageUrl: '', baseLookTitle: '' });
          setCg(nextCg);
          setBaseMode('custom');
          pushHistory({ baseMode: 'custom', items, placedVarsityTrims, varsityColors, cg: nextCg });
        };

        if (autoRemoveBg) {
          rmbg(u, 40).then(finishLoad);
        } else {
          finishLoad(u);
        }
      };
      im.src = String(rd.result);
    };
    rd.readAsDataURL(f);
    e.target.value = '';
  };

  // Upload Design / Print / Top / Gala
  const handleDesignUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const zoneKey = uploadZone || 'auto-fabric';
    const rd = new FileReader();
    rd.onload = () => {
      const im = new Image();
      im.onload = () => {
        const m = Math.min(1, 700 / Math.max(im.width, im.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(im.width * m);
        cv.height = Math.round(im.height * m);
        cv.getContext('2d')!.drawImage(im, 0, 0, cv.width, cv.height);
        const u = cv.toDataURL('image/png');

        const finalize = (src: string, w: number, h: number) => {
          if (zoneKey.startsWith('auto-')) {
            const k = 150 / Math.max(w, h);
            const id = uidRef.current++;
            const baseItem: StudioLayerItem = {
              id,
              t: 'img',
              src,
              orig: u,
              tol: 40,
              w: w * k,
              h: h * k,
              x: 300,
              y: 250,
              s: 1,
              r: 0,
              o: 1,
              f: 1,
              locked: false,
              pinned: false,
              clip: null,
              cz: 'cloth',
              shape: 'rect',
              cadj: 22,
              blend: 'normal',
            };
            const fitted = computeAutoFit(baseItem, zoneKey);
            setItems((prev) => {
              const next = [...prev, fitted];
              pushHistory({ baseMode, items: next, placedVarsityTrims, varsityColors, cg });
              return next;
            });
            setSelId(id);
            setActiveTab('edit');
            return;
          }

          const ZP: Record<string, { s: number; p: { x: number; y: number; r: number; f?: number; c?: string }[] }> = {
            free: { s: 180, p: [{ x: 300, y: 250, r: 0 }] },
            lsl: { s: 120, p: [{ x: 130, y: 250, r: 19, c: 'lsl' }] },
            rsl: { s: 120, p: [{ x: 470, y: 250, r: -19, c: 'rsl' }] },
            bsl: { s: 120, p: [{ x: 130, y: 250, r: 19, c: 'lsl' }, { x: 470, y: 250, r: -19, f: -1, c: 'rsl' }] },
            lch: { s: 80, p: [{ x: 250, y: 195, r: 0, c: 'body' }] },
            rch: { s: 80, p: [{ x: 352, y: 200, r: 0, c: 'body' }] },
            front: { s: 150, p: [{ x: 300, y: 260, r: 0, c: 'body' }] },
          };
          const Z = ZP[zoneKey] || ZP.free;
          const k2 = Z.s / Math.max(w, h);
          Z.p.forEach((q) => {
            const cl =
              baseMode === 'custom'
                ? q.c && (cg.clothMask || cg.mask)
                  ? 'cloth'
                  : null
                : q.c || null;
            addItem({
              t: 'img',
              src,
              orig: u,
              tol: 40,
              w: w * k2,
              h: h * k2,
              x: q.x,
              y: q.y,
              r: q.r,
              f: q.f || 1,
              clip: cl,
              cz: baseMode === 'custom' ? 'cloth' : q.c || null,
              shape: 'rect',
              cadj: 22,
              blend: 'normal',
            });
          });
          setActiveTab('edit');
        };

        if (autoRemoveBg) {
          rmbg(u, 40)
            .then(tightTrim)
            .then((tr) => finalize(tr.src, tr.w, tr.h));
        } else {
          finalize(u, cv.width, cv.height);
        }
      };
      im.src = String(rd.result);
    };
    rd.readAsDataURL(f);
    e.target.value = '';
  };

  // Apply cloth-only color tint helper
  const applyClothColor = useCallback(
    async (color: string, amt: number, baseOverride?: CustomGarmentState) => {
      const target = baseOverride || cg;
      if (!target.base) return;
      const src = await tintImg(
        target.base,
        color,
        amt / 100,
        target.clothArr,
        target.clothW,
        target.clothH
      );
      setCg((prev) => ({ ...prev, tint: color, tintAmt: amt, src }));
    },
    [cg]
  );

  // Make outfit plain (remove baked-in pockets, borders, plackets, prints while preserving outfit)
  const handleMakePlainOutfit = useCallback(async () => {
    setWandMode('none');
    if (baseMode === 'custom' && cg.base) {
      setIsPlaining(true);
      try {
        const res = await plainOutfitImg(cg.base, cg.w, cg.h);
        const src = await tintImg(res.base, cg.tint, cg.tintAmt / 100, res.arr, res.w, res.h);
        const nextCg: CustomGarmentState = {
          ...cg,
          base: res.base,
          src,
          clothMask: res.mask,
          clothOverlay: res.overlay,
          clothStats: res.stats,
          clothArr: res.arr,
          clothW: res.w,
          clothH: res.h,
        };
        setCg(nextCg);
        pushHistory({ baseMode, items, placedVarsityTrims, varsityColors, cg: nextCg });
      } finally {
        setIsPlaining(false);
      }
      return;
    }

    if (baseMode === 'sketch') {
      onUpdateDraft({ pocketStyle: 'None', placketStyle: 'None' });
      setItems([]);
      setSelId(null);
      pushHistory({ baseMode, items: [], placedVarsityTrims, varsityColors, cg });
      return;
    }

    if (baseMode === 'varsity') {
      setShowPockets(false);
      setShowSnaps(false);
      setShowStitch(false);
      setPlacedVarsityTrims([]);
      setItems([]);
      setSelId(null);
      pushHistory({ baseMode, items: [], placedVarsityTrims: [], varsityColors, cg });
    }
  }, [baseMode, cg, items, onUpdateDraft, placedVarsityTrims, pushHistory, varsityColors]);

  // Add modular Garment Part (Pocket, Neckline, Button Line, Sleeve Cuff, Hem)
  const addGarmentPart = useCallback(
    (part: GarmentPartOption) => {
      let x = 300;
      let y = 250;
      let s = 1;
      if (baseMode === 'custom' && cg.clothStats) {
        const S = cg.clothStats;
        let lx = S.cx;
        let ly = S.cy;
        if (part.category === 'neck') {
          lx = S.neckX;
          ly = S.topY + (part.id === 'neck-round-placket' ? 46 : 24);
          s = Math.max(0.65, Math.min(1.6, (S.shoulderW * 0.52) / 84));
        } else if (part.category === 'pocket') {
          if (part.id === 'pocket-chest-single') {
            lx = S.cx - S.torsoW * 0.22;
            ly = S.minY + S.h * 0.27;
            s = Math.max(0.65, Math.min(1.4, (S.torsoW * 0.22) / 44));
          } else {
            lx = S.cx;
            ly = S.minY + S.h * 0.56;
            s = Math.max(0.65, Math.min(1.5, (S.torsoW * 0.85) / 130));
          }
        } else {
          if (part.id === 'cuff-button-line') {
            lx = S.neckX;
            ly = S.minY + S.h * 0.28;
            s = Math.max(0.7, Math.min(1.4, S.h / 340));
          } else if (part.id === 'cuff-hem-band') {
            lx = S.hemX;
            ly = S.botY - 12;
            s = Math.max(0.7, Math.min(1.6, (S.hemW * 0.92) / 170));
          } else {
            lx = S.cx;
            ly = S.minY + S.h * 0.44;
            s = Math.max(0.65, Math.min(1.5, S.w / 240));
          }
        }
        const wp = cgPtToWorld(lx, ly);
        x = wp[0];
        y = wp[1];
        s = s * cg.s;
      } else {
        if (part.category === 'neck') {
          x = 300;
          y = part.id === 'neck-round-placket' ? 144 : 122;
        } else if (part.category === 'pocket') {
          x = part.id === 'pocket-chest-single' ? 336 : 300;
          y = part.id === 'pocket-chest-single' ? 196 : 292;
        } else if (part.id === 'cuff-button-line') {
          x = 300;
          y = 215;
        } else if (part.id === 'cuff-hem-band') {
          x = 300;
          y = 408;
        } else {
          x = 300;
          y = 258;
        }
      }

      addItem({
        t: 'part',
        partId: part.id,
        label: part.label,
        c: trimColor,
        partAccent: partAccentColor,
        w: part.defaultW,
        h: part.defaultH,
        x,
        y,
        s,
      });
    },
    [addItem, baseMode, cg.clothStats, cg.s, cgPtToWorld, partAccentColor, trimColor]
  );

  // Magic wand on uploaded garment photo
  const runWandAction = (ix: number, iy: number, action: 'erase' | 'cloth' | 'plain') => {
    if (!cg.base) return;
    if (action === 'plain') {
      eraseSpotToPlain(
        cg.base,
        ix,
        iy,
        spotBrushSize,
        cg.clothArr,
        cg.clothW,
        cg.clothH,
        cg.w,
        cg.h
      ).then(async (res) => {
        const src = await tintImg(res.base, cg.tint, cg.tintAmt / 100, res.arr, res.w, res.h);
        const nextCg: CustomGarmentState = {
          ...cg,
          base: res.base,
          src,
          clothMask: res.mask,
          clothOverlay: res.overlay,
          clothStats: res.stats,
          clothArr: res.arr,
          clothW: res.w,
          clothH: res.h,
        };
        setCg(nextCg);
        pushHistory({ baseMode, items, placedVarsityTrims, varsityColors, cg: nextCg });
      });
      return;
    }

    const im = new Image();
    im.onload = async () => {
      const w = im.width;
      const h = im.height;
      if (ix < 0 || iy < 0 || ix >= w || iy >= h) return;
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const cx = cv.getContext('2d')!;
      cx.drawImage(im, 0, 0);
      const id = cx.getImageData(0, 0, w, h);
      const d = id.data;
      const N = w * h;
      const p0 = (iy * w + ix) * 4;
      if (d[p0 + 3] < 12) return;
      const R0 = d[p0];
      const G0 = d[p0 + 1];
      const B0 = d[p0 + 2];

      const arr =
        cg.clothArr && cg.clothW === w && cg.clothH === h
          ? new Uint8Array(cg.clothArr)
          : new Uint8Array(N);
      const vis = new Uint8Array(N);
      const st = [iy * w + ix];
      vis[iy * w + ix] = 1;
      const chLim = action === 'erase' ? 26 : 28;
      const lumLim = action === 'erase' ? Math.max(32, cg.tol * 1.25) : 98;

      while (st.length) {
        const j = st.pop()!;
        const px = j % w;
        const py = (j - px) / w;
        if (action === 'erase') {
          d[j * 4 + 3] = 0;
          arr[j] = 0;
        } else {
          arr[j] = 1;
        }
        const nb = [
          px > 0 ? j - 1 : -1,
          px < w - 1 ? j + 1 : -1,
          py > 0 ? j - w : -1,
          py < h - 1 ? j + w : -1,
        ];
        for (let k = 0; k < 4; k++) {
          const nj = nb[k];
          if (nj < 0 || vis[nj]) continue;
          const np = nj * 4;
          if (d[np + 3] < 16) continue;
          const dr = d[np] - R0;
          const dg = d[np + 1] - G0;
          const db = d[np + 2] - B0;
          const l1 = (d[np] + d[np + 1] + d[np + 2]) / 3;
          const l2 = (R0 + G0 + B0) / 3;
          const ch = Math.sqrt((dr - (l1 - l2)) ** 2 + (dg - (l1 - l2)) ** 2 + (db - (l1 - l2)) ** 2);
          const lum = Math.abs(l1 - l2);
          if (ch <= chLim && lum <= lumLim) {
            vis[nj] = 1;
            st.push(nj);
          }
        }
      }

      if (action === 'erase') {
        cx.putImageData(id, 0, 0);
        const newBase = cv.toDataURL('image/png');
        const cf = finalizeClothFromArr(d, w, h, arr, cg.w, cg.h);
        const [mask, src] = await Promise.all([
          buildMask(newBase),
          tintImg(newBase, cg.tint, cg.tintAmt / 100, arr, w, h),
        ]);
        const nextCg: CustomGarmentState = {
          ...cg,
          base: newBase,
          src,
          mask,
          clothMask: cf.mask,
          clothOverlay: cf.overlay,
          clothStats: cf.stats,
          clothArr: arr,
          clothW: w,
          clothH: h,
        };
        setCg(nextCg);
        pushHistory({ baseMode, items, placedVarsityTrims, varsityColors, cg: nextCg });
      } else {
        const cf2 = finalizeClothFromArr(d, w, h, arr, cg.w, cg.h);
        const src2 =
          cg.tintAmt > 0
            ? await tintImg(cg.base, cg.tint, cg.tintAmt / 100, arr, w, h)
            : cg.src;
        const nextCg: CustomGarmentState = {
          ...cg,
          src: src2,
          clothMask: cf2.mask,
          clothOverlay: cf2.overlay,
          clothStats: cf2.stats,
          clothArr: arr,
          clothW: w,
          clothH: h,
        };
        setCg(nextCg);
        pushHistory({ baseMode, items, placedVarsityTrims, varsityColors, cg: nextCg });
      }
    };
    im.src = cg.base;
  };

  const svgPt = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 300, y: 250 };
    const p = svg.createSVGPoint();
    p.x = clientX;
    p.y = clientY;
    const ctm = svg.getScreenCTM();
    return ctm ? p.matrixTransform(ctm.inverse()) : { x: 300, y: 250 };
  };

  const handleStagePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const target = e.target as Element;
    if (baseMode === 'custom' && wandMode !== 'none' && cg.src) {
      const pw = svgPt(e.clientX, e.clientY);
      const cp = worldPtToCg(pw.x, pw.y);
      const nw = cg.clothW || 400;
      const nh = cg.clothH || 400;
      const ix = Math.round((cp[0] / cg.w + 0.5) * nw);
      const iy = Math.round((cp[1] / cg.h + 0.5) * nh);
      runWandAction(ix, iy, wandMode);
      return;
    }

    if (polyDraw && selItem && selItem.t === 'img' && !selItem.locked && !target.closest('[data-h]')) {
      const pw = svgPt(e.clientX, e.clientY);
      const q = toLoc(selItem, pw.x, pw.y);
      const curPoly = selItem.poly || [];
      if (curPoly.length >= 3 && Math.hypot(q[0] - curPoly[0][0], q[1] - curPoly[0][1]) < 14) {
        setPolyDraw(false);
        return;
      }
      const w = selItem.w || 150;
      const h = selItem.h || 150;
      const nextPoly: [number, number][] = [
        ...curPoly,
        [clamp(-w / 2, w / 2, q[0]), clamp(-h / 2, h / 2, q[1])],
      ];
      setItems((prev) => prev.map((it) => (it.id === selItem.id ? { ...it, poly: nextPoly } : it)));
      return;
    }

    const handleEl = target.closest('[data-h]') as HTMLElement | null;
    if (handleEl && selItem && !selItem.locked) {
      e.stopPropagation();
      dragRef.current = {
        type: 'handle',
        h: handleEl.dataset.h,
        lx: Number(handleEl.dataset.lx || 0),
        ly: Number(handleEl.dataset.ly || 0),
      };
      svgRef.current?.setPointerCapture(e.pointerId);
      return;
    }

    const layerNode = target.closest('.gs-layer') as HTMLElement | null;
    if (!layerNode) {
      if (selId !== null) {
        setSelId(null);
        setCropMode(false);
        setPolyDraw(false);
      }
      if (baseMode === 'custom' && moveDress && cg.src) {
        const p0 = svgPt(e.clientX, e.clientY);
        dragRef.current = { type: 'cg', dx: cg.x - p0.x, dy: cg.y - p0.y };
        svgRef.current?.setPointerCapture(e.pointerId);
        return;
      }
      if (viewBox.z > 1) {
        dragRef.current = {
          type: 'pan',
          clientX: e.clientX,
          clientY: e.clientY,
          vx: viewBox.x,
          vy: viewBox.y,
        };
        svgRef.current?.setPointerCapture(e.pointerId);
      }
      return;
    }

    const id = Number(layerNode.dataset.id);
    const clicked = items.find((i) => i.id === id);
    if (baseMode === 'custom' && moveDress && cg.src && clicked?.locked) {
      const pDress = svgPt(e.clientX, e.clientY);
      dragRef.current = { type: 'cg', dx: cg.x - pDress.x, dy: cg.y - pDress.y };
      svgRef.current?.setPointerCapture(e.pointerId);
      return;
    }

    if (id !== selId) {
      setSelId(id);
      setCropMode(false);
      setPolyDraw(false);
    }
    setActiveTab('edit');
    setEditDot(false);
    if (!clicked || clicked.locked) return;
    const p = svgPt(e.clientX, e.clientY);
    dragRef.current = { type: 'layer', dx: clicked.x - p.x, dy: clicked.y - p.y };
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d) return;

    if (d.type === 'handle' && selItem && !selItem.locked) {
      const p = svgPt(e.clientX, e.clientY);
      const h = d.h!;
      if (h === 's') {
        const L = Math.hypot(d.lx || 0, d.ly || 0);
        const D = Math.hypot(p.x - selItem.x, p.y - selItem.y);
        if (L > 0) {
          const ns = clamp(0.1, 8, D / L);
          setItems((prev) => prev.map((it) => (it.id === selItem.id ? { ...it, s: ns } : it)));
        }
      } else if (h === 'rot') {
        let g = nr((Math.atan2(p.y - selItem.y, p.x - selItem.x) * 180) / Math.PI + 90);
        [0, 90, -90, 180, -180].forEach((z) => {
          if (Math.abs(g - z) < 4) g = z;
        });
        setItems((prev) =>
          prev.map((it) => (it.id === selItem.id ? { ...it, r: Math.round(g) } : it))
        );
      } else if (h === 'cadj') {
        const q = toLoc(selItem, p.x, p.y);
        const w = selItem.w || 150;
        const hh = selItem.h || 150;
        const bx = {
          x: -w / 2 + (w * (selItem.cl || 0)) / 100,
          y: -hh / 2 + (hh * (selItem.ct || 0)) / 100,
          w: w * (1 - ((selItem.cl || 0) + (selItem.cr || 0)) / 100),
          h: hh * (1 - ((selItem.ct || 0) + (selItem.cb || 0)) / 100),
        };
        const sh = selItem.shape || 'rect';
        let nextAdj = selItem.cadj ?? 22;
        if (sh === 'round') {
          nextAdj = Math.round(clamp(0, 50, ((q[0] - bx.x) / Math.max(1, Math.min(bx.w, bx.h))) * 100));
        } else if (sh === 'shield' || sh === 'arch') {
          nextAdj = Math.round(clamp(4, 82, ((bx.y + bx.h - q[1]) / Math.max(1, bx.h)) * 100));
        } else if (sh === 'dome') {
          nextAdj = Math.round(clamp(6, 80, ((q[1] - bx.y) / Math.max(1, bx.h)) * 100));
        }
        setItems((prev) => prev.map((it) => (it.id === selItem.id ? { ...it, cadj: nextAdj } : it)));
      } else {
        const q2 = toLoc(selItem, p.x, p.y);
        const w = selItem.w || 150;
        const hh = selItem.h || 150;
        let { cl = 0, cr = 0, ct = 0, cb = 0 } = selItem;
        if (h === 'cl' || h === 'ctl' || h === 'cbl') cl = Math.round(clampc(((q2[0] + w / 2) / w) * 100, cr));
        if (h === 'cr' || h === 'ctr' || h === 'cbr') cr = Math.round(clampc(((w / 2 - q2[0]) / w) * 100, cl));
        if (h === 'ct' || h === 'ctl' || h === 'ctr') ct = Math.round(clampc(((q2[1] + hh / 2) / hh) * 100, cb));
        if (h === 'cb' || h === 'cbl' || h === 'cbr') cb = Math.round(clampc(((hh / 2 - q2[1]) / hh) * 100, ct));
        setItems((prev) =>
          prev.map((it) => (it.id === selItem.id ? { ...it, cl, cr, ct, cb } : it))
        );
      }
      return;
    }

    if (d.type === 'layer' && selItem && !selItem.locked) {
      const p = svgPt(e.clientX, e.clientY);
      const nx = p.x + (d.dx || 0);
      const ny = p.y + (d.dy || 0);
      setItems((prev) => prev.map((it) => (it.id === selItem.id ? { ...it, x: nx, y: ny } : it)));
      return;
    }

    if (d.type === 'cg') {
      const p = svgPt(e.clientX, e.clientY);
      setCg((prev) => ({ ...prev, x: p.x + (d.dx || 0), y: p.y + (d.dy || 0) }));
      return;
    }

    if (d.type === 'pan' && svgRef.current) {
      const k = 600 / viewBox.z / Math.max(1, svgRef.current.clientWidth);
      const w = 600 / viewBox.z;
      const h = 500 / viewBox.z;
      setViewBox((prev) => ({
        ...prev,
        x: clamp(0, 600 - w, (d.vx || 0) - (e.clientX - (d.clientX || 0)) * k),
        y: clamp(0, 500 - h, (d.vy || 0) - (e.clientY - (d.clientY || 0)) * k),
      }));
    }
  };

  const handleStagePointerUp = () => {
    if (dragRef.current) {
      dragRef.current = null;
      pushHistory({ baseMode, items, placedVarsityTrims, varsityColors, cg });
    }
  };

  const zoomStage = (factor: number) => {
    setViewBox((prev) => {
      const cx = prev.x + 300 / prev.z;
      const cy = prev.y + 250 / prev.z;
      const nz = clamp(1, 5, prev.z * factor);
      const w = 600 / nz;
      const h = 500 / nz;
      return {
        z: nz,
        x: clamp(0, 600 - w, cx - w / 2),
        y: clamp(0, 500 - h, cy - h / 2),
      };
    });
  };

  const toggleItemLock = (o: StudioLayerItem) => {
    const nextItems = items.map((it) => {
      if (it.id !== o.id) return it;
      if (!it.locked) {
        const lockedItem = { ...it, locked: true };
        return baseMode === 'custom' && cg.src ? worldToCg(lockedItem) : lockedItem;
      } else {
        const unlocked = it.pinned ? cgToWorld(it) : { ...it };
        return { ...unlocked, locked: false, pinned: false };
      }
    });
    if (!o.locked && o.id === selId) {
      setCropMode(false);
      setPolyDraw(false);
    }
    setItems(nextItems);
    pushHistory({ baseMode, items: nextItems, placedVarsityTrims, varsityColors, cg });
  };

  const toggleLockAll = () => {
    if (!items.length) return;
    const targetLock = !items.every((i) => i.locked);
    const nextItems = items.map((it) => {
      if (targetLock && !it.locked) {
        const lockedItem = { ...it, locked: true };
        return baseMode === 'custom' && cg.src ? worldToCg(lockedItem) : lockedItem;
      }
      if (!targetLock && it.locked) {
        const unlocked = it.pinned ? cgToWorld(it) : { ...it };
        return { ...unlocked, locked: false, pinned: false };
      }
      return it;
    });
    if (targetLock) {
      setCropMode(false);
      setPolyDraw(false);
    }
    setItems(nextItems);
    pushHistory({ baseMode, items: nextItems, placedVarsityTrims, varsityColors, cg });
  };

  const addCustomTrim = (z: string, label: string, kind: string, opt: string) => {
    const t = TRIM_ZONES[z] || TRIM_ZONES.other;
    const S = cg.clothStats;
    let x = t.x;
    let y = t.y;
    let len = t.len;
    let bend = t.bend;

    if (baseMode === 'custom' && S) {
      const pos = { x, y, r: t.r, len, bend };
      if (z === 'neck') {
        pos.x = S.neckX;
        pos.y = S.topY + 24;
        pos.len = Math.max(60, S.shoulderW * 0.58);
        pos.bend = 46;
      } else if (z === 'waist') {
        pos.x = S.cx;
        pos.y = S.minY + S.h * 0.48;
        pos.len = Math.max(70, S.torsoW * 0.92);
      } else if (z === 'bottom') {
        pos.x = S.hemX;
        pos.y = S.botY - 10;
        pos.len = Math.max(80, S.hemW * 0.95);
      }
      const wp = cgPtToWorld(pos.x, pos.y);
      x = wp[0];
      y = wp[1];
      len = pos.len * cg.s;
      bend = pos.bend * cg.s;
    }

    addItem({
      t: 'trim',
      kind,
      label,
      opt: opt || label,
      c: trimColor,
      x,
      y,
      r: t.r,
      len,
      bend,
      cnt: t.cnt,
    });
  };

  // Capture SVG preview cleanly before moving to Naap & Checkout
  const handleProceed = () => {
    let previewDataUrl = '';
    if (svgRef.current) {
      try {
        const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.setAttribute('viewBox', '0 0 600 500');
        // Remove interactive handles from snapshot
        const hnd = clone.querySelector('#gs-hnd');
        if (hnd) hnd.innerHTML = '';
        clone.querySelectorAll('.gs-sel').forEach((el) => el.remove());
        // Inline CSS variables for Varsity jacket
        if (baseMode === 'varsity') {
          const styleAttr = Object.entries(varsityColors)
            .map(([k, v]) => `--${k}:${v}`)
            .join(';');
          clone.setAttribute('style', styleAttr);
        }
        const serialized = new XMLSerializer().serializeToString(clone);
        previewDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;
      } catch {
        previewDataUrl = '';
      }
    }
    onUpdateDraft({ previewDataUrl });
    onProceedToCheckout();
  };

  // Live ERP costing calculation
  const costing = useMemo(
    () =>
      calculateOrderCosting({
        garmentType: draft.garmentType,
        fabricRate: selectedFabric?.ratePerMeter ?? 180,
        extrasCount: draft.extrasCount,
        pricing,
      }),
    [draft.garmentType, draft.extrasCount, pricing, selectedFabric]
  );

  const yardage = pricing.yardageByType[draft.garmentType] ?? 2.5;

  // Render an individual StudioLayerItem inside SVG
  const renderLayerNode = (o: StudioLayerItem) => {
    const xfStr = `translate(${o.x} ${o.y}) rotate(${o.r}) scale(${o.s * o.f} ${o.s * (o.fv || 1)})`;
    const isSel = o.id === selId;
    const w = o.w || 150;
    const h = o.h || 150;
    const cl = o.cl || 0;
    const cr = o.cr || 0;
    const ct = o.ct || 0;
    const cb = o.cb || 0;
    const bx = {
      x: -w / 2 + (w * cl) / 100,
      y: -h / 2 + (h * ct) / 100,
      w: w * (1 - (cl + cr) / 100),
      h: h * (1 - (ct + cb) / 100),
    };
    const hasClipShape =
      cl + cr + ct + cb > 0 ||
      (!!o.shape &&
        o.shape !== 'rect' &&
        (o.shape !== 'poly' || Boolean(o.poly && o.poly.length >= 3)));

    let selBox = { x: -35, y: -35, w: 70, h: 70 };
    if (o.t === 'img') {
      selBox = { x: bx.x - 3, y: bx.y - 3, w: bx.w + 6, h: bx.h + 6 };
    } else if (o.t === 'txt') {
      const tw = Math.max(60, (o.v?.length || 4) * 18);
      selBox = { x: -tw / 2 - 4, y: -28, w: tw + 8, h: 38 };
    } else if (o.t === 'trim') {
      const L = o.len || 120;
      const B = o.bend || 0;
      selBox = { x: -L / 2 - 8, y: Math.min(-18, -B / 3 - 14), w: L + 16, h: Math.max(36, Math.abs(B) + 28) };
    } else if (o.t === 'part') {
      const pw = o.w || 120;
      const ph = o.h || 60;
      selBox = { x: -pw / 2 - 4, y: -ph / 2 - 4, w: pw + 8, h: ph + 8 };
    }

    const inner = (
      <g
        key={o.id}
        className={`gs-layer${o.locked ? ' is-locked' : ''}`}
        data-id={o.id}
        transform={xfStr}
        style={{
          opacity: o.o,
          mixBlendMode: !o.clip && o.blend && o.blend !== 'normal' ? o.blend : undefined,
        }}
        onDoubleClick={() => {
          if (wandMode === 'none' && o.t === 'img' && !o.locked) {
            setCropMode((prev) => !prev);
            setPolyDraw(false);
          }
        }}
      >
        {o.t === 'img' && (
          <>
            {hasClipShape && (
              <defs>
                <clipPath id={`ic-${o.id}`}>
                  <path d={shapePathD(o, bx.x, bx.y, bx.w, bx.h)} />
                </clipPath>
              </defs>
            )}
            {cropMode && isSel && !o.locked && (
              <image
                href={o.src}
                x={-w / 2}
                y={-h / 2}
                width={w}
                height={h}
                opacity={0.28}
                style={{ pointerEvents: 'none' }}
              />
            )}
            <image
              className="main-img"
              href={o.src}
              x={-w / 2}
              y={-h / 2}
              width={w}
              height={h}
              clipPath={hasClipShape ? `url(#ic-${o.id})` : undefined}
            />
          </>
        )}

        {o.t === 'txt' && (
          <text
            fontSize={28}
            textAnchor="middle"
            fontWeight={800}
            fontStyle="italic"
            fontFamily={o.font || 'Georgia,serif'}
            fill={o.c || '#141820'}
          >
            {o.v}
          </text>
        )}

        {o.t === 'acc' && o.k && (
          <g
            fill={o.c || '#E03E2D'}
            stroke={o.c || '#E03E2D'}
            dangerouslySetInnerHTML={{ __html: ACC_STICKERS[o.k] || '' }}
          />
        )}

        {o.t === 'trim' && <g dangerouslySetInnerHTML={{ __html: trimSvg(o) }} />}

        {o.t === 'part' && o.partId && (
          <g
            dangerouslySetInnerHTML={{
              __html: partSvg(o.partId, o.c || '#B84A27', o.partAccent || '#e3b23c'),
            }}
          />
        )}

        {isSel && (
          <rect
            className={`gs-sel${o.locked ? ' sel-locked' : ''}`}
            x={selBox.x}
            y={selBox.y}
            width={selBox.w}
            height={selBox.h}
          />
        )}
      </g>
    );

    if (!o.clip) return inner;

    let clipProps: React.SVGProps<SVGGElement> = {};
    if (baseMode === 'custom') {
      const useCloth = o.clip === 'cloth' && (cg.clothMask || cg.mask);
      if (useCloth) {
        clipProps.mask = o.pinned ? 'url(#mask-cloth-local)' : 'url(#mask-cloth)';
      } else if (cg.mask) {
        clipProps.mask = o.pinned ? 'url(#mask-custom-local)' : 'url(#mask-custom)';
      }
    } else if (baseMode === 'varsity') {
      const cpKey = o.clip === 'custom' || o.clip === 'cloth' ? 'body' : o.clip;
      clipProps.clipPath = `url(#cp-${cpKey})`;
    } else {
      clipProps.clipPath = 'url(#cp-sketch-body)';
    }

    return (
      <g
        key={`clip-${o.id}`}
        {...clipProps}
        style={{
          mixBlendMode: o.blend && o.blend !== 'normal' ? o.blend : undefined,
        }}
      >
        {inner}
      </g>
    );
  };

  // Interactive handles overlay for selected item
  const renderHandles = () => {
    if (!selItem) return null;
    const o = selItem;
    const pu = 600 / viewBox.z / 540;
    const w = o.w || 70;
    const h = o.h || 70;
    const bx =
      o.t === 'img'
        ? {
            x: -w / 2 + (w * (o.cl || 0)) / 100,
            y: -h / 2 + (h * (o.ct || 0)) / 100,
            w: w * (1 - ((o.cl || 0) + (o.cr || 0)) / 100),
            h: h * (1 - ((o.ct || 0) + (o.cb || 0)) / 100),
          }
        : o.t === 'txt'
          ? { x: -Math.max(30, (o.v?.length || 4) * 9), y: -28, w: Math.max(60, (o.v?.length || 4) * 18), h: 38 }
          : o.t === 'trim'
            ? { x: -(o.len || 120) / 2 - 4, y: -18, w: (o.len || 120) + 8, h: 36 }
            : o.t === 'part'
              ? { x: -(o.w || 120) / 2 - 4, y: -(o.h || 60) / 2 - 4, w: (o.w || 120) + 8, h: (o.h || 60) + 8 }
              : { x: -32, y: -32, w: 64, h: 64 };

    const x0 = bx.x;
    const y0 = bx.y;
    const x1 = bx.x + bx.w;
    const y1 = bx.y + bx.h;
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;

    if (o.locked) {
      const p = toAbs(o, x1, y0);
      const r = 9 * pu;
      return (
        <g style={{ pointerEvents: 'none' }} transform={`translate(${p[0]} ${p[1]})`}>
          <circle r={r} fill="#141820" stroke="#E03E2D" strokeWidth={1.5 * pu} />
          <rect x={-3 * pu} y={-0.5 * pu} width={6 * pu} height={4.8 * pu} rx={1 * pu} fill="#E03E2D" />
          <path
            d={`M${-2 * pu} ${-0.5 * pu} V${-2.6 * pu} A${2 * pu} ${2 * pu} 0 0 1 ${2 * pu} ${-2.6 * pu} V${-0.5 * pu}`}
            fill="none"
            stroke="#fff"
            strokeWidth={1.3 * pu}
          />
        </g>
      );
    }

    if (o.t === 'img' && cropMode) {
      const effR = o.pinned ? nr(cg.r + cg.f * o.r) : o.r;
      const effS = o.s * (o.pinned ? cg.s : 1);
      const sd = shapePathD(o, x0, y0, bx.w, bx.h);
      const sh = o.shape || 'rect';
      const adj = (o.cadj == null ? 22 : o.cadj) / 100;
      let dp: [number, number] | null = null;
      if (sh === 'round') dp = [x0 + Math.min(bx.w, bx.h) * Math.min(0.5, adj), y0];
      else if (sh === 'shield') dp = [x1, y1 - bx.h * clamp(0.04, 0.85, adj)];
      else if (sh === 'arch') dp = [x1, y1 - bx.h * clamp(0.06, 0.8, o.cadj == null ? 0.36 : adj)];
      else if (sh === 'dome') dp = [x1, y0 + bx.h * clamp(0.06, 0.8, o.cadj == null ? 0.35 : adj)];

      const cornerL = (tag: string, lx: number, ly: number, sx: number, sy: number) => {
        const p = toAbs(o, lx, ly);
        const arm = 12 * pu;
        const th = 4 * pu;
        const fx = sx * (o.f || 1) * (o.pinned ? cg.f : 1);
        const fy = sy * (o.fv || 1);
        const d = `M0 0 H${arm * fx} V${th * fy} H${th * fx} V${arm * fy} H0 Z`;
        return (
          <g key={tag} data-h={tag} data-lx={lx} data-ly={ly} style={{ cursor: 'pointer' }}>
            <circle cx={p[0]} cy={p[1]} r={16 * pu} fill="transparent" />
            <path
              d={d}
              transform={`translate(${p[0]} ${p[1]}) rotate(${effR})`}
              fill="#141820"
              stroke="#fff"
              strokeWidth={1.4 * pu}
            />
          </g>
        );
      };

      const edgeBar = (tag: string, lx: number, ly: number, horiz: boolean) => {
        const p = toAbs(o, lx, ly);
        const ang = effR + (horiz ? 0 : 90);
        const bw = 16 * pu;
        const bh = 4.5 * pu;
        return (
          <g key={tag} data-h={tag} data-lx={lx} data-ly={ly} style={{ cursor: 'pointer' }}>
            <circle cx={p[0]} cy={p[1]} r={15 * pu} fill="transparent" />
            <rect
              x={-bw / 2}
              y={-bh / 2}
              width={bw}
              height={bh}
              rx={1.5 * pu}
              transform={`translate(${p[0]} ${p[1]}) rotate(${ang})`}
              fill="#141820"
              stroke="#fff"
              strokeWidth={1.4 * pu}
            />
          </g>
        );
      };

      return (
        <>
          <g
            transform={
              o.pinned
                ? `translate(${cg.x} ${cg.y}) rotate(${cg.r}) scale(${cg.s * cg.f} ${cg.s}) translate(${o.x} ${o.y}) rotate(${o.r}) scale(${o.s * o.f} ${o.s * (o.fv || 1)})`
                : `translate(${o.x} ${o.y}) rotate(${o.r}) scale(${o.s * o.f} ${o.s * (o.fv || 1)})`
            }
            style={{ pointerEvents: 'none' }}
          >
            <rect
              x={-w / 2}
              y={-h / 2}
              width={w}
              height={h}
              fill="none"
              stroke="rgba(20,24,32,.35)"
              strokeWidth={(1 * pu) / effS}
              strokeDasharray={`${(3 * pu) / effS}`}
            />
            <path
              d={sd}
              fill="none"
              stroke="#E03E2D"
              strokeWidth={(1.8 * pu) / effS}
              strokeDasharray={`${(4 * pu) / effS}`}
            />
            {o.shape === 'poly' && o.poly && o.poly.length > 0 && (
              <>
                <polyline
                  points={o.poly.map((pt) => pt.join(',')).join(' ')}
                  fill="none"
                  stroke="#E03E2D"
                  strokeWidth={(2 * pu) / effS}
                />
                {o.poly.map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt[0]}
                    cy={pt[1]}
                    r={(4.5 * pu) / effS}
                    fill={idx === 0 ? '#E03E2D' : '#fff'}
                    stroke="#141820"
                    strokeWidth={(1.4 * pu) / effS}
                  />
                ))}
              </>
            )}
          </g>
          {!polyDraw && (
            <>
              {cornerL('ctl', x0, y0, 1, 1)}
              {cornerL('ctr', x1, y0, -1, 1)}
              {cornerL('cbr', x1, y1, -1, -1)}
              {cornerL('cbl', x0, y1, 1, -1)}
              {edgeBar('ct', mx, y0, true)}
              {edgeBar('cb', mx, y1, true)}
              {edgeBar('cl', x0, my, false)}
              {edgeBar('cr', x1, my, false)}
              {dp && (() => {
                const ap = toAbs(o, dp[0], dp[1]);
                const dr = 6.5 * pu;
                return (
                  <g data-h="cadj" style={{ cursor: 'pointer' }}>
                    <circle cx={ap[0]} cy={ap[1]} r={16 * pu} fill="transparent" />
                    <polygon
                      points={`0,${-dr} ${dr},0 0,${dr} ${-dr},0`}
                      transform={`translate(${ap[0]} ${ap[1]}) rotate(${effR})`}
                      fill="#ffb703"
                      stroke="#141820"
                      strokeWidth={1.5 * pu}
                    />
                  </g>
                );
              })()}
            </>
          )}
        </>
      );
    }

    // Normal scale & rotate handles
    const tp = toAbs(o, mx, y0);
    const cp = toAbs(o, mx, my);
    const vxR = tp[0] - cp[0];
    const vyR = tp[1] - cp[1];
    const vLen = Math.hypot(vxR, vyR) || 1;
    const rx = tp[0] + (vxR / vLen) * (24 * pu);
    const ry = tp[1] + (vyR / vLen) * (24 * pu);

    return (
      <>
        <line x1={tp[0]} y1={tp[1]} x2={rx} y2={ry} stroke="#E03E2D" strokeWidth={1.5 * pu} />
        {[
          [x0, y0, 'tl'],
          [x1, y0, 'tr'],
          [x1, y1, 'br'],
          [x0, y1, 'bl'],
        ].map(([lx, ly, key]) => {
          const ptAbs = toAbs(o, Number(lx), Number(ly));
          return (
            <g key={String(key)} data-h="s" data-lx={lx} data-ly={ly} style={{ cursor: 'pointer' }}>
              <circle cx={ptAbs[0]} cy={ptAbs[1]} r={14 * pu} fill="transparent" />
              <circle
                cx={ptAbs[0]}
                cy={ptAbs[1]}
                r={6 * pu}
                fill="#fff"
                stroke="#E03E2D"
                strokeWidth={2 * pu}
              />
            </g>
          );
        })}
        <g data-h="rot" style={{ cursor: 'grab' }}>
          <circle cx={rx} cy={ry} r={14 * pu} fill="transparent" />
          <circle
            cx={rx}
            cy={ry}
            r={6.5 * pu}
            fill="#E03E2D"
            stroke="#141820"
            strokeWidth={1.5 * pu}
          />
        </g>
      </>
    );
  };

  // Tailored Sketch silhouette path based on draft.silhouette & neckline & sleeves
  const sketchColor = draft.primaryColor || selectedFabric?.colorHex || '#1F4D32';
  const sketchFill = !draft.fabricPattern || draft.fabricPattern === 'solid'
    ? sketchColor
    : 'url(#gs-fabric-pattern)';
  const sketchBodyPath = useMemo(() => {
    if (draft.garmentType === 'Top / Shirt') {
      if (draft.silhouette === 'Relaxed') {
        return 'M232 96 L270 108 L300 126 L330 108 L368 96 L402 118 L390 190 L390 414 L210 414 L210 190 L198 118 Z';
      }
      return 'M240 96 L270 108 L300 126 L330 108 L360 96 L390 116 L376 190 L370 408 L230 408 L224 190 L210 116 Z';
    }
    if (draft.silhouette === 'Anarkali') {
      return 'M242 96 L300 116 L358 96 L382 118 L364 218 L438 424 L162 424 L236 218 L218 118 Z';
    }
    if (draft.silhouette === 'A-Line') {
      return 'M242 96 L300 116 L358 96 L384 118 L412 418 L188 418 L216 118 Z';
    }
    return 'M240 96 L300 116 L360 96 L384 118 L384 416 L216 416 L216 118 Z';
  }, [draft.silhouette]);

  const sketchNeckCut = useMemo(() => {
    if (draft.neckline === 'V-Neck') return 'M264 96 L300 162 L336 96 Z';
    if (draft.neckline === 'Boat Neck') return 'M252 96 Q300 120 348 96 Z';
    if (draft.neckline === 'Mandarin Collar') return 'M268 88 Q300 104 332 88 L332 106 Q300 122 268 106 Z';
    return 'M264 96 Q300 144 336 96 Z';
  }, [draft.neckline]);

  const varsityTrimMarkup = useMemo(() => {
    if (baseMode !== 'varsity') return '';
    const c = trimColor;
    let h = '';
    placedVarsityTrims.forEach((a) => {
      zonePoints(a.zone).forEach((s) => {
        if (a.kind === 'line') {
          const p0 = s[0];
          const pm = s[Math.floor(s.length / 2)];
          const p1 = s[s.length - 1];
          h += lacePath(p0[0], p0[1], pm[0], pm[1], p1[0], p1[1], c, a.label);
        } else {
          s.forEach((p, idx) => {
            h += mot(a.kind, p[0], p[1], c, a.label, idx);
          });
        }
      });
    });
    return h;
  }, [baseMode, placedVarsityTrims, trimColor]);

  const updateSelected = (patch: Partial<StudioLayerItem>) => {
    if (!selItem || selItem.locked) return;
    setItems((prev) => prev.map((it) => (it.id === selItem.id ? { ...it, ...patch } : it)));
  };

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      {/* Studio Workspace Header Strip */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE1E7] pb-4">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#5A6475]">
            {lang === 'hi'
              ? 'Design Studio · Photo Try-on · Auto-Fit · Indian Trims'
              : 'Interactive 2D Garment & Photo Try-On Studio'}
          </p>
          <h1 className="font-display text-2xl font-semibold text-[#141820] sm:text-3xl">
            {lang === 'hi' ? 'Apna Design Banao aur Photo Pe Try Karo' : 'Design & Try-On Workbench'}
          </h1>
        </div>

        {/* 3 Base Mode Selector + Undo/Redo */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex rounded-lg border border-[#DCE1E7] bg-[#EEF1F4] p-1"
            role="group"
            aria-label="Canvas garment mode"
          >
            <button
              type="button"
              onClick={() => switchBaseMode('sketch')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                baseMode === 'sketch'
                  ? 'bg-white text-[#141820] shadow-xs'
                  : 'text-[#5A6475] hover:text-[#141820]'
              }`}
            >
              <Shirt className="h-3.5 w-3.5" />
              <span>Kurti / Dress Sketch</span>
            </button>
            <button
              type="button"
              onClick={() => switchBaseMode('varsity')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                baseMode === 'varsity'
                  ? 'bg-white text-[#141820] shadow-xs'
                  : 'text-[#5A6475] hover:text-[#141820]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Varsity Jacket</span>
            </button>
            <button
              type="button"
              onClick={() => {
                switchBaseMode('custom');
                if (!cg.src) setActiveTab('colors');
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                baseMode === 'custom'
                  ? 'bg-[#E03E2D] text-white shadow-xs'
                  : 'text-[#5A6475] hover:text-[#141820]'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Garment Photo</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!histState.canUndo}
              onClick={() => handleUndoRedo(-1)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCE1E7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#141820] hover:bg-[#EEF1F4] disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              disabled={!histState.canRedo}
              onClick={() => handleUndoRedo(1)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCE1E7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#141820] hover:bg-[#EEF1F4] disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Redo2 className="h-3.5 w-3.5" />
              <span>Redo</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={cgFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleCustomPhotoUpload}
      />
      <input
        ref={designFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleDesignUpload}
      />

      {/* Main Split Studio */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_400px]">
        {/* Left: Interactive Canvas + Quick Dock + Live ERP Costing Strip */}
        <div className="flex flex-col gap-4">
          <div className="relative overflow-hidden rounded-xl border border-[#DCE1E7] bg-white">
            {/* Crop or Wand Banner */}
            {selItem && selItem.t === 'img' && cropMode && !selItem.locked && (
              <div className="absolute top-3 left-3 z-20 flex items-center gap-3 rounded-lg bg-[#141820] px-3 py-1.5 text-xs font-medium text-white shadow-sm">
                <span>
                  {polyDraw
                    ? 'Click points around your design, then click Finish Cutout'
                    : 'Drag edges, corners or diamond handle to crop'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCropMode(false);
                    setPolyDraw(false);
                  }}
                  className="rounded bg-[#E03E2D] px-2 py-0.5 text-[11px] font-semibold text-white"
                >
                  Done
                </button>
              </div>
            )}

            {baseMode === 'custom' && wandMode !== 'none' && (
              <div className="absolute top-3 left-3 z-20 flex items-center gap-3 rounded-lg bg-[#141820] px-3 py-1.5 text-xs font-medium text-white shadow-sm">
                <span>
                  {wandMode === 'erase'
                    ? 'Click leftover background on photo to erase it'
                    : wandMode === 'plain'
                      ? 'Click any pocket, button, neck border, or print to erase it to plain cloth'
                      : 'Click any fabric area on photo to include it for Auto-Fit & Color Dye'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setWandMode('none');
                    setShowClothOverlay(false);
                  }}
                  className="rounded bg-[#E03E2D] px-2 py-0.5 text-[11px] font-semibold text-white"
                >
                  Done
                </button>
              </div>
            )}

            {/* Zoom Controls */}
            <div className="absolute top-3 right-3 z-20 flex items-center gap-1 rounded-lg border border-[#DCE1E7] bg-white/95 p-1 backdrop-blur-xs">
              <button
                type="button"
                title="Zoom in"
                onClick={() => zoomStage(1.25)}
                className="rounded p-1.5 text-[#141820] hover:bg-[#EEF1F4]"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Zoom out"
                onClick={() => zoomStage(1 / 1.25)}
                className="rounded p-1.5 text-[#141820] hover:bg-[#EEF1F4]"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewBox({ z: 1, x: 0, y: 0 })}
                className="rounded px-2 py-1 text-xs font-semibold text-[#141820] hover:bg-[#EEF1F4]"
              >
                Fit
              </button>
            </div>

            {/* Empty Custom Photo Prompt */}
            {baseMode === 'custom' && !cg.src && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#F8F9FA]/95 p-6 text-center">
                {isLoadingBasePhoto ? (
                  <div className="rounded-xl border border-[#DCE1E7] bg-white px-6 py-5 text-xs font-semibold text-[#141820]">
                    Loading garment onto studio canvas...
                  </div>
                ) : (
                  <div className="max-w-sm rounded-xl border border-dashed border-[#E03E2D]/50 bg-white p-6">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-[#E03E2D]/10 text-[#E03E2D]">
                      <Upload className="h-6 w-6" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#141820]">
                      Upload Your Photo or Garment
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5A6475]">
                      Upload a portrait, kurti, dress, saree, or shirt photo. Smart cloth detection isolates the outfit so you can auto-fit fabrics, tops, necklines, and trims directly on it.
                    </p>
                    <button
                      type="button"
                      onClick={() => cgFileRef.current?.click()}
                      className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#E03E2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c93424]"
                    >
                      <ImageIcon className="h-4 w-4" />
                      <span>Choose Photo</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* SVG Garment Stage */}
            <div className="flex items-center justify-center bg-[radial-gradient(#DCE1E7_1px,transparent_1px)] [background-size:18px_18px] p-3">
              <svg
                ref={svgRef}
                viewBox={`${viewBox.x} ${viewBox.y} ${600 / viewBox.z} ${500 / viewBox.z}`}
                className={`h-[430px] w-full max-w-[600px] select-none sm:h-[490px] ${
                  wandMode !== 'none' ? 'cursor-crosshair' : ''
                }`}
                style={{ touchAction: 'none', isolation: 'isolate' }}
                onPointerDown={handleStagePointerDown}
                onPointerMove={handleStagePointerMove}
                onPointerUp={handleStagePointerUp}
              >
                <defs>
                  <pattern id="gs-fabric-pattern" patternUnits="userSpaceOnUse" width="24" height="24">
                    <rect width="24" height="24" fill={sketchColor} />
                    {draft.fabricPattern === 'stripes' && (
                      <path d="M5 0V24 M17 0V24" stroke="rgba(255,255,255,0.45)" strokeWidth="3" />
                    )}
                    {draft.fabricPattern === 'checks' && (
                      <path d="M0 6H24 M0 18H24 M6 0V24 M18 0V24" stroke="rgba(255,255,255,0.42)" strokeWidth="2" />
                    )}
                    {draft.fabricPattern === 'floral' && (
                      <g fill="rgba(255,255,255,0.6)">
                        <circle cx="12" cy="7" r="3" /><circle cx="17" cy="12" r="3" />
                        <circle cx="12" cy="17" r="3" /><circle cx="7" cy="12" r="3" />
                        <circle cx="12" cy="12" r="1.7" fill="rgba(20,24,32,0.35)" />
                      </g>
                    )}
                    {draft.fabricPattern === 'geometric' && (
                      <path d="M12 2 22 12 12 22 2 12Z M12 7 17 12 12 17 7 12Z" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
                    )}
                    {draft.fabricPattern === 'polka' && (
                      <g fill="rgba(255,255,255,0.62)"><circle cx="6" cy="6" r="2" /><circle cx="18" cy="18" r="2" /><circle cx="18" cy="6" r="1.5" /><circle cx="6" cy="18" r="1.5" /></g>
                    )}
                  </pattern>
                  {/* Varsity Jacket Clips & Definitions */}
                  <g id="gs-sleeve">
                    <path
                      fill={varsityColors.sleeve}
                      stroke="rgba(0,0,0,0.25)"
                      strokeWidth="1.4"
                      d="M212 108 L188 124 L62 392 L138 428 L186 262 Z"
                    />
                    <g transform="translate(100 410) rotate(25.3)">
                      <rect x="-42" y="-14" width="84" height="44" fill={varsityColors.rib} stroke="rgba(0,0,0,0.25)" strokeWidth="1.4" />
                      <rect x="-42" y="3" width="84" height="6" fill={varsityColors.s1} />
                      <rect x="-42" y="11" width="84" height="6" fill={varsityColors.s2} />
                      <rect x="-42" y="19" width="84" height="6" fill={varsityColors.s1} />
                    </g>
                  </g>
                  <g id="gs-pk">
                    <path
                      fill={varsityColors.pocket}
                      stroke="rgba(0,0,0,0.25)"
                      strokeWidth="1.4"
                      d="M216 292 L230 288 L254 362 L240 366 Z"
                    />
                  </g>
                  <clipPath id="cp-lsl">
                    <path d="M212 108 L188 124 L70 379 L144 415 L186 262 Z" />
                  </clipPath>
                  <clipPath id="cp-rsl">
                    <path d="M388 108 L412 124 L530 379 L456 415 L414 262 Z" />
                  </clipPath>
                  <clipPath id="cp-body">
                    <path d="M212 108 L300 128 L388 108 L412 124 L414 396 L186 396 L188 124 Z" />
                  </clipPath>
                  <clipPath id="cp-collar">
                    <path d="M236 104 Q300 175 364 104 L374 118 Q300 202 226 118 Z" />
                  </clipPath>
                  <clipPath id="cp-hem">
                    <rect x="186" y="394" width="228" height="42" />
                  </clipPath>
                  <clipPath id="cp-sketch-body">
                    <path d={sketchBodyPath} />
                  </clipPath>

                  {/* Custom Photo Masks */}
                  <mask id="mask-custom" maskUnits="userSpaceOnUse">
                    <rect x="0" y="0" width="600" height="500" fill="#000" />
                    <image
                      href={cg.mask || ''}
                      x={-cg.w / 2}
                      y={-cg.h / 2}
                      width={cg.w || 1}
                      height={cg.h || 1}
                      transform={`translate(${cg.x} ${cg.y}) rotate(${cg.r}) scale(${cg.s * cg.f} ${cg.s})`}
                    />
                  </mask>
                  <mask id="mask-custom-local" maskUnits="userSpaceOnUse">
                    <rect x="-3000" y="-3000" width="6000" height="6000" fill="#000" />
                    <image
                      href={cg.mask || ''}
                      x={-cg.w / 2}
                      y={-cg.h / 2}
                      width={cg.w || 1}
                      height={cg.h || 1}
                    />
                  </mask>
                  <mask id="mask-cloth" maskUnits="userSpaceOnUse">
                    <rect x="0" y="0" width="600" height="500" fill="#000" />
                    <image
                      href={cg.clothMask || cg.mask || ''}
                      x={-cg.w / 2}
                      y={-cg.h / 2}
                      width={cg.w || 1}
                      height={cg.h || 1}
                      transform={`translate(${cg.x} ${cg.y}) rotate(${cg.r}) scale(${cg.s * cg.f} ${cg.s})`}
                    />
                  </mask>
                  <mask id="mask-cloth-local" maskUnits="userSpaceOnUse">
                    <rect x="-3000" y="-3000" width="6000" height="6000" fill="#000" />
                    <image
                      href={cg.clothMask || cg.mask || ''}
                      x={-cg.w / 2}
                      y={-cg.h / 2}
                      width={cg.w || 1}
                      height={cg.h || 1}
                    />
                  </mask>
                  {baseMode === 'custom' && cg.clothStats && (
                    <mask id="mask-custom-sleeveless" maskUnits="userSpaceOnUse">
                      <rect
                        x={-cg.w / 2}
                        y={-cg.h / 2}
                        width={cg.w}
                        height={cg.h}
                        fill="#fff"
                      />
                      <path
                        d={`M ${cg.clothStats.minX} ${cg.clothStats.topY}
                            L ${-cg.clothStats.shoulderW / 2} ${cg.clothStats.topY}
                            L ${-cg.clothStats.torsoW * 0.34} ${cg.clothStats.topY + cg.clothStats.h * 0.16}
                            L ${cg.clothStats.minX} ${cg.clothStats.topY + cg.clothStats.h * 0.28} Z`}
                        fill="#000"
                      />
                      <path
                        d={`M ${cg.clothStats.maxX} ${cg.clothStats.topY}
                            L ${cg.clothStats.shoulderW / 2} ${cg.clothStats.topY}
                            L ${cg.clothStats.torsoW * 0.34} ${cg.clothStats.topY + cg.clothStats.h * 0.16}
                            L ${cg.clothStats.maxX} ${cg.clothStats.topY + cg.clothStats.h * 0.28} Z`}
                        fill="#000"
                      />
                    </mask>
                  )}
                </defs>

                {/* MODE 1: TAILORED KURTI / DRESS SKETCH */}
                {baseMode === 'sketch' && (
                  <g>
                    {/* Sleeves based on SleeveStyle */}
                    {draft.sleeveStyle !== 'Sleeveless' && (
                      <g fill={sketchFill} stroke="rgba(20,24,32,0.35)" strokeWidth="1.5">
                        {draft.sleeveStyle === 'Full Sleeve' ? (
                          <>
                            <path d="M240 96 L216 118 L142 325 L178 338 L224 195 Z" />
                            <path d="M360 96 L384 118 L458 325 L422 338 L376 195 Z" />
                          </>
                        ) : draft.sleeveStyle === '3/4 Sleeve' ? (
                          <>
                            <path d="M240 96 L216 118 L164 258 L200 272 L224 195 Z" />
                            <path d="M360 96 L384 118 L436 258 L400 272 L376 195 Z" />
                          </>
                        ) : (
                          <>
                            <path d="M240 96 L216 118 L184 195 L218 208 L224 180 Z" />
                            <path d="M360 96 L384 118 L416 195 L382 208 L376 180 Z" />
                          </>
                        )}
                      </g>
                    )}

                    {/* Main Silhouette */}
                    <path
                      d={sketchBodyPath}
                      fill={sketchFill}
                      stroke="rgba(20,24,32,0.4)"
                      strokeWidth="1.6"
                    />
                    {/* Subtle seam & princess dart lines */}
                    <path
                      d="M270 120 Q278 215 268 395 M330 120 Q322 215 332 395"
                      fill="none"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="1.2"
                      strokeDasharray="4 4"
                    />
                    {/* Neckline Cutout & Trim */}
                    <path d={sketchNeckCut} fill="#F8F9FA" stroke="rgba(20,24,32,0.35)" strokeWidth="1.5" />
                    {draft.garmentType === 'Top / Shirt' && (
                      <g fill={sketchFill} stroke="rgba(20,24,32,0.5)" strokeWidth="1.2" strokeLinejoin="round">
                        <path d="M268 97 L300 126 L284 164 L262 112 Z" />
                        <path d="M332 97 L300 126 L316 164 L338 112 Z" />
                      </g>
                    )}
                    {draft.neckline === 'Mandarin Collar' && (
                      <path
                        d="M300 118 L300 185"
                        stroke="#F8F9FA"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    )}
                    {/* Placket / Buttons on Sketch */}
                    {draft.placketStyle === 'Buttons' && (
                      <g>
                        <rect
                          x="293"
                          y="148"
                          width="14"
                          height="78"
                          rx="2"
                          fill="rgba(255,255,255,0.2)"
                          stroke="rgba(20,24,32,0.45)"
                          strokeWidth="1.2"
                        />
                        {[160, 176, 192, 208].map((by) => (
                          <circle key={by} cx={300} cy={by} r={2.5} fill="#e3b23c" stroke="#141820" strokeWidth="0.6" />
                        ))}
                      </g>
                    )}
                    {draft.garmentType === 'Top / Shirt' && draft.placketStyle === 'None' && (
                      <g>
                        <path d="M298 128 V250" stroke="rgba(20,24,32,0.25)" strokeWidth="1" />
                        {[154, 178, 202, 226].map((by) => (
                          <circle key={by} cx={300} cy={by} r={2.3} fill="#FFFFFF" stroke="#5A6475" strokeWidth="0.8" />
                        ))}
                      </g>
                    )}
                    {draft.placketStyle === 'Piping' && (
                      <path
                        d="M294 148 V226 M306 148 V226"
                        stroke="#E03E2D"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    )}
                    {/* Shirt chest pocket; left/right refer to the wearer's side. */}
                    {draft.garmentType === 'Top / Shirt' && draft.pocketStyle !== 'None' && (
                      <g fill="rgba(255,255,255,0.12)" stroke="rgba(20,24,32,0.58)" strokeWidth="1.3">
                        {(draft.pocketPosition === 'both-chest'
                          ? [264, 336]
                          : [draft.pocketPosition === 'right-chest' ? 264 : 336]
                        ).map((px) => (
                          <g key={px}>
                            {draft.pocketStyle === 'Angled' ? (
                              <path d={`M${px - 17} 195 L${px + 17} 195 L${px + 15} 232 L${px - 15} 232 Z`} />
                            ) : (
                              <path d={`M${px - 17} 195 H${px + 17} V229 Q${px} 237 ${px - 17} 229 Z`} />
                            )}
                            {draft.pocketStyle === 'Flap' && (
                              <path d={`M${px - 18} 194 H${px + 18} L${px} 205 Z`} fill={sketchFill} />
                            )}
                            <path d={`M${px - 13} 201 V226`} fill="none" stroke="rgba(20,24,32,0.22)" strokeDasharray="2 2" />
                          </g>
                        ))}
                      </g>
                    )}
                    {/* Pockets on kurta / dress sketch */}
                    {draft.garmentType !== 'Top / Shirt' && (
                      <>
                    {draft.pocketStyle === 'Patch' && (
                      <g fill="rgba(255,255,255,0.16)" stroke="rgba(20,24,32,0.5)" strokeWidth="1.4">
                        <path d="M234 265 H270 V302 Q252 314 234 302 Z" />
                        <path d="M330 265 H366 V302 Q348 314 330 302 Z" />
                      </g>
                    )}
                    {draft.pocketStyle === 'Angled' && (
                      <g fill="#E03E2D" stroke="rgba(20,24,32,0.4)" strokeWidth="1.1">
                        <path d="M226 286 L262 264 L267 271 L231 293 Z" />
                        <path d="M374 286 L338 264 L333 271 L369 293 Z" />
                      </g>
                    )}
                    {draft.pocketStyle === 'Flap' && (
                      <g>
                        <path d="M234 270 H270 V304 Q252 314 234 304 Z" fill="rgba(255,255,255,0.16)" stroke="rgba(20,24,32,0.45)" strokeWidth="1.3" />
                        <path d="M232 264 H272 V278 L252 285 L232 278 Z" fill="rgba(20,24,32,0.22)" stroke="rgba(20,24,32,0.5)" strokeWidth="1.2" />
                        <path d="M330 270 H366 V304 Q348 314 330 304 Z" fill="rgba(255,255,255,0.16)" stroke="rgba(20,24,32,0.45)" strokeWidth="1.3" />
                        <path d="M328 264 H368 V278 L348 285 L328 278 Z" fill="rgba(20,24,32,0.22)" stroke="rgba(20,24,32,0.5)" strokeWidth="1.2" />
                      </g>
                    )}
                      </>
                    )}
                    {/* Subtle Fabric Label */}
                    <text
                      x="300"
                      y="456"
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill="#5A6475"
                    >
                      {`${draft.garmentType} · ${draft.silhouette} · ${selectedFabric?.name ?? 'Cotton'}`}
                    </text>
                  </g>
                )}

                {/* MODE 2: VARSITY JACKET */}
                {baseMode === 'varsity' && (
                  <g>
                    <use href="#gs-sleeve" />
                    <use href="#gs-sleeve" transform="translate(600 0) scale(-1 1)" />
                    <path
                      fill={varsityColors.body}
                      stroke="rgba(0,0,0,0.28)"
                      strokeWidth="1.4"
                      d="M212 108 L300 128 L388 108 L412 124 L414 396 L186 396 L188 124 Z"
                    />
                    <g>
                      <rect
                        x="186"
                        y="394"
                        width="228"
                        height="42"
                        fill={varsityColors.rib}
                        stroke="rgba(0,0,0,0.25)"
                        strokeWidth="1.4"
                      />
                      <rect x="186" y="400" width="228" height="6" fill={varsityColors.s1} />
                      <rect x="186" y="409" width="228" height="6" fill={varsityColors.s2} />
                      <rect x="186" y="418" width="228" height="6" fill={varsityColors.s1} />
                    </g>
                    <path d="M240 98 Q300 64 360 98 L352 112 Q300 92 248 112 Z" fill="#1a1a1a" />
                    <path
                      fill={varsityColors.rib}
                      stroke="rgba(0,0,0,0.25)"
                      strokeWidth="1.4"
                      d="M236 104 Q300 175 364 104 L374 118 Q300 202 226 118 Z"
                    />
                    <path
                      d="M232 112 Q300 188 368 112"
                      fill="none"
                      stroke={varsityColors.s1}
                      strokeWidth="4"
                    />
                    <path d="M300 150 L300 394" stroke="#0003" strokeWidth="1.5" fill="none" />
                    {showSnaps &&
                      [178, 218, 258, 298, 338, 378].map((y) => (
                        <circle
                          key={y}
                          cx={300}
                          cy={y}
                          r={6}
                          fill={varsityColors.snap}
                          stroke="rgba(0,0,0,0.28)"
                          strokeWidth="1.4"
                        />
                      ))}
                    {showPockets && (
                      <g>
                        <use href="#gs-pk" />
                        <use href="#gs-pk" transform="translate(600 0) scale(-1 1)" />
                      </g>
                    )}
                    {showStitch && (
                      <g fill="none" stroke="#0003" strokeDasharray="3 3">
                        <path d="M196 130 L196 390" />
                        <path d="M404 130 L404 390" />
                      </g>
                    )}
                    <g
                      fill={varsityColors.text}
                      stroke={varsityColors.outline}
                      strokeWidth="1.2"
                      style={{ paintOrder: 'stroke' }}
                      fontStyle="italic"
                      fontWeight={800}
                      fontFamily={embroidery.font}
                    >
                      <text x="352" y="205" textAnchor="middle" fontSize="54">
                        {embroidery.mono}
                      </text>
                      <g transform="rotate(-9 250 190)" fontSize="15" textAnchor="middle">
                        <text x="250" y="172">
                          {embroidery.l1}
                        </text>
                        <text x="250" y="190">
                          {embroidery.l2}
                        </text>
                        <text x="250" y="208">
                          {embroidery.l3}
                        </text>
                      </g>
                    </g>
                    <g
                      style={{ pointerEvents: 'none' }}
                      dangerouslySetInnerHTML={{ __html: varsityTrimMarkup }}
                    />
                  </g>
                )}

                {/* MODE 3: CUSTOM UPLOADED GARMENT PHOTO + PINNED LOCKED LAYERS */}
                {baseMode === 'custom' && cg.src && (
                  <g transform={`translate(${cg.x} ${cg.y}) rotate(${cg.r}) scale(${cg.s * cg.f} ${cg.s})`}>
                    <image
                      href={cg.src}
                      x={-cg.w / 2}
                      y={-cg.h / 2}
                      width={cg.w}
                      height={cg.h}
                      className={moveDress ? 'gs-cg-movable' : undefined}
                      mask={
                        draft.sleeveStyle === 'Sleeveless' && cg.clothStats
                          ? 'url(#mask-custom-sleeveless)'
                          : undefined
                      }
                    />
                    {showClothOverlay && cg.clothOverlay && (
                      <image
                        href={cg.clothOverlay}
                        x={-cg.w / 2}
                        y={-cg.h / 2}
                        width={cg.w}
                        height={cg.h}
                        opacity={0.35}
                        style={{ pointerEvents: 'none' }}
                      />
                    )}
                    {(() => {
                      const S = cg.clothStats;
                      const neckX = S?.neckX ?? 0;
                      const topY = S?.topY ?? (-cg.h * 0.34);
                      const shoulderW = S?.shoulderW ?? cg.w * 0.48;
                      const neckWidth = Math.max(38, shoulderW * 0.34);
                      const cutDepth = Math.max(34, (S?.h ?? cg.h) * 0.16);

                      if (draft.neckline === 'V-Neck') {
                        return (
                          <g style={{ pointerEvents: 'none' }}>
                            <path
                              d={`M ${neckX - neckWidth} ${topY} L ${neckX} ${topY + cutDepth} L ${neckX + neckWidth} ${topY} Z`}
                              fill="#F8F9FA"
                              stroke="rgba(20,24,32,0.5)"
                              strokeWidth="1.5"
                              strokeLinejoin="round"
                            />
                            <path
                              d={`M ${neckX - neckWidth * 0.82} ${topY + 3} L ${neckX} ${topY + cutDepth - 4} L ${neckX + neckWidth * 0.82} ${topY + 3}`}
                              fill="none"
                              stroke={sketchColor}
                              strokeWidth="3"
                              strokeLinecap="round"
                            />
                          </g>
                        );
                      }
                      if (draft.neckline === 'Round') {
                        return (
                          <g style={{ pointerEvents: 'none' }}>
                            <path
                              d={`M ${neckX - neckWidth} ${topY} Q ${neckX} ${topY + cutDepth} ${neckX + neckWidth} ${topY} Z`}
                              fill="#F8F9FA"
                              stroke="rgba(20,24,32,0.5)"
                              strokeWidth="1.5"
                            />
                          </g>
                        );
                      }
                      if (draft.neckline === 'Boat Neck') {
                        return (
                          <g style={{ pointerEvents: 'none' }}>
                            <path
                              d={`M ${neckX - neckWidth * 1.35} ${topY} Q ${neckX} ${topY + cutDepth * 0.42} ${neckX + neckWidth * 1.35} ${topY} Z`}
                              fill="#F8F9FA"
                              stroke="rgba(20,24,32,0.5)"
                              strokeWidth="1.5"
                            />
                          </g>
                        );
                      }
                      if (draft.neckline === 'Mandarin Collar') {
                        return (
                          <g fill={sketchColor} stroke="rgba(20,24,32,0.5)" strokeWidth="1.2" style={{ pointerEvents: 'none' }}>
                            <path d={`M ${neckX - neckWidth * 0.68} ${topY - 6} Q ${neckX - neckWidth * 0.25} ${topY - 2} ${neckX} ${topY + cutDepth * 0.22} L ${neckX - neckWidth * 0.52} ${topY + cutDepth * 0.42} Z`} />
                            <path d={`M ${neckX + neckWidth * 0.68} ${topY - 6} Q ${neckX + neckWidth * 0.25} ${topY - 2} ${neckX} ${topY + cutDepth * 0.22} L ${neckX + neckWidth * 0.52} ${topY + cutDepth * 0.42} Z`} />
                          </g>
                        );
                      }
                      return null;
                    })()}
                    {draft.sleeveStyle === 'Sleeveless' && cg.clothStats && (
                      <g
                        fill="none"
                        stroke={sketchColor}
                        strokeWidth="3"
                        strokeLinecap="round"
                        style={{ pointerEvents: 'none' }}
                      >
                        <path
                          d={`M ${cg.clothStats.minX} ${cg.clothStats.topY}
                              Q ${-cg.clothStats.shoulderW / 2} ${cg.clothStats.topY + cg.clothStats.h * 0.13}
                              ${-cg.clothStats.torsoW * 0.34} ${cg.clothStats.topY + cg.clothStats.h * 0.16}`}
                        />
                        <path
                          d={`M ${cg.clothStats.maxX} ${cg.clothStats.topY}
                              Q ${cg.clothStats.shoulderW / 2} ${cg.clothStats.topY + cg.clothStats.h * 0.13}
                              ${cg.clothStats.torsoW * 0.34} ${cg.clothStats.topY + cg.clothStats.h * 0.16}`}
                        />
                      </g>
                    )}
                    <g>{items.filter((i) => i.pinned).map(renderLayerNode)}</g>
                  </g>
                )}

                {/* Unpinned / Active Layers */}
                <g>{items.filter((i) => !(i.pinned && baseMode === 'custom')).map(renderLayerNode)}</g>

                {/* Interactive Selection & Crop Handles */}
                <g id="gs-hnd">{renderHandles()}</g>
              </svg>
            </div>
          </div>

          {/* Bottom Stage Quick Dock */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE1E7] bg-white px-4 py-2.5">
            {baseMode === 'sketch' && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#5A6475]">Quick Silhouette:</span>
                {(draft.garmentType === 'Top / Shirt'
                  ? (['Tailored Fit', 'Relaxed', 'Straight'] as SilhouetteStyle[])
                  : (['Straight', 'A-Line', 'Anarkali'] as SilhouetteStyle[])
                ).map((sil) => (
                  <button
                    key={sil}
                    type="button"
                    onClick={() => onUpdateDraft({ silhouette: sil })}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      draft.silhouette === sil
                        ? 'bg-[#141820] text-white'
                        : 'bg-[#EEF1F4] text-[#141820] hover:bg-[#DCE1E7]'
                    }`}
                  >
                    {sil}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleMakePlainOutfit}
                  className="inline-flex items-center gap-1 rounded-md border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1 font-semibold text-[#141820] hover:border-[#E03E2D]"
                >
                  <Eraser className="h-3.5 w-3.5 text-[#E03E2D]" />
                  <span>Make Plain</span>
                </button>
              </div>
            )}

            {baseMode === 'varsity' && (
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#141820]">
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={showSnaps}
                    onChange={(e) => setShowSnaps(e.target.checked)}
                    className="accent-[#E03E2D]"
                  />
                  <span>Snaps</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={showPockets}
                    onChange={(e) => setShowPockets(e.target.checked)}
                    className="accent-[#E03E2D]"
                  />
                  <span>Pockets</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={showStitch}
                    onChange={(e) => setShowStitch(e.target.checked)}
                    className="accent-[#E03E2D]"
                  />
                  <span>Stitch</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const rc = () =>
                      `#${Math.floor(Math.random() * 16777215)
                        .toString(16)
                        .padStart(6, '0')}`;
                    const a = rc();
                    const b = rc();
                    const c = rc();
                    const d = rc();
                    setVarsityColors({
                      body: a,
                      sleeve: b,
                      rib: Math.random() < 0.5 ? a : b,
                      s1: c,
                      s2: d,
                      snap: '#e9e9e9',
                      pocket: b,
                      text: c,
                      outline: d,
                    });
                  }}
                  className="rounded-md border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1 font-semibold hover:bg-[#EEF1F4]"
                >
                  Randomize
                </button>
                <button
                  type="button"
                  onClick={handleMakePlainOutfit}
                  className="inline-flex items-center gap-1 rounded-md border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1 font-semibold hover:border-[#E03E2D]"
                >
                  <Eraser className="h-3.5 w-3.5 text-[#E03E2D]" />
                  <span>Make Plain</span>
                </button>
              </div>
            )}

            {baseMode === 'custom' && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => cgFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#E03E2D] px-3 py-1.5 font-semibold text-white hover:bg-[#c93424]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{cg.src ? 'Change Photo' : 'Upload Garment'}</span>
                </button>
                <button
                  type="button"
                  disabled={!cg.src || isPlaining}
                  onClick={handleMakePlainOutfit}
                  className="inline-flex items-center gap-1 rounded-md border border-[#141820] bg-[#141820] px-2.5 py-1.5 font-semibold text-white hover:bg-[#E03E2D] hover:border-[#E03E2D] disabled:opacity-40"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{isPlaining ? 'Making Plain...' : 'Make Cloth Plain'}</span>
                </button>
                <button
                  type="button"
                  disabled={!cg.src}
                  onClick={() => {
                    setMoveDress(false);
                    setWandMode((m) => (m === 'plain' ? 'none' : 'plain'));
                  }}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 font-semibold disabled:opacity-40 ${
                    wandMode === 'plain'
                      ? 'border-[#E03E2D] bg-[#E03E2D]/15 text-[#E03E2D]'
                      : 'border-[#DCE1E7] bg-[#F8F9FA] text-[#141820]'
                  }`}
                >
                  <Eraser className="h-3.5 w-3.5" />
                  <span>Remove Pocket / Detail</span>
                </button>
                <button
                  type="button"
                  disabled={!cg.src}
                  onClick={() => {
                    setMoveDress(false);
                    setWandMode((m) => (m === 'erase' ? 'none' : 'erase'));
                  }}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 font-semibold disabled:opacity-40 ${
                    wandMode === 'erase'
                      ? 'border-[#E03E2D] bg-[#E03E2D]/15 text-[#E03E2D]'
                      : 'border-[#DCE1E7] bg-[#F8F9FA] text-[#141820]'
                  }`}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>- Erase BG</span>
                </button>
                <button
                  type="button"
                  disabled={!cg.src}
                  onClick={() => {
                    setMoveDress(false);
                    setWandMode((m) => {
                      const next = m === 'cloth' ? 'none' : 'cloth';
                      if (next === 'cloth') setShowClothOverlay(true);
                      return next;
                    });
                  }}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 font-semibold disabled:opacity-40 ${
                    wandMode === 'cloth'
                      ? 'border-[#E03E2D] bg-[#E03E2D]/15 text-[#E03E2D]'
                      : 'border-[#DCE1E7] bg-[#F8F9FA] text-[#141820]'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>+ Cloth</span>
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-semibold">
                  <input
                    type="checkbox"
                    checked={moveDress}
                    onChange={(e) => {
                      setMoveDress(e.target.checked);
                      if (e.target.checked) setWandMode('none');
                    }}
                    className="accent-[#E03E2D]"
                  />
                  <span>Move Photo</span>
                </label>
              </div>
            )}

            <div className="ml-auto flex items-center gap-2 text-xs text-[#5A6475]">
              <button
                type="button"
                onClick={() => setActiveTab('trims')}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-semibold text-[#141820] hover:border-[#E03E2D]"
              >
                <Plus className="h-3.5 w-3.5 text-[#E03E2D]" />
                <span>Add Pocket / Neck</span>
              </button>
              <button
                type="button"
                onClick={() => designFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-semibold text-[#141820] hover:bg-[#EEF1F4]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#E03E2D]" />
                <span>Auto-Fit Print</span>
              </button>
            </div>
          </div>

          {/* Live ERP Costing & Yardage Checkout Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DCE1E7] bg-[#141820] px-5 py-3.5 text-white">
            <div className="flex flex-wrap items-center gap-6 text-xs">
              <div>
                <div className="text-[#9AA4B2]">Fabric &amp; Yardage</div>
                <div className="mt-0.5 font-mono font-semibold tabular-nums">
                  {selectedFabric?.name} · {yardage} m × ₹{selectedFabric?.ratePerMeter}
                </div>
              </div>
              <div>
                <div className="text-[#9AA4B2]">Tailor + Extras + GST</div>
                <div className="mt-0.5 font-mono font-semibold tabular-nums">
                  ₹{costing.tailorCost} + ₹{costing.extrasCost} + ₹{costing.gstAmount}
                </div>
              </div>
              <div>
                <div className="text-[#9AA4B2]">Estimated Total</div>
                <div className="mt-0.5 font-mono text-base font-bold text-[#FF7866] tabular-nums">
                  ₹{costing.totalAmount.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleProceed}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E03E2D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#c93424] whitespace-nowrap shrink-0"
            >
              <span>{lang === 'hi' ? 'Next: Naap Do & Order Karo' : 'Next: Enter Naap & Order'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Right: 5-Tab Studio Inspector */}
        <aside className="flex h-[640px] flex-col overflow-hidden rounded-xl border border-[#DCE1E7] bg-white">
          {/* 5-Icon Navigation */}
          <nav className="grid grid-cols-5 gap-1 border-b border-[#DCE1E7] bg-[#F8F9FA] p-2" role="tablist">
            {(
              [
                ['colors', 'Garment', Shirt],
                ['text', 'Text', TypeIcon],
                ['design', 'Design', ImageIcon],
                ['trims', 'Parts/Trims', Sparkles],
                ['edit', 'Edit', Scissors],
              ] as [StudioTab, string, React.ElementType][]
            ).map(([id, label, Icon]) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveTab(id);
                    if (id === 'edit') setEditDot(false);
                  }}
                  className={`relative flex flex-col items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#141820] text-white'
                      : 'text-[#5A6475] hover:bg-[#EEF1F4] hover:text-[#141820]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                  {id === 'edit' && editDot && (
                    <span className="absolute top-1.5 right-2 h-1.5 w-1.5 rounded-full bg-[#E03E2D]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Tab Body */}
          <div className="studio-scroll flex-1 space-y-4 overflow-y-auto p-4 text-xs">
            {/* TAB 1: GARMENT & FABRIC */}
            {activeTab === 'colors' && (
              <>
                <div className="space-y-3 border-b border-[#EEF1F4] pb-4">
                  <h3 className="text-xs font-bold tracking-wide text-[#141820] uppercase">
                    Order Specification &amp; Fabric
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[11px] font-medium text-[#5A6475]">Category</span>
                      <select
                        value={draft.category}
                        onChange={(e) =>
                          onUpdateDraft({ category: e.target.value as GarmentCategory })
                        }
                        className="w-full rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-medium text-[#141820]"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-medium text-[#5A6475]">Garment Type</span>
                      <select
                        value={draft.garmentType}
                        onChange={(e) => {
                          const gt = e.target.value as GarmentType;
                          onUpdateDraft({ garmentType: gt });
                          if (gt === 'Varsity Jacket') switchBaseMode('varsity');
                          else if (baseMode === 'varsity') switchBaseMode('sketch');
                        }}
                        className="w-full rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-medium text-[#141820]"
                      >
                        {GARMENT_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Fabric picker from live Admin stock */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#5A6475]">
                        Select Fabric ({yardage}m needed)
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#141820] tabular-nums">
                        ₹{selectedFabric?.ratePerMeter}/m
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {fabrics.map((fab) => {
                        const isPicked = fab.id === draft.fabricId;
                        return (
                          <button
                            key={fab.id}
                            type="button"
                            onClick={() => {
                              onUpdateDraft({ fabricId: fab.id, primaryColor: fab.colorHex });
                              if (baseMode === 'custom' && cg.base && cg.tintAmt > 0) {
                                applyClothColor(fab.colorHex, cg.tintAmt);
                              }
                            }}
                            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                              isPicked
                                ? 'border-[#E03E2D] bg-[#E03E2D]/5'
                                : 'border-[#DCE1E7] bg-[#F8F9FA] hover:bg-[#EEF1F4]'
                            }`}
                          >
                            <span
                              className="h-4 w-4 shrink-0 rounded border border-black/15"
                              style={{ backgroundColor: fab.colorHex }}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-semibold text-[#141820]">
                                {fab.name}
                              </span>
                              <span className="block font-mono text-[10px] text-[#5A6475] tabular-nums">
                                ₹{fab.ratePerMeter}/m · {fab.stockMeters}m
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {(baseMode === 'sketch' || baseMode === 'custom') && (
                  <div className="space-y-3 border-b border-[#EEF1F4] pb-4">
                    <h3 className="text-xs font-bold tracking-wide text-[#141820] uppercase">
                      Cut, Neckline &amp; Sleeves
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-1">
                        <span className="text-[11px] font-medium text-[#5A6475]">Neckline</span>
                        <select
                          value={draft.neckline}
                          onChange={(e) =>
                            onUpdateDraft({ neckline: e.target.value as NecklineStyle })
                          }
                          className="w-full rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-medium"
                        >
                          {(['V-Neck', 'Round', 'Mandarin Collar', 'Boat Neck'] as NecklineStyle[]).map(
                            (n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            )
                          )}
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] font-medium text-[#5A6475]">Sleeves</span>
                        <select
                          value={draft.sleeveStyle}
                          onChange={(e) =>
                            onUpdateDraft({ sleeveStyle: e.target.value as SleeveStyle })
                          }
                          className="w-full rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-medium"
                        >
                          {(['3/4 Sleeve', 'Full Sleeve', 'Half Sleeve', 'Sleeveless'] as SleeveStyle[]).map(
                            (s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            )
                          )}
                        </select>
                      </label>
                    </div>
                    {baseMode === 'sketch' && (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="space-y-1">
                            <span className="text-[11px] font-medium text-[#5A6475]">Pockets</span>
                            <select
                              value={draft.pocketStyle || 'None'}
                              onChange={(e) =>
                                onUpdateDraft({ pocketStyle: e.target.value as PocketStyle })
                              }
                              className="w-full rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-medium"
                            >
                              {(['None', 'Patch', 'Angled', 'Flap'] as PocketStyle[]).map((pk) => (
                                <option key={pk} value={pk}>
                                  {pk === 'None' ? 'No Pockets (Plain)' : `${pk} Pockets`}
                                </option>
                              ))}
                            </select>
                          </label>
                          {draft.garmentType === 'Top / Shirt' && (
                            <label className="space-y-1">
                              <span className="text-[11px] font-medium text-[#5A6475]">Pocket Position</span>
                              <select
                                value={draft.pocketPosition || 'left-chest'}
                                disabled={!draft.pocketStyle || draft.pocketStyle === 'None'}
                                onChange={(e) =>
                                  onUpdateDraft({ pocketPosition: e.target.value as StudioDesignDraft['pocketPosition'] })
                                }
                                className="w-full rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-medium disabled:opacity-50"
                              >
                                <option value="left-chest">Left chest</option>
                                <option value="right-chest">Right chest</option>
                                <option value="both-chest">Both chest sides</option>
                              </select>
                            </label>
                          )}
                          <label className="space-y-1">
                            <span className="text-[11px] font-medium text-[#5A6475]">Placket / Buttons</span>
                            <select
                              value={draft.placketStyle || 'None'}
                              onChange={(e) =>
                                onUpdateDraft({ placketStyle: e.target.value as PlacketStyle })
                              }
                              className="w-full rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-medium"
                            >
                              {(['None', 'Buttons', 'Piping'] as PlacketStyle[]).map((pl) => (
                                <option key={pl} value={pl}>
                                  {pl === 'None' ? 'Plain Neck' : pl}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#5A6475]">Dye / Cloth Shade</span>
                          <div className="flex items-center gap-2">
                            {['#1F4D32', '#16254A', '#6B1424', '#D9A74A', '#EDEAE0', '#B84A27'].map(
                              (col) => (
                                <button
                                  key={col}
                                  type="button"
                                  onClick={() => onUpdateDraft({ primaryColor: col })}
                                  className={`h-5 w-5 rounded-full border ${
                                    draft.primaryColor === col
                                      ? 'ring-2 ring-[#E03E2D] ring-offset-1'
                                      : 'border-black/20'
                                  }`}
                                  style={{ backgroundColor: col }}
                                />
                              )
                            )}
                            <input
                              type="color"
                              value={draft.primaryColor}
                              onChange={(e) => onUpdateDraft({ primaryColor: e.target.value })}
                              className="h-6 w-7 cursor-pointer rounded border border-[#DCE1E7]"
                            />
                          </div>
                        </div>
                      </>
                    )}
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-[#5A6475]">
                        Tailor Note (Fit / Cut instructions)
                      </span>
                      <input
                        type="text"
                        value={draft.designNotes}
                        onChange={(e) => onUpdateDraft({ designNotes: e.target.value })}
                        placeholder="e.g. Thoda loose fit chahiye around waist"
                        className="w-full rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 text-xs"
                      />
                    </label>
                  </div>
                )}

                {baseMode === 'varsity' && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold tracking-wide text-[#141820] uppercase">
                      Varsity Presets &amp; Colors
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(VARSITY_PRESETS).map(([name, pal]) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setVarsityColors({ ...pal })}
                          className="flex items-center gap-2 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-2 font-semibold hover:border-[#E03E2D]"
                        >
                          <span className="flex overflow-hidden rounded border border-black/20">
                            <i className="block h-3.5 w-2" style={{ backgroundColor: pal.body }} />
                            <i className="block h-3.5 w-2" style={{ backgroundColor: pal.sleeve }} />
                            <i className="block h-3.5 w-2" style={{ backgroundColor: pal.s1 }} />
                          </span>
                          <span className="truncate">{name}</span>
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {VARSITY_COLOR_KEYS.map(([key, label]) => (
                        <label
                          key={key}
                          className="flex items-center justify-between rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5"
                        >
                          <span className="font-medium text-[#141820]">{label}</span>
                          <input
                            type="color"
                            value={varsityColors[key]}
                            onChange={(e) =>
                              setVarsityColors((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            className="h-6 w-7 cursor-pointer rounded border border-[#DCE1E7]"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {baseMode === 'custom' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-bold tracking-wide text-[#141820] uppercase">
                        {draft.baseLookTitle ? `Selected: ${draft.baseLookTitle}` : 'Photo Try-On & Customization'}
                      </h3>
                    </div>

                    {cg.orig && (
                      <>
                        {/* 1. Cloth-Only Color Change */}
                        <div className="space-y-2 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] p-3">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#141820]">Change Outfit Color (Cloth Only)</span>
                            {cg.tintAmt > 0 && (
                              <button
                                type="button"
                                onClick={() => applyClothColor(cg.tint, 0)}
                                className="text-[11px] font-semibold text-[#E03E2D] hover:underline"
                              >
                                Reset Color
                              </button>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {[
                              ['#EDEAE0', 'Cream'],
                              ['#1F4D32', 'Emerald'],
                              ['#16254A', 'Navy'],
                              ['#6B1424', 'Maroon'],
                              ['#B84A27', 'Terracotta'],
                              ['#D9A74A', 'Mustard'],
                              ['#C23B6E', 'Rani Pink'],
                              ['#1D222B', 'Charcoal'],
                            ].map(([col, title]) => (
                              <button
                                key={col}
                                type="button"
                                title={title}
                                onClick={() => applyClothColor(col, cg.tintAmt === 0 ? 85 : cg.tintAmt)}
                                className={`h-6 w-6 rounded-full border ${
                                  cg.tintAmt > 0 && cg.tint.toLowerCase() === col.toLowerCase()
                                    ? 'ring-2 ring-[#E03E2D] ring-offset-1'
                                    : 'border-black/20'
                                }`}
                                style={{ backgroundColor: col }}
                              />
                            ))}
                            <input
                              type="color"
                              title="Pick any color"
                              value={cg.tint}
                              onChange={(e) =>
                                applyClothColor(e.target.value, cg.tintAmt === 0 ? 85 : cg.tintAmt)
                              }
                              className="h-6 w-8 cursor-pointer rounded border border-[#DCE1E7]"
                            />
                          </div>
                          <label className="flex items-center justify-between pt-1">
                            <span className="text-[#5A6475]">Color Strength ({cg.tintAmt}%)</span>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={cg.tintAmt}
                              onChange={(e) => applyClothColor(cg.tint, Number(e.target.value))}
                              className="w-36 accent-[#E03E2D]"
                            />
                          </label>
                        </div>

                        {/* 2. Remove Existing Designs / Pockets -> Plain Cloth */}
                        <div className="space-y-2 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] p-3">
                          <div className="font-bold text-[#141820]">
                            Make Plain / Remove Existing Designs
                          </div>
                          <p className="text-[11px] leading-snug text-[#5A6475]">
                            Keep the exact outfit silhouette while removing prints, pockets, or borders to get plain cloth—or tap only the pocket/neck you want to remove.
                          </p>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              disabled={isPlaining}
                              onClick={handleMakePlainOutfit}
                              className="inline-flex items-center justify-center gap-1 rounded-md bg-[#141820] px-2.5 py-1.5 font-semibold text-white hover:bg-[#E03E2D] disabled:opacity-50"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>{isPlaining ? 'Processing...' : 'Full Cloth Plain'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMoveDress(false);
                                setWandMode((m) => (m === 'plain' ? 'none' : 'plain'));
                              }}
                              className={`inline-flex items-center justify-center gap-1 rounded-md border px-2.5 py-1.5 font-semibold ${
                                wandMode === 'plain'
                                  ? 'border-[#E03E2D] bg-[#E03E2D]/15 text-[#E03E2D]'
                                  : 'border-[#DCE1E7] bg-white text-[#141820]'
                              }`}
                            >
                              <Eraser className="h-3.5 w-3.5" />
                              <span>{wandMode === 'plain' ? 'Erasing Spot...' : 'Erase Pocket Brush'}</span>
                            </button>
                          </div>
                          {wandMode === 'plain' && (
                            <label className="flex items-center justify-between pt-1">
                              <span className="text-[#5A6475]">Brush Size ({spotBrushSize}px)</span>
                              <input
                                type="range"
                                min={10}
                                max={60}
                                value={spotBrushSize}
                                onChange={(e) => setSpotBrushSize(Number(e.target.value))}
                                className="w-36 accent-[#E03E2D]"
                              />
                            </label>
                          )}
                          <button
                            type="button"
                            onClick={() => setActiveTab('trims')}
                            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#E03E2D]/40 bg-white py-1.5 font-semibold text-[#E03E2D] hover:bg-[#E03E2D]/5"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add New Pockets, Necklines &amp; Borders</span>
                          </button>
                        </div>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => cgFileRef.current?.click()}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#E03E2D] bg-[#E03E2D]/5 px-3 py-2 font-semibold text-[#E03E2D] hover:bg-[#E03E2D]/10"
                    >
                      <Upload className="h-4 w-4" />
                      <span>Upload / Replace Garment Photo</span>
                    </button>
                    <label className="flex cursor-pointer items-center gap-2 font-medium text-[#141820]">
                      <input
                        type="checkbox"
                        checked={autoRemoveBg}
                        onChange={(e) => setAutoRemoveBg(e.target.checked)}
                        className="accent-[#E03E2D]"
                      />
                      <span>Auto-remove plain BG &amp; detect cloth</span>
                    </label>

                    {cg.orig && (
                      <div className="space-y-2.5 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] p-3">
                        <label className="flex items-center justify-between gap-2">
                          <span className="font-medium">BG Tolerance ({cg.tol})</span>
                          <input
                            type="range"
                            min={8}
                            max={140}
                            value={cg.tol}
                            onChange={(e) => {
                              const tol = Number(e.target.value);
                              setCg((prev) => ({ ...prev, tol }));
                            }}
                            className="w-36 accent-[#E03E2D]"
                          />
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await rmbg(cg.orig, cg.tol);
                              const [mask, cloth] = await Promise.all([
                                buildMask(r),
                                detectCloth(r, cg.w, cg.h),
                              ]);
                              const src = await tintImg(r, cg.tint, cg.tintAmt / 100, cloth.arr, cloth.w, cloth.h);
                              setCg((prev) => ({
                                ...prev,
                                base: r,
                                src,
                                mask,
                                clothMask: cloth.mask,
                                clothOverlay: cloth.overlay,
                                clothStats: cloth.stats,
                                clothArr: cloth.arr,
                                clothW: cloth.w,
                                clothH: cloth.h,
                              }));
                            }}
                            className="rounded-md border border-[#DCE1E7] bg-white px-2 py-1.5 font-semibold hover:border-[#E03E2D]"
                          >
                            Remove BG
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!cg.base) return;
                              const cloth = await detectCloth(cg.base, cg.w, cg.h);
                              setShowClothOverlay(true);
                              setCg((prev) => ({
                                ...prev,
                                clothMask: cloth.mask,
                                clothOverlay: cloth.overlay,
                                clothStats: cloth.stats,
                                clothArr: cloth.arr,
                                clothW: cloth.w,
                                clothH: cloth.h,
                              }));
                            }}
                            className="rounded-md border border-[#DCE1E7] bg-white px-2 py-1.5 font-semibold hover:border-[#E03E2D]"
                          >
                            Detect Cloth
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!cg.orig) return;
                              const [mask, cloth] = await Promise.all([
                                buildMask(cg.orig),
                                detectCloth(cg.orig, cg.w, cg.h),
                              ]);
                              const src = await tintImg(cg.orig, cg.tint, 0, cloth.arr, cloth.w, cloth.h);
                              setCg((prev) => ({
                                ...prev,
                                base: cg.orig,
                                src,
                                tintAmt: 0,
                                mask,
                                clothMask: cloth.mask,
                                clothOverlay: cloth.overlay,
                                clothStats: cloth.stats,
                                clothArr: cloth.arr,
                                clothW: cloth.w,
                                clothH: cloth.h,
                              }));
                            }}
                            className="rounded-md border border-[#DCE1E7] bg-white px-2 py-1.5 font-semibold hover:border-[#E03E2D]"
                          >
                            Original
                          </button>
                        </div>

                        <label className="flex cursor-pointer items-center gap-2 font-medium">
                          <input
                            type="checkbox"
                            checked={showClothOverlay}
                            onChange={(e) => setShowClothOverlay(e.target.checked)}
                            className="accent-[#E03E2D]"
                          />
                          <span>Highlight detected cloth area</span>
                        </label>

                        <div className="space-y-1.5 border-t border-[#DCE1E7] pt-2">
                          <label className="flex items-center justify-between">
                            <span>Dress Size</span>
                            <input
                              type="range"
                              min={0.2}
                              max={3.2}
                              step={0.02}
                              value={cg.s}
                              onChange={(e) => setCg((p) => ({ ...p, s: Number(e.target.value) }))}
                              className="w-36 accent-[#E03E2D]"
                            />
                          </label>
                          <label className="flex items-center justify-between">
                            <span>Rotate</span>
                            <input
                              type="range"
                              min={-180}
                              max={180}
                              value={cg.r}
                              onChange={(e) => setCg((p) => ({ ...p, r: Number(e.target.value) }))}
                              className="w-36 accent-[#E03E2D]"
                            />
                          </label>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setCg((p) => ({ ...p, f: p.f * -1 }))}
                              className="flex-1 rounded-md border border-[#DCE1E7] bg-white py-1.5 font-semibold"
                            >
                              Flip H
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setCg((p) => ({ ...p, x: 300, y: 250, s: 1, r: 0, f: 1 }))
                              }
                              className="flex-1 rounded-md border border-[#DCE1E7] bg-white py-1.5 font-semibold"
                            >
                              Center / Fit
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* TAB 2: TEXT */}
            {activeTab === 'text' && (
              <div className="space-y-4">
                {baseMode === 'varsity' && (
                  <div className="space-y-2.5 border-b border-[#EEF1F4] pb-4">
                    <h3 className="text-xs font-bold tracking-wide text-[#141820] uppercase">
                      Chest Embroidery
                    </h3>
                    {(
                      [
                        ['mono', 'Monogram', 3],
                        ['l1', 'Line 1', 14],
                        ['l2', 'Line 2', 14],
                        ['l3', 'Line 3', 14],
                      ] as const
                    ).map(([k, label, maxLen]) => (
                      <label key={k} className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#5A6475]">{label}</span>
                        <input
                          type="text"
                          maxLength={maxLen}
                          value={embroidery[k]}
                          onChange={(e) =>
                            setEmbroidery((prev) => ({ ...prev, [k]: e.target.value }))
                          }
                          className="w-44 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-medium"
                        />
                      </label>
                    ))}
                    <label className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#5A6475]">Font</span>
                      <select
                        value={embroidery.font}
                        onChange={(e) =>
                          setEmbroidery((prev) => ({ ...prev, font: e.target.value }))
                        }
                        className="w-44 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-medium"
                      >
                        <option value="Georgia,serif">Georgia</option>
                        <option value="'Trebuchet MS',sans-serif">Trebuchet</option>
                        <option value="'Arial Black',Arial,sans-serif">Arial Black</option>
                        <option value="'Courier New',monospace">Courier</option>
                      </select>
                    </label>
                  </div>
                )}

                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold tracking-wide text-[#141820] uppercase">
                    Add Text Layer on Garment
                  </h3>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newText}
                      onChange={(e) => setNewText(e.target.value)}
                      className="flex-1 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-medium"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        addItem({
                          t: 'txt',
                          v: newText || 'Text',
                          c: baseMode === 'varsity' ? varsityColors.text : '#141820',
                          font: embroidery.font,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#141820] px-3 py-1.5 font-semibold text-white hover:bg-[#E03E2D]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: DESIGN & STICKERS */}
            {activeTab === 'design' && (
              <div className="space-y-4">
                <div className="space-y-2.5 border-b border-[#EEF1F4] pb-4">
                  <h3 className="text-xs font-bold tracking-wide text-[#141820] uppercase">
                    Auto-Fit Fabric / Print / Top / Gala
                  </h3>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[#5A6475]">Fit Mode</span>
                    <select
                      value={uploadZone}
                      onChange={(e) => setUploadZone(e.target.value)}
                      className="w-full rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1.5 font-medium"
                    >
                      <option value="auto-fabric">Auto-Fit: All-Over Fabric / Print</option>
                      <option value="auto-top">Auto-Fit: Top / Kurti / Shirt</option>
                      <option value="auto-dress">Auto-Fit: Full Dress / Outfit</option>
                      <option value="auto-neck">Auto-Fit: Neckline / Gala</option>
                      <option value="auto-hem">Auto-Fit: Bottom Border / Hem</option>
                      <option value="front">Manual: Front Center</option>
                      <option value="lch">Manual: Chest Left</option>
                      <option value="rch">Manual: Chest Right</option>
                      <option value="lsl">Manual: Left Sleeve</option>
                      <option value="rsl">Manual: Right Sleeve</option>
                      <option value="bsl">Manual: Both Sleeves</option>
                      <option value="free">Anywhere (Free)</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => designFileRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#E03E2D] px-3 py-2 font-semibold text-white hover:bg-[#c93424]"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Upload Fabric / Print / Design</span>
                  </button>
                  <label className="flex cursor-pointer items-center gap-2 font-medium text-[#5A6475]">
                    <input
                      type="checkbox"
                      checked={autoRemoveBg}
                      onChange={(e) => setAutoRemoveBg(e.target.checked)}
                      className="accent-[#E03E2D]"
                    />
                    <span>Auto-remove plain background &amp; trim</span>
                  </label>
                </div>

                <div className="space-y-2 border-b border-[#EEF1F4] pb-4">
                  <h3 className="text-xs font-bold tracking-wide text-[#141820] uppercase">
                    Stickers &amp; Patches
                  </h3>
                  <div className="grid grid-cols-6 gap-1.5">
                    {Object.entries(ACC_STICKERS).map(([key, pathHtml]) => (
                      <button
                        key={key}
                        type="button"
                        title={key}
                        onClick={() =>
                          addItem({
                            t: 'acc',
                            k: key,
                            c: baseMode === 'varsity' ? varsityColors.s1 : '#E03E2D',
                          })
                        }
                        className="flex h-10 items-center justify-center rounded-lg border border-[#DCE1E7] bg-[#141820] p-1.5 hover:border-[#E03E2D]"
                      >
                        <svg
                          viewBox="-32 -32 64 64"
                          className="h-full w-full fill-[#dce1e7] stroke-[#dce1e7]"
                          dangerouslySetInnerHTML={{ __html: pathHtml }}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold tracking-wide text-[#141820] uppercase">
                      Added Layers ({items.length})
                    </h3>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={!items.length}
                        onClick={toggleLockAll}
                        className="rounded border border-[#DCE1E7] px-2 py-0.5 text-[11px] font-semibold disabled:opacity-40"
                      >
                        {items.length && items.every((i) => i.locked) ? 'Unlock All' : 'Lock All'}
                      </button>
                      <button
                        type="button"
                        disabled={!items.some((i) => !i.locked)}
                        onClick={() => {
                          setItems((prev) => prev.filter((i) => i.locked));
                          setSelId(null);
                        }}
                        className="rounded border border-[#DCE1E7] px-2 py-0.5 text-[11px] font-semibold text-[#E03E2D] disabled:opacity-40"
                      >
                        Clear Unlocked
                      </button>
                    </div>
                  </div>
                  {items.length === 0 ? (
                    <p className="text-[#5A6475]">No designs or stickers added yet.</p>
                  ) : (
                    <div className="space-y-1">
                      {items.map((o) => {
                        const label =
                          o.t === 'img'
                            ? 'Uploaded Design'
                            : o.t === 'txt'
                              ? `Text: ${o.v}`
                              : o.t === 'trim'
                                ? `Trim: ${o.label || o.kind}`
                                : o.t === 'part'
                                  ? `Part: ${o.label || o.partId}`
                                  : `Patch: ${o.k}`;
                        return (
                          <div
                            key={o.id}
                            className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${
                              o.id === selId
                                ? 'border-[#E03E2D] bg-[#E03E2D]/5'
                                : 'border-[#DCE1E7] bg-[#F8F9FA]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelId(o.id);
                                setActiveTab('edit');
                              }}
                              className="truncate text-left font-semibold text-[#141820]"
                            >
                              {o.locked ? 'Locked · ' : ''}
                              {label}
                            </button>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => toggleItemLock(o)}
                                className="rounded p-1 hover:bg-white"
                                title={o.locked ? 'Unlock' : 'Lock to garment'}
                              >
                                {o.locked ? (
                                  <Lock className="h-3.5 w-3.5 text-[#E03E2D]" />
                                ) : (
                                  <Unlock className="h-3.5 w-3.5 text-[#5A6475]" />
                                )}
                              </button>
                              {!o.locked && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setItems((prev) => prev.filter((i) => i.id !== o.id));
                                    if (selId === o.id) setSelId(null);
                                  }}
                                  className="rounded p-1 text-[#5A6475] hover:bg-white hover:text-[#E03E2D]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: GARMENT PARTS (POCKETS / NECKS / CUFFS) & INDIAN TRIMS */}
            {activeTab === 'trims' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-[#EEF1F4] pb-3">
                  <label className="flex items-center gap-2 font-bold tracking-wide text-[#141820] uppercase">
                    <span>Part / Trim</span>
                    <input
                      type="color"
                      value={trimColor}
                      onChange={(e) => setTrimColor(e.target.value)}
                      className="h-7 w-9 cursor-pointer rounded border border-[#DCE1E7]"
                    />
                  </label>
                  <label className="flex items-center gap-2 font-bold tracking-wide text-[#141820] uppercase">
                    <span>Accent</span>
                    <input
                      type="color"
                      value={partAccentColor}
                      onChange={(e) => setPartAccentColor(e.target.value)}
                      className="h-7 w-9 cursor-pointer rounded border border-[#DCE1E7]"
                    />
                  </label>
                </div>

                {/* Add Pockets, Necklines & Cuffs directly onto ANY garment */}
                <div className="space-y-2.5 border-b border-[#EEF1F4] pb-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold tracking-wide text-[#141820] uppercase">
                      Add Pockets, Necklines &amp; Cuffs
                    </h3>
                    <button
                      type="button"
                      onClick={handleMakePlainOutfit}
                      className="text-[11px] font-semibold text-[#E03E2D] hover:underline"
                    >
                      Make Plain
                    </button>
                  </div>
                  {(
                    [
                      ['pocket', 'Pockets'],
                      ['neck', 'Necklines & Collars'],
                      ['cuff', 'Buttons, Cuffs & Hem'],
                    ] as const
                  ).map(([catKey, catTitle]) => (
                    <div key={catKey} className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-[#5A6475]">{catTitle}</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {GARMENT_PARTS.filter((p) => p.category === catKey).map((part) => (
                          <button
                            key={part.id}
                            type="button"
                            onClick={() => addGarmentPart(part)}
                            className="flex items-center gap-2 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2 py-1.5 text-left text-[11px] font-semibold text-[#141820] hover:border-[#E03E2D] hover:bg-[#E03E2D]/5"
                          >
                            <svg
                              viewBox="-110 -50 220 100"
                              className="h-6 w-9 shrink-0 rounded bg-white p-0.5 border border-[#EEF1F4]"
                              dangerouslySetInnerHTML={{
                                __html: partSvg(part.id, trimColor, partAccentColor),
                              }}
                            />
                            <span className="truncate">{part.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 border-b border-[#EEF1F4] pb-4">
                  <h3 className="text-xs font-bold tracking-wide text-[#141820] uppercase">
                    Garment Accessory Zones
                  </h3>
                  <div className="space-y-1.5">
                    {Object.entries(ZN).map(([zKey, [zTitle, opts]]) => (
                      <div key={zKey} className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#5A6475]">
                          {zTitle.replace(' Accessories', '')}
                        </span>
                        <select
                          value={zoneSelections[zKey] || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setZoneSelections((prev) => ({ ...prev, [zKey]: val }));
                            if (baseMode !== 'varsity' || zKey === 'other') {
                              if (val) addCustomTrim(zKey, val, kindOf(val), val);
                              return;
                            }
                            setPlacedVarsityTrims((prev) => {
                              const filtered = prev.filter((p) => !(p.zone === zKey && p.zsel));
                              return val
                                ? [...filtered, { zone: zKey, label: val, kind: kindOf(val), zsel: 1 }]
                                : filtered;
                            });
                          }}
                          aria-label={`${zTitle.replace(' Accessories', '')} accessory`}
                          className="studio-select w-44 cursor-pointer rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-2 py-1.5 font-medium"
                        >
                          <option value="">None</option>
                          {opts.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-bold tracking-wide text-[#141820] uppercase">
                    Indian Craft Work Types (12 Styles)
                  </h3>
                  <div className="space-y-2">
                    {WORK_CARDS.map(([title, opts]) => {
                      const state = cardVariants[title] || { opt: opts[0], zone: 'neck' };
                      return (
                        <div
                          key={title}
                          className="rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] p-2.5"
                        >
                          <div className="mb-1.5 font-semibold text-[#141820]">{title}</div>
                          <div className="flex items-center gap-1.5">
                            <select
                              value={state.opt}
                              onChange={(e) =>
                                setCardVariants((prev) => {
                                  const current = prev[title] || { opt: opts[0], zone: 'neck' };
                                  return { ...prev, [title]: { ...current, opt: e.target.value } };
                                })
                              }
                              aria-label={`${title} craft type`}
                              className="studio-select min-w-0 flex-1 cursor-pointer rounded border border-[#DCE1E7] bg-white px-2 py-1.5 text-[11px]"
                            >
                              {opts.map((o) => (
                                <option key={o} value={o}>
                                  {o}
                                </option>
                              ))}
                            </select>
                            <select
                              value={state.zone}
                              onChange={(e) =>
                                setCardVariants((prev) => {
                                  const current = prev[title] || { opt: opts[0], zone: 'neck' };
                                  return { ...prev, [title]: { ...current, zone: e.target.value } };
                                })
                              }
                              aria-label={`${title} placement`}
                              className="studio-select min-w-0 flex-1 cursor-pointer rounded border border-[#DCE1E7] bg-white px-2 py-1.5 text-[11px]"
                            >
                              {['neck', 'sleeve', 'front', 'waist', 'bottom', 'dupatta', 'other'].map(
                                (z) => (
                                  <option key={z} value={z}>
                                    {z === 'other'
                                      ? 'Free (Drag)'
                                      : ZN[z][0].replace(' Accessories', '').replace(' Design', '')}
                                  </option>
                                )
                              )}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                const lbl = `${title} - ${state.opt}`;
                                const k = kindOf(`${title} ${state.opt}`);
                                if (baseMode !== 'varsity' || state.zone === 'other') {
                                  addCustomTrim(state.zone, lbl, k, state.opt);
                                } else {
                                  setPlacedVarsityTrims((prev) => [
                                    ...prev,
                                    { zone: state.zone, label: lbl, kind: k },
                                  ]);
                                }
                              }}
                              className="rounded bg-[#141820] p-1.5 text-white hover:bg-[#E03E2D]"
                              title="Add trim"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: EDIT SELECTED ITEM */}
            {activeTab === 'edit' && (
              <>
                {!selItem ? (
                  <div className="rounded-xl border border-dashed border-[#DCE1E7] bg-[#F8F9FA] p-5 text-center">
                    <p className="font-medium text-[#141820]">No Layer Selected</p>
                    <p className="mt-1 text-[#5A6475]">
                      Click any uploaded print, sticker, text, or trim on the garment canvas to resize, auto-fit, crop to shape, or blend.
                    </p>
                    <div className="mt-4 flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab('design')}
                        className="rounded-lg bg-[#141820] px-3 py-1.5 font-semibold text-white"
                      >
                        Upload Design
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('trims')}
                        className="rounded-lg border border-[#DCE1E7] bg-white px-3 py-1.5 font-semibold"
                      >
                        Add Trims
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {selItem.locked && (
                      <div className="flex items-center justify-between rounded-lg border border-[#E03E2D] bg-[#E03E2D]/10 px-3 py-2 font-semibold text-[#141820]">
                        <span>Locked onto garment</span>
                        <button
                          type="button"
                          onClick={() => toggleItemLock(selItem)}
                          className="rounded bg-[#141820] px-2.5 py-1 text-[11px] text-white"
                        >
                          Unlock
                        </button>
                      </div>
                    )}

                    {/* Quick Transform Buttons */}
                    <div className="grid grid-cols-6 gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleItemLock(selItem)}
                        className={`flex flex-col items-center justify-center gap-0.5 rounded-lg border py-1.5 text-[10px] font-semibold ${
                          selItem.locked
                            ? 'border-[#E03E2D] bg-[#E03E2D]/15 text-[#E03E2D]'
                            : 'border-[#DCE1E7] bg-[#F8F9FA]'
                        }`}
                      >
                        {selItem.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                        <span>{selItem.locked ? 'Unlock' : 'Lock'}</span>
                      </button>
                      {selItem.t === 'img' && (
                        <button
                          type="button"
                          disabled={selItem.locked}
                          onClick={() => {
                            setCropMode((p) => !p);
                            setPolyDraw(false);
                          }}
                          className={`flex flex-col items-center justify-center gap-0.5 rounded-lg border py-1.5 text-[10px] font-semibold disabled:opacity-40 ${
                            cropMode
                              ? 'border-[#E03E2D] bg-[#E03E2D]/15 text-[#E03E2D]'
                              : 'border-[#DCE1E7] bg-[#F8F9FA]'
                          }`}
                        >
                          <Crop className="h-3.5 w-3.5" />
                          <span>Crop</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={selItem.locked}
                        onClick={() => updateSelected({ s: Math.min(8, selItem.s * 1.15) })}
                        className="flex flex-col items-center justify-center gap-0.5 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] py-1.5 text-[10px] font-semibold disabled:opacity-40"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                        <span>Size+</span>
                      </button>
                      <button
                        type="button"
                        disabled={selItem.locked}
                        onClick={() => updateSelected({ s: Math.max(0.1, selItem.s / 1.15) })}
                        className="flex flex-col items-center justify-center gap-0.5 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] py-1.5 text-[10px] font-semibold disabled:opacity-40"
                      >
                        <ZoomOut className="h-3.5 w-3.5" />
                        <span>Size-</span>
                      </button>
                      <button
                        type="button"
                        disabled={selItem.locked}
                        onClick={() => updateSelected({ r: nr(selItem.r - 90) })}
                        className="flex flex-col items-center justify-center gap-0.5 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] py-1.5 text-[10px] font-semibold disabled:opacity-40"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>90° L</span>
                      </button>
                      <button
                        type="button"
                        disabled={selItem.locked}
                        onClick={() => updateSelected({ r: nr(selItem.r + 90) })}
                        className="flex flex-col items-center justify-center gap-0.5 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] py-1.5 text-[10px] font-semibold disabled:opacity-40"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                        <span>90° R</span>
                      </button>
                      <button
                        type="button"
                        disabled={selItem.locked}
                        onClick={() => updateSelected({ f: selItem.f * -1 })}
                        className="flex flex-col items-center justify-center gap-0.5 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] py-1.5 text-[10px] font-semibold disabled:opacity-40"
                      >
                        <FlipHorizontal2 className="h-3.5 w-3.5" />
                        <span>Flip H</span>
                      </button>
                      <button
                        type="button"
                        disabled={selItem.locked}
                        onClick={() => updateSelected({ fv: -(selItem.fv || 1) })}
                        className="flex flex-col items-center justify-center gap-0.5 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] py-1.5 text-[10px] font-semibold disabled:opacity-40"
                      >
                        <FlipVertical2 className="h-3.5 w-3.5" />
                        <span>Flip V</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const base = selItem.pinned ? cgToWorld(selItem) : { ...selItem };
                          addItem({ ...base, id: undefined, locked: false, pinned: false, x: base.x + 20, y: base.y + 20 });
                        }}
                        className="flex flex-col items-center justify-center gap-0.5 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] py-1.5 text-[10px] font-semibold"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </button>
                      <button
                        type="button"
                        disabled={selItem.locked}
                        onClick={() => {
                          setItems((prev) => prev.filter((i) => i.id !== selItem.id));
                          setSelId(null);
                          setCropMode(false);
                        }}
                        className="flex flex-col items-center justify-center gap-0.5 rounded-lg border border-[#E03E2D]/40 bg-[#E03E2D]/10 py-1.5 text-[10px] font-semibold text-[#E03E2D] disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>

                    {/* Style & Blend */}
                    <div className="space-y-2 border-t border-[#EEF1F4] pt-3">
                      {selItem.t !== 'img' && (
                        <label className="flex items-center justify-between">
                          <span className="font-medium text-[#5A6475]">Color</span>
                          <input
                            type="color"
                            disabled={selItem.locked}
                            value={selItem.c || '#141820'}
                            onChange={(e) => updateSelected({ c: e.target.value })}
                            className="h-6 w-8 rounded border border-[#DCE1E7]"
                          />
                        </label>
                      )}
                      {selItem.t === 'part' && (
                        <label className="flex items-center justify-between">
                          <span className="font-medium text-[#5A6475]">Piping / Button Accent</span>
                          <input
                            type="color"
                            disabled={selItem.locked}
                            value={selItem.partAccent || '#e3b23c'}
                            onChange={(e) => updateSelected({ partAccent: e.target.value })}
                            className="h-6 w-8 rounded border border-[#DCE1E7]"
                          />
                        </label>
                      )}
                      {selItem.t === 'txt' && (
                        <label className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#5A6475]">Text</span>
                          <input
                            type="text"
                            disabled={selItem.locked}
                            value={selItem.v || ''}
                            onChange={(e) => updateSelected({ v: e.target.value })}
                            className="w-44 rounded border border-[#DCE1E7] bg-[#F8F9FA] px-2 py-1"
                          />
                        </label>
                      )}
                      {selItem.t === 'img' && (
                        <label className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#5A6475]">Fabric Blend</span>
                          <select
                            disabled={selItem.locked}
                            value={selItem.blend || 'normal'}
                            onChange={(e) =>
                              updateSelected({ blend: e.target.value as BlendModeId })
                            }
                            className="w-44 rounded border border-[#DCE1E7] bg-[#F8F9FA] px-2 py-1 font-medium"
                          >
                            <option value="normal">Normal (Solid)</option>
                            <option value="multiply">Wear on Cloth (Multiply)</option>
                            <option value="soft-light">Soft Blend</option>
                            <option value="screen">Dark Cloth Glow (Screen)</option>
                            <option value="overlay">Rich Contrast (Overlay)</option>
                          </select>
                        </label>
                      )}
                      <label className="flex items-center justify-between">
                        <span className="font-medium text-[#5A6475]">Size</span>
                        <input
                          type="range"
                          disabled={selItem.locked}
                          min={0.1}
                          max={8}
                          step={0.05}
                          value={selItem.s}
                          onChange={(e) => updateSelected({ s: Number(e.target.value) })}
                          className="w-40 accent-[#E03E2D]"
                        />
                      </label>
                      <label className="flex items-center justify-between">
                        <span className="font-medium text-[#5A6475]">Rotate</span>
                        <input
                          type="range"
                          disabled={selItem.locked}
                          min={-180}
                          max={180}
                          value={selItem.r}
                          onChange={(e) => updateSelected({ r: Number(e.target.value) })}
                          className="w-40 accent-[#E03E2D]"
                        />
                      </label>
                      <label className="flex items-center justify-between">
                        <span className="font-medium text-[#5A6475]">Opacity</span>
                        <input
                          type="range"
                          disabled={selItem.locked}
                          min={0.1}
                          max={1}
                          step={0.05}
                          value={selItem.o}
                          onChange={(e) => updateSelected({ o: Number(e.target.value) })}
                          className="w-40 accent-[#E03E2D]"
                        />
                      </label>
                    </div>

                    {/* Trim Sliders */}
                    {selItem.t === 'trim' && (
                      <div className="space-y-2 border-t border-[#EEF1F4] pt-3">
                        <label className="flex items-center justify-between">
                          <span className="font-medium text-[#5A6475]">Length</span>
                          <input
                            type="range"
                            disabled={selItem.locked}
                            min={40}
                            max={340}
                            value={selItem.len || 120}
                            onChange={(e) => updateSelected({ len: Number(e.target.value) })}
                            className="w-40 accent-[#E03E2D]"
                          />
                        </label>
                        <label className="flex items-center justify-between">
                          <span className="font-medium text-[#5A6475]">Neck Curve</span>
                          <input
                            type="range"
                            disabled={selItem.locked}
                            min={-100}
                            max={120}
                            value={selItem.bend || 0}
                            onChange={(e) => updateSelected({ bend: Number(e.target.value) })}
                            className="w-40 accent-[#E03E2D]"
                          />
                        </label>
                        {selItem.kind !== 'line' && (
                          <label className="flex items-center justify-between">
                            <span className="font-medium text-[#5A6475]">Motif Count</span>
                            <input
                              type="range"
                              disabled={selItem.locked}
                              min={3}
                              max={24}
                              value={selItem.cnt || 9}
                              onChange={(e) => updateSelected({ cnt: Number(e.target.value) })}
                              className="w-40 accent-[#E03E2D]"
                            />
                          </label>
                        )}
                      </div>
                    )}

                    {/* Auto-Fit, Crop-to-Shape & Masking */}
                    {selItem.t === 'img' && (
                      <div className="space-y-3 border-t border-[#EEF1F4] pt-3">
                        <div className="font-bold tracking-wide text-[#141820] uppercase">
                          Auto-Fit &amp; Crop to Shape
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {(
                            [
                              ['auto-fabric', 'Fabric'],
                              ['auto-top', 'Top'],
                              ['auto-neck', 'Neck'],
                              ['auto-hem', 'Hem'],
                            ] as const
                          ).map(([fitKey, label]) => (
                            <button
                              key={fitKey}
                              type="button"
                              disabled={selItem.locked}
                              onClick={() => {
                                const fitted = computeAutoFit(selItem, fitKey);
                                setItems((prev) =>
                                  prev.map((it) => (it.id === selItem.id ? fitted : it))
                                );
                              }}
                              className="rounded-md border border-[#E03E2D]/35 bg-[#E03E2D]/10 py-1.5 text-[11px] font-semibold text-[#141820] hover:bg-[#E03E2D]/20 disabled:opacity-40"
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-6 gap-1">
                          {CSHAPES.map((sh) => (
                            <button
                              key={sh.id}
                              type="button"
                              disabled={selItem.locked}
                              onClick={() => {
                                setCropMode(true);
                                setPolyDraw(sh.id === 'poly');
                                updateSelected({
                                  shape: sh.id,
                                  cadj: sh.adj ?? selItem.cadj ?? 22,
                                  poly: sh.id === 'poly' ? [] : selItem.poly,
                                });
                              }}
                              className={`flex flex-col items-center justify-center rounded border py-1 text-[9px] font-semibold disabled:opacity-40 ${
                                (selItem.shape || 'rect') === sh.id
                                  ? 'border-[#E03E2D] bg-[#E03E2D]/10 text-[#E03E2D]'
                                  : 'border-[#DCE1E7] bg-[#F8F9FA] text-[#141820]'
                              }`}
                            >
                              <svg
                                viewBox="0 0 24 24"
                                className="h-4 w-4"
                                dangerouslySetInnerHTML={{ __html: sh.ic }}
                              />
                              <span>{sh.name}</span>
                            </button>
                          ))}
                        </div>

                        {selItem.shape === 'poly' && polyDraw && !selItem.locked && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateSelected({ poly: (selItem.poly || []).slice(0, -1) })
                              }
                              className="flex-1 rounded border border-[#DCE1E7] py-1 font-semibold"
                            >
                              Undo Point
                            </button>
                            <button
                              type="button"
                              onClick={() => setPolyDraw(false)}
                              className="flex-1 rounded bg-[#E03E2D] py-1 font-semibold text-white"
                            >
                              <Check className="mr-1 inline h-3 w-3" />
                              Finish Cutout
                            </button>
                          </div>
                        )}

                        <label className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#5A6475]">Clip To</span>
                          <select
                            disabled={selItem.locked}
                            value={selItem.clip ? (selItem.clip === 'cloth' ? 'cloth' : 'body') : ''}
                            onChange={(e) => {
                              const v = e.target.value;
                              updateSelected({
                                clip: !v
                                  ? null
                                  : v === 'cloth'
                                    ? baseMode === 'custom'
                                      ? 'cloth'
                                      : 'body'
                                    : baseMode === 'custom'
                                      ? 'custom'
                                      : 'body',
                              });
                            }}
                            className="w-44 rounded border border-[#DCE1E7] bg-[#F8F9FA] px-2 py-1 font-medium"
                          >
                            <option value="">None (Free)</option>
                            <option value="cloth">Detected Cloth Only (Smart)</option>
                            <option value="body">Full Garment Silhouette</option>
                          </select>
                        </label>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={selItem.locked}
                            onClick={async () => {
                              const r = await rmbg(selItem.orig || selItem.src || '', selItem.tol || 40);
                              updateSelected({ src: r });
                            }}
                            className="flex-1 rounded-md border border-[#DCE1E7] bg-[#F8F9FA] py-1.5 font-semibold"
                          >
                            Remove BG
                          </button>
                          <button
                            type="button"
                            disabled={selItem.locked}
                            onClick={() =>
                              updateSelected({
                                cl: 0,
                                cr: 0,
                                ct: 0,
                                cb: 0,
                                shape: 'rect',
                                poly: null,
                                src: selItem.orig || selItem.src,
                              })
                            }
                            className="flex-1 rounded-md border border-[#DCE1E7] bg-[#F8F9FA] py-1.5 font-semibold"
                          >
                            Reset Crop / Orig
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
};
