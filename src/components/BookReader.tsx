import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Bookmark, ChevronLeft, ChevronRight, List, X } from 'lucide-react';
import type { BookProgress } from '../types/game';

interface BookChapter {
  story: string;
  title: string;
  paragraphs: string[];
}

interface BookData {
  title: string;
  author: string;
  chapters: BookChapter[];
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const BOOK_STORAGE_KEY = 'cozy-book-progress:white-nights';

export function loadLocalBookProgress(): BookProgress {
  try {
    const raw = localStorage.getItem(BOOK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BookProgress;
      if (parsed && typeof parsed.chapterIndex === 'number' && typeof parsed.pageIndex === 'number') {
        return {
          bookId: 'white-nights',
          chapterIndex: Math.max(0, parsed.chapterIndex),
          pageIndex: Math.max(0, parsed.pageIndex),
          fontSize: parsed.fontSize ?? 'md',
          updatedAt: parsed.updatedAt ?? new Date().toISOString(),
        };
      }
    }
  } catch {
    /* ignore */
  }
  return {
    bookId: 'white-nights',
    chapterIndex: 0,
    pageIndex: 0,
    fontSize: 'md',
    updatedAt: new Date().toISOString(),
  };
}

export function saveLocalBookProgress(progress: BookProgress): void {
  try {
    localStorage.setItem(BOOK_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    /* ignore */
  }
}

/**
 * Paginate paragraphs into readable pages using a target character count
 * that scales with font size so pages fit cleanly inside the open book.
 */
function paginateParagraphs(paragraphs: string[], charsPerPage: number): string[][] {
  const pages: string[][] = [];
  let current: string[] = [];
  let len = 0;

  for (const para of paragraphs) {
    const cost = para.startsWith('## ') ? para.length + 40 : para.length + 20;
    if (current.length > 0 && len + cost > charsPerPage) {
      pages.push(current);
      current = [];
      len = 0;
    }
    // Split very long paragraphs gracefully at sentence boundaries
    if (para.length > charsPerPage * 1.15) {
      const sentences = para.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [para];
      let chunk = '';
      for (const s of sentences) {
        if (chunk.length > 0 && chunk.length + s.length > charsPerPage * 0.92) {
          current.push(chunk.trim());
          pages.push(current);
          current = [];
          len = 0;
          chunk = s;
        } else {
          chunk += s;
        }
      }
      if (chunk.trim()) {
        current.push(chunk.trim());
        len += chunk.length + 20;
      }
    } else {
      current.push(para);
      len += cost;
    }
  }
  if (current.length > 0) pages.push(current);
  return pages.length ? pages : [['']];
}

interface BookReaderProps {
  open: boolean;
  bounds: Rect | null;
  progress: BookProgress;
  onChangeProgress: (next: BookProgress) => void;
  onClose: () => void;
}

export const BookReader: React.FC<BookReaderProps> = ({
  open,
  bounds,
  progress,
  onChangeProgress,
  onClose,
}) => {
  const [book, setBook] = useState<BookData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showToc, setShowToc] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const fontSize = progress.fontSize ?? 'md';

  useEffect(() => {
    if (!open || book) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch('/books/white-nights.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<BookData>;
      })
      .then((data) => {
        if (!cancelled) {
          setBook(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(`Could not load book (${err?.message ?? 'error'})`);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, book]);

  const charsPerPage = useMemo(() => {
    const area = bounds ? bounds.width * bounds.height : 460 * 520;
    const density = fontSize === 'sm' ? 0.0044 : fontSize === 'lg' ? 0.0026 : 0.0034;
    return Math.max(480, Math.min(1800, Math.round(area * density)));
  }, [bounds, fontSize]);

  const safeChapterIndex = book
    ? Math.min(Math.max(0, progress.chapterIndex), book.chapters.length - 1)
    : 0;
  const chapter = book?.chapters[safeChapterIndex];

  const pages = useMemo(
    () => (chapter ? paginateParagraphs(chapter.paragraphs, charsPerPage) : [[]]),
    [chapter, charsPerPage]
  );

  const safePageIndex = Math.min(Math.max(0, progress.pageIndex), pages.length - 1);
  const currentParas = pages[safePageIndex] ?? [];

  const updateProgress = (chapterIndex: number, pageIndex: number, nextFont = fontSize) => {
    const next: BookProgress = {
      bookId: 'white-nights',
      chapterIndex,
      pageIndex,
      fontSize: nextFont,
      updatedAt: new Date().toISOString(),
    };
    saveLocalBookProgress(next);
    onChangeProgress(next);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 900);
  };

  const goNext = () => {
    if (!book) return;
    if (safePageIndex < pages.length - 1) {
      updateProgress(safeChapterIndex, safePageIndex + 1);
    } else if (safeChapterIndex < book.chapters.length - 1) {
      updateProgress(safeChapterIndex + 1, 0);
    }
  };

  const goPrev = () => {
    if (!book) return;
    if (safePageIndex > 0) {
      updateProgress(safeChapterIndex, safePageIndex - 1);
    } else if (safeChapterIndex > 0) {
      const prevChapter = book.chapters[safeChapterIndex - 1];
      const prevPages = paginateParagraphs(prevChapter.paragraphs, charsPerPage);
      updateProgress(safeChapterIndex - 1, prevPages.length - 1);
    }
  };

  // Keyboard navigation while book is open
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName ?? '')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!open) return null;

  // Position cleanly inside the fireplace/library red-outlined area from the reference screenshot
  const fallbackStyle: React.CSSProperties = {
    right: 'clamp(12px, 4vw, 56px)',
    top: '68px',
    bottom: '76px',
    width: 'min(52vw, 520px)',
  };

  const style: React.CSSProperties = bounds
    ? {
        left: `${Math.max(8, Math.min(bounds.left, window.innerWidth - 260))}px`,
        top: `${Math.max(58, Math.min(bounds.top, window.innerHeight - 240))}px`,
        width: `${Math.max(240, Math.min(bounds.width, window.innerWidth - Math.max(8, bounds.left) - 10))}px`,
        height: `${Math.max(220, Math.min(bounds.height, window.innerHeight - Math.max(58, bounds.top) - 68))}px`,
      }
    : fallbackStyle;

  const fontClass =
    fontSize === 'sm'
      ? 'text-[12.5px] leading-[1.55]'
      : fontSize === 'lg'
        ? 'text-[16.5px] leading-[1.68]'
        : 'text-[14.5px] leading-[1.62]';

  const percent =
    book && book.chapters.length > 0
      ? Math.round(((safeChapterIndex + (safePageIndex + 1) / Math.max(1, pages.length)) / book.chapters.length) * 100)
      : 0;

  return (
    <div
      style={style}
      className="fixed z-30 flex flex-col rounded-[14px] shadow-[0_18px_50px_rgba(0,0,0,0.65)] border-[6px] border-[#3d2316] bg-[#2a170e] p-[4px] select-text"
      role="dialog"
      aria-label="White Nights and Other Stories"
    >
      {/* Inner parchment book page */}
      <div className="relative flex-1 flex flex-col overflow-hidden rounded-[9px] bg-gradient-to-br from-[#fbf3df] via-[#f6ebd0] to-[#efe0be] text-[#2b1b12] border border-[#c8b288] shadow-inner">
        {/* Decorative subtle spine shadow on left edge */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-[#5a3b22]/22 to-transparent" />

        {/* Book Header */}
        <div className="relative z-10 flex items-center justify-between gap-2 px-4 py-2 border-b border-[#c9b38b]/80 bg-[#efe2c4]/85">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-[#6d4223] shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-serif font-bold tracking-wide text-[#3b2314] truncate">
                {chapter ? chapter.story : 'White Nights and Other Stories'}
              </div>
              <div className="text-[10px] font-serif italic text-[#735135] truncate">
                {chapter ? chapter.title : 'Fyodor Dostoyevsky'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowToc((v) => !v)}
              title="Chapters"
              className={`p-1.5 rounded-md border text-[#4d2f1a] transition ${
                showToc
                  ? 'bg-[#6d4223] text-[#fbf3df] border-[#523018]'
                  : 'bg-[#fbf3df]/70 hover:bg-[#e5d2a9] border-[#c4ad82]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <div className="flex rounded-md overflow-hidden border border-[#c4ad82] text-[10px] font-mono">
              {(['sm', 'md', 'lg'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => updateProgress(safeChapterIndex, safePageIndex, sz)}
                  className={`px-1.5 py-1 transition ${
                    fontSize === sz
                      ? 'bg-[#6d4223] text-[#fbf3df] font-bold'
                      : 'bg-[#fbf3df]/70 text-[#4d2f1a] hover:bg-[#e5d2a9]'
                  }`}
                  title={`Font size: ${sz.toUpperCase()}`}
                >
                  {sz === 'sm' ? 'A-' : sz === 'lg' ? 'A+' : 'A'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              title="Close book"
              className="p-1.5 rounded-md border border-[#c4ad82] bg-[#fbf3df]/70 hover:bg-[#e3c4a6] text-[#4d2f1a]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Body / Table of Contents */}
        {showToc && book ? (
          <div className="relative z-10 flex-1 overflow-y-auto px-5 py-3 space-y-1.5">
            <h3 className="font-serif font-bold text-sm text-[#3b2314] mb-2 border-b border-[#c9b38b] pb-1">
              Contents — {book.title}
            </h3>
            {book.chapters.map((ch, idx) => (
              <button
                key={`${ch.story}-${ch.title}-${idx}`}
                type="button"
                onClick={() => {
                  updateProgress(idx, 0);
                  setShowToc(false);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-serif flex items-center justify-between transition ${
                  idx === safeChapterIndex
                    ? 'bg-[#6d4223] text-[#fbf3df] font-semibold'
                    : 'hover:bg-[#e4d2ad] text-[#3b2314]'
                }`}
              >
                <span className="truncate">
                  {ch.story} — <span className="italic opacity-90">{ch.title}</span>
                </span>
                {idx === safeChapterIndex && <Bookmark className="w-3 h-3 shrink-0 ml-2" />}
              </button>
            ))}
          </div>
        ) : (
          <div className="relative z-10 flex-1 overflow-y-auto px-6 py-4 font-serif text-[#2b1b12]">
            {loading && (
              <p className="text-sm italic text-[#735135] text-center py-10">
                Opening the book by the fireplace…
              </p>
            )}
            {error && (
              <p className="text-sm text-rose-800 text-center py-10">{error}</p>
            )}
            {!loading && !error && chapter && (
              <div className={`space-y-3 ${fontClass}`}>
                {safePageIndex === 0 && (
                  <div className="text-center pb-2 mb-2 border-b border-[#c9b38b]/60">
                    <div className="text-[11px] uppercase tracking-[0.18em] text-[#7a5436]">
                      {chapter.story}
                    </div>
                    <h2 className="text-lg font-bold text-[#321d10] mt-0.5">{chapter.title}</h2>
                  </div>
                )}
                {currentParas.map((p, i) =>
                  p.startsWith('## ') ? (
                    <h3 key={i} className="font-bold text-center text-[#3b2314] pt-1">
                      {p.slice(3)}
                    </h3>
                  ) : (
                    <p key={i} className="indent-5 text-justify hyphens-auto">
                      {p}
                    </p>
                  )
                )}
              </div>
            )}
          </div>
        )}

        {/* Footer with Page Navigation & Saved indicator */}
        <div className="relative z-10 flex items-center justify-between gap-2 px-4 py-2 border-t border-[#c9b38b]/80 bg-[#efe2c4]/85 text-[11px] font-serif text-[#4d2f1a]">
          <button
            type="button"
            onClick={goPrev}
            disabled={!book || (safeChapterIndex === 0 && safePageIndex === 0)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#c4ad82] bg-[#fbf3df] hover:bg-[#e5d2a9] disabled:opacity-35 transition"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Prev
          </button>

          <div className="flex flex-col items-center leading-tight text-center min-w-0">
            <span className="font-semibold">
              Page {safePageIndex + 1} / {pages.length}
            </span>
            <span className="text-[9.5px] font-mono text-[#735135]">
              {savedFlash ? 'Bookmark saved' : `${percent}% · Ch ${safeChapterIndex + 1}/${book?.chapters.length ?? 30}`}
            </span>
          </div>

          <button
            type="button"
            onClick={goNext}
            disabled={!book || (safeChapterIndex >= book.chapters.length - 1 && safePageIndex >= pages.length - 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#c4ad82] bg-[#fbf3df] hover:bg-[#e5d2a9] disabled:opacity-35 transition"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
