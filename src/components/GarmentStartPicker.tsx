import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { GarmentCategory, GarmentType, StudioDesignDraft } from '../types/erp';

type PickerGroup = { id: string; label: string; category: GarmentCategory };
type GarmentChoice = { label: string; type: GarmentType; icon: 'dress' | 'top' | 'jumpsuit' | 'pants' | 'skirt' | 'sweatshirt' | 'tee' };

const GROUPS: PickerGroup[] = [
  { id: 'women', label: 'WOMENSWEAR', category: 'Women' },
  { id: 'men', label: 'MENSWEAR', category: 'Men' },
  { id: 'girls', label: 'GIRLSWEAR', category: 'Girls' },
  { id: 'boys', label: 'BOYSWEAR', category: 'Boys' },
  { id: 'junior-girls', label: 'JUNIOR GIRLS', category: 'Juniors' },
  { id: 'junior-boys', label: 'JUNIOR BOYS', category: 'Juniors' },
];

const CHOICES: Record<string, GarmentChoice[]> = {
  women: [
    { label: 'Dresses', type: 'Dress', icon: 'dress' },
    { label: 'Tops', type: 'Top / Shirt', icon: 'top' },
    { label: 'Jumpsuits', type: 'Jumpsuit', icon: 'jumpsuit' },
    { label: 'Pants', type: 'Pants / Skirt', icon: 'pants' },
    { label: 'Skirts', type: 'Pants / Skirt', icon: 'skirt' },
    { label: 'Sweatshirts', type: 'Top / Shirt', icon: 'sweatshirt' },
    { label: 'T-Shirts', type: 'Top / Shirt', icon: 'tee' },
  ],
  men: [
    { label: 'Shirts', type: 'Top / Shirt', icon: 'top' },
    { label: 'Pants', type: 'Pants / Skirt', icon: 'pants' },
    { label: 'Sweatshirts', type: 'Top / Shirt', icon: 'sweatshirt' },
    { label: 'T-Shirts', type: 'Top / Shirt', icon: 'tee' },
  ],
  girls: [
    { label: 'Dresses', type: 'Dress', icon: 'dress' },
    { label: 'Tops', type: 'Top / Shirt', icon: 'top' },
    { label: 'Jumpsuits', type: 'Jumpsuit', icon: 'jumpsuit' },
    { label: 'Pants', type: 'Pants / Skirt', icon: 'pants' },
    { label: 'Skirts', type: 'Pants / Skirt', icon: 'skirt' },
    { label: 'Sweatshirts', type: 'Top / Shirt', icon: 'sweatshirt' },
    { label: 'T-Shirts', type: 'Top / Shirt', icon: 'tee' },
  ],
  boys: [
    { label: 'Shirts', type: 'Top / Shirt', icon: 'top' },
    { label: 'Pants', type: 'Pants / Skirt', icon: 'pants' },
    { label: 'Sweatshirts', type: 'Top / Shirt', icon: 'sweatshirt' },
    { label: 'T-Shirts', type: 'Top / Shirt', icon: 'tee' },
  ],
  'junior-girls': [
    { label: 'Dresses', type: 'Dress', icon: 'dress' },
    { label: 'Tops', type: 'Top / Shirt', icon: 'top' },
    { label: 'Jumpsuits', type: 'Jumpsuit', icon: 'jumpsuit' },
    { label: 'Pants', type: 'Pants / Skirt', icon: 'pants' },
    { label: 'Skirts', type: 'Pants / Skirt', icon: 'skirt' },
    { label: 'T-Shirts', type: 'Top / Shirt', icon: 'tee' },
  ],
  'junior-boys': [
    { label: 'Shirts', type: 'Top / Shirt', icon: 'top' },
    { label: 'Pants', type: 'Pants / Skirt', icon: 'pants' },
    { label: 'Sweatshirts', type: 'Top / Shirt', icon: 'sweatshirt' },
    { label: 'T-Shirts', type: 'Top / Shirt', icon: 'tee' },
  ],
};

