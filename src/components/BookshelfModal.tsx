import React, { useState } from 'react';
import { BookOpen, X } from 'lucide-react';

export interface BookshelfBook {
  id: string;
  title: string;
  author: string;
  spineLabel: string;
  /** Position on the bookshelf image (percentage x, y, w, h) */
  spot: { left: string; top: string; width: string; height: string };
  description: string;
}

export const AVAILABLE_BOOKS: BookshelfBook[] = [
  {
    id: 'white-nights',
    title: 'White Nights and Other Stories',
    author: 'Fyodor Dostoyevsky',
    spineLabel: 'White Nights',
    // Blank dark-navy vertical spine immediately right of the horizontal book stack on shelf 2
    spot: { left: '58.1%', top: '34.2%', width: '5.5%', height: '22.9%' },
    description: 'Four dreamy Saint Petersburg nights of quiet longing, hope, and friendship.',
  },
];

interface BookshelfModalProps {
  open: boolean;
  onSelectBook: (book: BookshelfBook) => void;
  onClose: () => void;
}

/**
 * Left-side Stardew Valley wooden bookshelf selector with matte rustic wood framing
 * and a clearly readable embossed "White Nights" title directly on its book spine.
 */
export const BookshelfModal: React.FC<BookshelfModalProps> = ({
  open,
  onSelectBook,
  onClose,
}) => {
  const [hovered, setHovered] = useState<string | null>(null);

  if (!open) return null;

  const activeBook = AVAILABLE_BOOKS.find((b) => b.id === hovered) ?? AVAILABLE_BOOKS[0];

  return (
    <div
      className="fixed left-3 top-[66px] bottom-[62px] z-[46] flex w-[min(470px,calc(100vw-24px))] flex-col justify-center pointer-events-none"
      aria-label="Bookshelf selection"
    >
      <div
        role="dialog"
        aria-modal="false"
        aria-label="Cozy Bookshelf"
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-auto relative flex max-h-full flex-col overflow-hidden rounded-lg border-[3px] border-[#2d160b] bg-[#4b2716] p-2.5 text-[#f7e7c8] shadow-[0_6px_0_#241108]"
      >
        {/* Matte brass corner nails */}
        <span className="pointer-events-none absolute left-2 top-2 h-1.5 w-1.5 bg-[#c9954c] border border-[#2d160b]" />
        <span className="pointer-events-none absolute right-2 top-2 h-1.5 w-1.5 bg-[#c9954c] border border-[#2d160b]" />

        {/* Header */}
        <div className="mb-2 flex items-center justify-between gap-2 px-1.5 pt-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="h-4 w-4 shrink-0 text-[#e8ba68]" />
            <h2
              className="truncate text-sm font-bold tracking-wide text-[#f9ebd0]"
              style={{ textShadow: '0 2px 0 #241108' }}
            >
              Library Bookshelf
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bookshelf"
            className="inline-flex h-8 w-8 items-center justify-center rounded border-2 border-[#2d160b] bg-[#69371e] text-[#f9e4be] transition hover:bg-[#7d4325]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Pixel-art wooden bookshelf with readable spine title on the real book */}
        <div className="relative overflow-hidden rounded border-2 border-[#945f32] bg-[#2a150b]">
          <img
            src="/bookshelf/cozy-bookshelf.jpg"
            alt="Cozy wooden pixel-art bookshelf with plants, lantern, sleeping orange cat, and White Nights on the navy spine"
            className="block w-full h-auto select-none"
            style={{ imageRendering: 'pixelated' }}
            draggable={false}
          />

          {/* Interactive book spine with readable vertical title */}
          {AVAILABLE_BOOKS.map((book) => {
            const isActive = hovered === book.id;
            return (
              <button
                key={book.id}
                type="button"
                onClick={() => onSelectBook(book)}
                onMouseEnter={() => setHovered(book.id)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(book.id)}
                onBlur={() => setHovered(null)}
                title={`Read ${book.title}`}
                aria-label={`Read ${book.title} by ${book.author}`}
                style={book.spot}
                className={`absolute flex flex-col items-center justify-center overflow-hidden rounded-[2px] cursor-pointer focus:outline-none transition-colors ${
                  isActive
                    ? 'border-2 border-[#f2cf78] bg-[#233a61]/90'
                    : 'border border-[#e5c16c]/80 bg-[#1e3252]/75 hover:bg-[#233a61]/90'
                }`}
              >
                <span className="pointer-events-none mb-1 h-[2px] w-3/4 bg-[#e2ba64]" />
                <span
                  className="pointer-events-none select-none font-serif font-bold tracking-[0.06em] text-[#fff2cc] leading-none"
                  style={{
                    writingMode: 'vertical-rl',
                    transform: 'rotate(180deg)',
                    fontSize: 'clamp(7px, 1.55vw, 10.5px)',
                    textShadow: '0 1px 0 #0c1424, 1px 0 0 #0c1424, -1px 0 0 #0c1424, 0 -1px 0 #0c1424',
                  }}
                >
                  {book.spineLabel}
                </span>
                <span className="pointer-events-none mt-1 h-[2px] w-3/4 bg-[#e2ba64]" />
              </button>
            );
          })}
        </div>

        {/* Matte parchment selection plaque */}
        <div className="mt-2.5 flex items-center justify-between gap-2.5 rounded border-2 border-[#7a4b24] bg-[#ebd5aa] px-3 py-2 text-[#3a2011]">
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-bold leading-tight">{activeBook.title}</div>
            <div className="truncate text-[11px] font-medium text-[#6c4223]">{activeBook.author}</div>
            <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[#56331b]">
              {activeBook.description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectBook(activeBook)}
            className="shrink-0 rounded border-2 border-[#3f1f0c] bg-[#d99b3c] px-3.5 py-2 text-xs font-bold text-[#2b1507] shadow-[0_3px_0_#3f1f0c] transition hover:bg-[#e5aa4a] active:translate-y-0.5"
          >
            Read
          </button>
        </div>

        <p className="mt-1.5 text-center text-[10px] font-mono text-[#e8cba2]/85">
          Click White Nights on the shelf or press Read
        </p>
      </div>
    </div>
  );
};
