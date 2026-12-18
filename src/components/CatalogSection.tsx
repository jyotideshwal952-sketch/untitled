import React, { useState } from 'react';
import { ArrowRight, Ruler, Scissors, Sparkles, Truck } from 'lucide-react';
import { CATEGORIES } from '../data/erpSeed';
import {
  FabricItem,
  GarmentCategory,
  GarmentType,
  LanguageMode,
  NecklineStyle,
  SilhouetteStyle,
  SleeveStyle,
  StudioDesignDraft,
} from '../types/erp';

interface CatalogSectionProps {
  fabrics: FabricItem[];
  lang: LanguageMode;
  onStartDesign: (preset: Partial<StudioDesignDraft>) => void;
  onOpenStudio: () => void;
  onOpenNaap: () => void;
}

const FEATURED_LOOKS: {
  id: string;
  title: string;
  category: GarmentCategory;
  garmentType: GarmentType;
  silhouette: SilhouetteStyle;
  neckline: NecklineStyle;
  sleeveStyle: SleeveStyle;
  primaryColor: string;
  fabricId: string;
  subtitle: string;
  startingPrice: number;
  image: string;
}[] = [
  {
    id: 'look-kurti',
    title: 'Tailored Cotton & Terracotta Kurti',
    category: 'Women',
    garmentType: 'Kurta / Kurti',
    silhouette: 'A-Line',
    neckline: 'Round',
    sleeveStyle: '3/4 Sleeve',
    primaryColor: '#EDEAE0',
    fabricId: 'fab-cotton',
    subtitle: 'Round Placket · 3/4 Sleeve · 2.5 m yardage',
    startingPrice: 840,
    image: '/src/assets/images/category_womens_kurti_1797254717262.jpg',
  },
  {
    id: 'look-varsity',
    title: 'Bespoke Melton Varsity & Kurta',
    category: 'Men',
    garmentType: 'Varsity Jacket',
    silhouette: 'Tailored Fit',
    neckline: 'Ribbed Varsity',
    sleeveStyle: 'Full Sleeve',
    primaryColor: '#16254A',
    fabricId: 'fab-melton',
    subtitle: 'Ribbed Varsity · Full Sleeve · Custom Monogram',
    startingPrice: 1728,
    image: '/src/assets/images/category_mens_tailored_1797254720425.jpg',
  },
  {
    id: 'look-swatches',
    title: 'Handpicked Swatches & Zari Borders',
    category: 'Women',
    garmentType: 'Dress',
    silhouette: 'Anarkali',
    neckline: 'Round',
    sleeveStyle: 'Full Sleeve',
    primaryColor: '#C4BBA8',
    fabricId: 'fab-linen',
    subtitle: 'Belgian Linen · Silk · Gota Patti Trims',
    startingPrice: 1710,
    image: '/src/assets/images/fabric_swatch_collection_1797254719253.jpg',
  },
];

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  fabrics,
  lang,
  onStartDesign,
  onOpenStudio,
  onOpenNaap,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | GarmentCategory>('All');
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const filteredLooks =
    selectedCategory === 'All'
      ? FEATURED_LOOKS
      : FEATURED_LOOKS.filter((l) => l.category === selectedCategory);

  return (
    <div className="mx-auto max-w-[1440px] space-y-12 px-4 py-8 sm:px-6 lg:py-10">
      {/* Split Hero */}
      <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-2xl border border-[#DCE1E7] bg-white p-8 lg:col-span-6 lg:p-10">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#E03E2D] uppercase">
              {lang === 'hi'
                ? 'Custom Clothing · App aur Website'
                : 'Made-to-Measure Tailoring & ERP'}
            </p>
            <h1 className="font-display mt-3 text-4xl leading-[1.12] font-semibold text-[#141820] sm:text-5xl">
              {lang === 'hi'
                ? 'Aapke naap ka kapda, ghar baithe.'
                : 'Bespoke garments, from fabric swatch to doorstep.'}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#5A6475]">
              {lang === 'hi'
                ? 'Fabric aur design chuno, 12-point naap do, apni photo pe try karke dekho. Master tailor banayega aur ghar tak delivery milegi.'
                : 'Pick your fabric by the meter, customize silhouettes and Indian trims or preview on your own photo, submit your 12-point measurements, and track stitching live.'}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenStudio}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E03E2D] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#c93424] whitespace-nowrap shrink-0"
            >
              <span>{lang === 'hi' ? 'Design Studio Kholo' : 'Open Design Studio'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenNaap}
              className="inline-flex items-center gap-2 rounded-lg border border-[#DCE1E7] bg-[#F8F9FA] px-5 py-3 text-sm font-semibold text-[#141820] transition-colors hover:bg-[#EEF1F4] whitespace-nowrap shrink-0"
            >
              <Ruler className="h-4 w-4 text-[#5A6475]" />
              <span>{lang === 'hi' ? 'Apna Naap Save Karo' : 'Saved Body Naap'}</span>
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#DCE1E7] bg-[#EEF1F4] lg:col-span-6">
          {!imgErrors.hero ? (
            <img
              src="/src/assets/images/hero_atelier_tailoring_1797254717530.jpg"
              alt="Tailoring atelier with bespoke jackets, linen fabric swatches, and brass shears"
              referrerPolicy="no-referrer"
              onError={() => setImgErrors((p) => ({ ...p, hero: true }))}
              className="h-72 w-full object-cover lg:h-full"
            />
          ) : (
            <div className="flex h-72 w-full items-center justify-center bg-[#EEF1F4] lg:h-full">
              <Scissors className="h-12 w-12 text-[#5A6475]" />
            </div>
          )}
        </div>
      </section>

      {/* 4-Step Workflow Strip */}
      <section className="grid grid-cols-1 gap-4 border-y border-[#DCE1E7] py-6 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            step: '01. Select Fabric',
            desc: 'Live wholesale meterage, quality grades (A+/A/B+), or ₹49 home swatch.',
            Icon: Sparkles,
          },
          {
            step: '02. Design & Photo Try-On',
            desc: 'Customize silhouettes, upload your photo, auto-fit prints, & add gota/zari trims.',
            Icon: Scissors,
          },
          {
            step: '03. 12-Point Naap',
            desc: 'Inch/CM measurements with Slim, Regular, or Loose ease & home visit option.',
            Icon: Ruler,
          },
          {
            step: '04. Tailor & Delivery',
            desc: 'Transparent GST bill, verified master tailors, live tracking & free alteration.',
            Icon: Truck,
          },
        ].map(({ step, desc, Icon }) => (
          <div key={step} className="flex items-start gap-3 px-2">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE1E7] bg-white text-[#141820]">
              <Icon className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#141820]">{step}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#5A6475]">{desc}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Category Filter & Featured Looks */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#5A6475]">
              6 Categories · Women / Men / Girls / Boys / Juniors / Accessories
            </p>
            <h2 className="font-display mt-1 text-2xl font-semibold text-[#141820] sm:text-3xl">
              {lang === 'hi' ? 'Category chuno, design banao' : 'Start from a Signature Silhouette'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#DCE1E7] bg-[#EEF1F4] p-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === 'All'
                  ? 'bg-white text-[#141820] shadow-xs'
                  : 'text-[#5A6475] hover:text-[#141820]'
              }`}
            >
              All Categories
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCategory(c.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === c.id
                    ? 'bg-white text-[#141820] shadow-xs'
                    : 'text-[#5A6475] hover:text-[#141820]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Quick Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() =>
                onStartDesign({
                  category: cat.id,
                  garmentType:
                    cat.id === 'Men'
                      ? 'Top / Shirt'
                      : cat.id === 'Accessories'
                        ? 'Tie & Belt'
                        : 'Kurta / Kurti',
                  baseImageUrl: '',
                  baseLookTitle: '',
                })
              }
              className="group rounded-xl border border-[#DCE1E7] bg-white p-4 text-left transition-transform hover:-translate-y-0.5 hover:border-[#141820]"
            >
              <div className="text-sm font-semibold text-[#141820] group-hover:text-[#E03E2D]">
                {lang === 'hi' ? cat.labelHi : cat.label}
              </div>
              <div className="mt-1 text-xs text-[#5A6475]">{cat.sampleTypes}</div>
            </button>
          ))}
        </div>

        {/* Featured Looks Grid */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {(filteredLooks.length ? filteredLooks : FEATURED_LOOKS).map((look) => (
            <article
              key={look.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-[#DCE1E7] bg-white transition-transform hover:-translate-y-0.5"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#EEF1F4]">
                {!imgErrors[look.id] ? (
                  <img
                    src={look.image}
                    alt={look.title}
                    referrerPolicy="no-referrer"
                    onError={() => setImgErrors((p) => ({ ...p, [look.id]: true }))}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Sparkles className="h-8 w-8 text-[#5A6475]" />
                  </div>
                )}
              </div>
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="text-xs font-medium text-[#5A6475]">
                    {look.category} · {look.garmentType}
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-[#141820]">{look.title}</h3>
                  <p className="mt-1 text-xs text-[#5A6475]">{look.subtitle}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#EEF1F4] pt-4">
                  <span className="font-mono text-sm font-semibold text-[#141820] tabular-nums">
                    From ₹{look.startingPrice}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onStartDesign({
                        category: look.category,
                        garmentType: look.garmentType,
                        silhouette: look.silhouette,
                        neckline: look.neckline,
                        sleeveStyle: look.sleeveStyle,
                        primaryColor: look.primaryColor,
                        fabricId: look.fabricId,
                        baseImageUrl: look.image,
                        baseLookTitle: look.title,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#141820] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E03E2D]"
                  >
                    <span>Customize</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Live Fabric Stock Catalog */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#141820]">
              {lang === 'hi' ? 'Fabric Chuno (Live Rate & Stock)' : 'Live Mill Fabrics & Yardage Rates'}
            </h2>
            <p className="text-xs text-[#5A6475]">
              Synced directly with Admin inventory · Click any bolt to load into Design Studio
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fabrics.map((fab) => {
            const isLow = fab.stockMeters <= fab.lowStockThreshold;
            return (
              <div
                key={fab.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-[#DCE1E7] bg-white p-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="h-12 w-12 shrink-0 rounded-lg border border-black/15"
                    style={{ backgroundColor: fab.colorHex }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#5A6475]">
                      {fab.code} · Grade {fab.quality}
                    </div>
                    <div className="truncate text-sm font-semibold text-[#141820]">{fab.name}</div>
                    <div className="truncate text-xs text-[#5A6475]">
                      {fab.composition} ·{' '}
                      <span className={isLow ? 'font-semibold text-[#D97706]' : ''}>
                        {fab.stockMeters}m in stock
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-sm font-semibold text-[#141820] tabular-nums">
                    ₹{fab.ratePerMeter}/m
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onStartDesign({
                        fabricId: fab.id,
                        primaryColor: fab.colorHex,
                        baseImageUrl: '',
                        baseLookTitle: '',
                      })
                    }
                    className="mt-1.5 rounded-md border border-[#DCE1E7] bg-[#F8F9FA] px-2.5 py-1 text-xs font-semibold text-[#141820] hover:border-[#E03E2D] hover:text-[#E03E2D]"
                  >
                    Use Fabric
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