function GarmentOutline({ kind, selected }: { kind: GarmentChoice['icon']; selected: boolean }) {
  const stroke = selected ? '#e84f7a' : '#526267';
  const common = { fill: 'none', stroke, strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 150 170" aria-hidden="true" className="h-40 w-full">
      {kind === 'dress' && <g {...common}><path d="M54 18 74 27 96 18 113 34 103 70 124 150 27 150 47 70 37 34Z"/><path d="M54 18Q61 54 75 54T96 18M47 70H103M56 91 51 143M94 91 99 143M74 90V146"/></g>}
      {kind === 'top' && <g {...common}><path d="M53 20 75 27 97 20 116 39 104 62 96 55 101 145 49 145 54 55 46 62 34 39Z"/><path d="M53 20Q75 55 97 20M75 49V144M56 76H68M82 76H94"/></g>}
      {kind === 'tee' && <g {...common}><path d="M53 23 75 29 97 23 119 42 108 65 98 58 101 145 49 145 52 58 42 65 31 42Z"/><path d="M57 25Q75 49 93 25"/></g>}
      {kind === 'sweatshirt' && <g {...common}><path d="M53 21 75 29 97 21 119 43 105 67 96 60 101 137 49 137 54 60 45 67 31 43Z"/><path d="M55 24Q75 50 95 24M51 128H99M34 47 43 61M116 47 107 61"/></g>}
      {kind === 'jumpsuit' && <g {...common}><path d="M55 18 75 25 95 18 108 35 99 64 95 148 76 148 74 83 72 148 53 148 51 64 42 35Z"/><path d="M55 18Q75 46 95 18M52 64H98M75 64V83"/></g>}
      {kind === 'pants' && <g {...common}><path d="M48 24H102L99 145H77L74 76 70 145H48Z"/><path d="M48 35H101M74 35V76"/></g>}
      {kind === 'skirt' && <g {...common}><path d="M53 24H97L106 145H44Z"/><path d="M53 36H98M69 39 61 142M82 39 89 142"/></g>}
    </svg>
  );
}

interface GarmentStartPickerProps {
  initialPreset?: Partial<StudioDesignDraft>;
  onClose: () => void;
  onStart: (selection: Pick<StudioDesignDraft, 'category' | 'garmentType'>) => void;
}

export function GarmentStartPicker({ initialPreset, onClose, onStart }: GarmentStartPickerProps) {
  const initialGroup = GROUPS.find((group) => group.category === initialPreset?.category)?.id || 'women';
  const [groupId, setGroupId] = useState(initialGroup);
  const choices = useMemo(() => CHOICES[groupId], [groupId]);
  const initialChoice = choices.find((choice) => choice.type === initialPreset?.garmentType);
  const [choiceLabel, setChoiceLabel] = useState(initialChoice?.label || choices[0].label);
  const selected = choices.find((choice) => choice.label === choiceLabel) || choices[0];
  const group = GROUPS.find((item) => item.id === groupId) || GROUPS[0];

  const chooseGroup = (id: string) => {
    setGroupId(id);
    setChoiceLabel(CHOICES[id][0].label);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/35 p-2 sm:p-5" role="dialog" aria-modal="true" aria-labelledby="new-design-title">
      <section className="relative flex max-h-[96vh] w-full max-w-[1440px] flex-col overflow-y-auto rounded-2xl bg-white px-5 pb-5 pt-8 shadow-2xl sm:px-10 sm:pb-7 sm:pt-10">
        <button type="button" onClick={onClose} aria-label="Close garment selection" className="absolute right-4 top-4 rounded-full p-2 text-[#9aa4a7] hover:bg-gray-100 hover:text-[#34434a]">
          <X className="h-7 w-7" />
        </button>
        <h1 id="new-design-title" className="text-center font-light tracking-wide text-[#37464b] text-3xl sm:text-4xl">Create new masterpiece</h1>
        <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 border-b border-transparent">
          {GROUPS.map((item) => (
            <button key={item.id} type="button" onClick={() => chooseGroup(item.id)} className={`border-b-[3px] px-1 pb-2 text-[10px] font-bold tracking-[0.08em] transition-colors sm:text-xs ${groupId === item.id ? 'border-[#e84f7a] text-[#e84f7a]' : 'border-transparent text-[#526267] hover:text-[#e84f7a]'}`}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="mt-5 grid grid-cols-2 justify-items-center gap-x-3 gap-y-3 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 lg:grid-cols-6">
          {choices.map((choice) => {
            const active = choice.label === selected.label;
            return (
              <button key={choice.label} type="button" onClick={() => setChoiceLabel(choice.label)} aria-pressed={active} className={`group rounded-lg px-2 pb-3 pt-1 transition-colors ${active ? 'text-[#e84f7a]' : 'text-[#526267] hover:text-[#e84f7a]'}`}>
                <GarmentOutline kind={choice.icon} selected={active} />
                <span className="mt-1 block text-center text-base font-light sm:text-lg">{choice.label}</span>
                <span className={`mx-auto mt-2 block h-0.5 w-0 bg-[#e84f7a] transition-all ${active ? 'w-10' : 'group-hover:w-8'}`} />
              </button>
            );
          })}
        </div>
        <div className="sticky bottom-0 mt-3 flex justify-center bg-white/95 pt-3">
          <button type="button" onClick={() => onStart({ category: group.category, garmentType: selected.type })} className="min-h-14 w-full max-w-[270px] rounded-lg bg-[#e84f7a] px-8 py-4 text-xs font-bold tracking-wide text-white transition-colors hover:bg-[#d9416d]">
            LET&apos;S START · {selected.label.toUpperCase()}
          </button>
        </div>
      </section>
    </div>
  );
}
