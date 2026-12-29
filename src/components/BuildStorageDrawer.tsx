import React, { useState } from 'react';
import { Package, X } from 'lucide-react';
import { STORAGE_CATALOG, type StorageSpriteEntry } from '../data/storageSprites';
import type { FurnitureItem } from '../types/game';
import { webp } from '../utils/webp';

interface BuildStorageDrawerProps {
  storageMode: 'add' | 'swap';
  selectedBuildItem: FurnitureItem | null;
  onChangeMode: (mode: 'add' | 'swap') => void;
  onPlace: (entry: StorageSpriteEntry) => void;
  onSwap: (entry: StorageSpriteEntry) => void;
  onClose: () => void;
}

export const BuildStorageDrawer: React.FC<BuildStorageDrawerProps> = ({
  storageMode,
  selectedBuildItem,
  onChangeMode,
  onPlace,
  onSwap,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();

  return (
    <div className="pointer-events-auto w-[min(92vw,680px)] bg-[#1e1b18]/72 hover:bg-[#1e1b18]/92 transition-colors border border-amber-400/40 rounded-2xl p-2.5 backdrop-blur-md shadow-2xl text-amber-100 font-mono">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          <Package className="w-3.5 h-3.5 text-emerald-300" />
          <span className="text-[11px] font-bold text-amber-200">Sprite Storage</span>
          <div className="flex rounded-lg overflow-hidden border border-amber-400/30 ml-1">
            <button
              type="button"
              onClick={() => onChangeMode('add')}
              className={`px-2 py-0.5 text-[10px] ${
                storageMode === 'add' ? 'bg-emerald-600 text-white font-bold' : 'bg-transparent text-amber-100/70'
              }`}
            >
              Add New
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('swap')}
              disabled={!selectedBuildItem}
              className={`px-2 py-0.5 text-[10px] ${
                storageMode === 'swap' && selectedBuildItem
                  ? 'bg-amber-500 text-[#1e1b18] font-bold'
                  : 'bg-transparent text-amber-100/50 disabled:opacity-40'
              }`}
              title={selectedBuildItem ? 'Swap the selected furniture sprite' : 'Select a furniture item first'}
            >
              Swap Selected
            </button>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter sprites…"
            className="w-32 sm:w-40 px-2 py-0.5 rounded-lg bg-black/30 border border-amber-400/25 text-[11px] text-amber-50 placeholder:text-amber-100/40 outline-none focus:border-amber-400/60"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-amber-200/70 hover:text-amber-100"
            title="Close storage"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-1.5 max-h-44 overflow-y-auto pr-1">
        {STORAGE_CATALOG.filter(
          (entry) =>
            !query ||
            entry.label.toLowerCase().includes(query) ||
            entry.item_type.toLowerCase().includes(query)
        ).map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() =>
              storageMode === 'swap' && selectedBuildItem ? onSwap(entry) : onPlace(entry)
            }
            className="flex flex-col items-center justify-center p-1 rounded-xl bg-black/25 hover:bg-amber-500/25 border border-amber-400/20 hover:border-amber-400/60 transition-colors"
            title={`${storageMode === 'swap' && selectedBuildItem ? 'Swap with' : 'Add'} ${entry.label}`}
          >
            <img
              src={webp(entry.src)}
              alt={entry.label}
              className="w-10 h-10 object-contain pointer-events-none"
              loading="lazy"
            />
            <span className="text-[9px] text-amber-100/80 truncate w-full text-center mt-0.5">
              {entry.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
