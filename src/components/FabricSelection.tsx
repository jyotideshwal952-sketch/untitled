import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { FabricItem, FabricPattern, StudioDesignDraft } from '../types/erp';

const PATTERNS: { id: FabricPattern; name: string; description: string }[] = [
  { id: 'solid', name: 'Plain', description: 'Solid color fabric' },
  { id: 'stripes', name: 'Stripes', description: 'Classic vertical stripes' },
  { id: 'checks', name: 'Checks', description: 'Small woven checks' },
  { id: 'floral', name: 'Floral', description: 'Repeating flower print' },
  { id: 'geometric', name: 'Geometric', description: 'Modern geometric print' },
  { id: 'polka', name: 'Polka dots', description: 'Small dotted pattern' },
];

function patternBackground(color: string, pattern: FabricPattern): string {
  const ink = 'rgba(36,48,55,0.32)';
  switch (pattern) {
    case 'stripes':
      return `repeating-linear-gradient(90deg, ${color} 0 12px, ${ink} 12px 14px)`;
    case 'checks':
      return `repeating-linear-gradient(0deg, transparent 0 10px, ${ink} 10px 12px), repeating-linear-gradient(90deg, ${color} 0 10px, ${ink} 10px 12px)`;
    case 'floral':
      return `radial-gradient(ellipse at 30% 35%, #fff8 0 5px, transparent 6px), radial-gradient(ellipse at 40% 25%, #fff9 0 5px, transparent 6px), radial-gradient(ellipse at 35% 30%, ${ink} 0 2px, transparent 3px), ${color}`;
    case 'geometric':
      return `repeating-linear-gradient(45deg, transparent 0 12px, ${ink} 12px 14px, transparent 14px 26px), ${color}`;
    case 'polka':
      return `radial-gradient(${ink} 2px, transparent 2.5px), ${color}`;
    default:
      return color;
  }
}

interface FabricSelectionProps {
  fabrics: FabricItem[];
  initialFabricId: string;
  onBack: () => void;
  onContinue: (selection: Pick<StudioDesignDraft, 'fabricId' | 'fabricPattern' | 'primaryColor'>) => void;
}

export function FabricSelection({ fabrics, initialFabricId, onBack, onContinue }: FabricSelectionProps) {
  const initialFabric = fabrics.find((fabric) => fabric.id === initialFabricId) || fabrics[0];
  const [fabricId, setFabricId] = useState(initialFabric?.id || '');
  const [pattern, setPattern] = useState<FabricPattern>('solid');
  const [color, setColor] = useState('#FFFFFF');
  const selectedFabric = fabrics.find((fabric) => fabric.id === fabricId) || initialFabric;

  return (
    <main className="min-h-screen bg-[#F8F9FA] px-4 py-6 sm:px-8 sm:py-9">
      <div className="mx-auto max-w-6xl">
        <button type="button" onClick={onBack} className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#59676d] hover:text-[#e84f7a]">
          <ArrowLeft className="h-4 w-4" /> Back to garment selection
        </button>

        <div className="mb-7 flex items-center justify-center gap-3 text-[11px] font-bold tracking-wide sm:gap-6 sm:text-xs">
          <span className="text-[#8b969a]">1 · GARMENT</span>
          <span className="h-px w-8 bg-[#cbd2d4] sm:w-16" />
          <span className="text-[#e84f7a]">2 · FABRIC &amp; PRINT</span>
          <span className="h-px w-8 bg-[#cbd2d4] sm:w-16" />
          <span className="text-[#8b969a]">3 · CUSTOMIZE</span>
        </div>

        <header className="mb-8 text-center">
          <h1 className="text-3xl font-light tracking-wide text-[#37464b] sm:text-4xl">Choose your fabric</h1>
          <p className="mt-2 text-sm text-[#66747a]">Select a material, choose its color, then pick a print or pattern.</p>
        </header>

        <section>
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2 className="text-lg font-semibold text-[#29363b]">Available fabrics</h2>
            <span className="text-xs text-[#718087]">Price shown per meter</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fabrics.map((fabric) => {
              const active = fabric.id === fabricId;
              return (
                <button key={fabric.id} type="button" onClick={() => { setFabricId(fabric.id); setColor(fabric.colorHex); }} aria-pressed={active} className={`flex items-center gap-4 rounded-xl border bg-white p-3 text-left transition-all ${active ? 'border-[#e84f7a] ring-2 ring-[#e84f7a]/15' : 'border-[#dce1e7] hover:border-[#aab5b9]'}`}>
                  <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-black/10" style={{ background: patternBackground(fabric.colorHex, pattern), backgroundSize: pattern === 'polka' ? '18px 18px' : undefined }}>
                    {active && <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#e84f7a] text-white"><Check className="h-3 w-3" /></span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-[#29363b]">{fabric.name}</span>
                    <span className="mt-0.5 block text-xs text-[#718087]">{fabric.composition}</span>
                    <span className="mt-2 block text-xs font-semibold text-[#29363b]">₹{fabric.ratePerMeter}/m · {fabric.stockMeters}m available</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-8 grid gap-8 rounded-2xl border border-[#dce1e7] bg-white p-5 sm:p-7 lg:grid-cols-[260px_1fr]">
          <div>
            <h2 className="text-lg font-semibold text-[#29363b]">Choose a color</h2>
            <p className="mt-1 text-xs text-[#718087]">Your selected shade is applied to the garment preview.</p>
            <div className="mt-4 flex items-center gap-3">
              <input aria-label="Choose fabric color" type="color" value={color} onChange={(event) => setColor(event.target.value)} className="h-11 w-14 cursor-pointer rounded border border-[#dce1e7] bg-white p-1" />
              <span className="font-mono text-sm uppercase text-[#526267]">{color}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {['#FFFFFF', '#EDEAE0', '#1F4D32', '#16254A', '#6B1424', '#D9A74A', '#B84A27'].map((swatch) => (
                <button key={swatch} type="button" aria-label={`Select ${swatch}`} onClick={() => setColor(swatch)} className={`h-8 w-8 rounded-full border border-black/15 ${color.toUpperCase() === swatch ? 'ring-2 ring-[#e84f7a] ring-offset-2' : ''}`} style={{ backgroundColor: swatch }} />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-3">
              <h2 className="text-lg font-semibold text-[#29363b]">Choose a fabric design</h2>
              <p className="mt-1 text-xs text-[#718087]">Pick a print or keep the fabric plain.</p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {PATTERNS.map((item) => {
                const active = pattern === item.id;
                return (
                  <button key={item.id} type="button" onClick={() => setPattern(item.id)} aria-pressed={active} className={`overflow-hidden rounded-xl border text-left transition-all ${active ? 'border-[#e84f7a] ring-2 ring-[#e84f7a]/15' : 'border-[#dce1e7] hover:border-[#aab5b9]'}`}>
                    <span className="block h-20" style={{ background: patternBackground(color, item.id), backgroundSize: item.id === 'polka' ? '18px 18px' : undefined }} />
                    <span className="block px-3 py-2">
                      <span className="block text-sm font-semibold text-[#29363b]">{item.name}</span>
                      <span className="mt-0.5 block text-[11px] text-[#718087]">{item.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-xl bg-white p-4 sm:flex-row sm:px-6">
          <p className="text-sm text-[#526267]">Selected: <strong className="text-[#29363b]">{selectedFabric?.name || 'Fabric'} · {PATTERNS.find((item) => item.id === pattern)?.name} · {color.toUpperCase()}</strong></p>
          <button type="button" disabled={!selectedFabric} onClick={() => selectedFabric && onContinue({ fabricId: selectedFabric.id, fabricPattern: pattern, primaryColor: color })} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#e84f7a] px-7 py-3 text-sm font-bold text-white hover:bg-[#d9416d] disabled:opacity-50 sm:w-auto">
            Continue to customize <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </main>
  );
}
