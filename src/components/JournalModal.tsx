import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Calendar, Pencil, Plus, Search, Trash2, X } from 'lucide-react';

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  mood: 'cozy' | 'happy' | 'grateful' | 'sleepy' | 'reflective' | 'loved';
  body: string;
  author: string;
  updatedAt: number;
}

const STORAGE_KEY = 'cozy-journal-entries';

const MOOD_OPTIONS: { id: JournalEntry['mood']; label: string; emoji: string }[] = [
  { id: 'cozy', label: 'Cozy', emoji: '☕' },
  { id: 'happy', label: 'Happy', emoji: '☀️' },
  { id: 'grateful', label: 'Grateful', emoji: '🌼' },
  { id: 'loved', label: 'Loved', emoji: '💛' },
  { id: 'reflective', label: 'Reflective', emoji: '🌙' },
  { id: 'sleepy', label: 'Sleepy', emoji: '💤' },
];

export function loadJournalEntries(): JournalEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e): e is JournalEntry => Boolean(e && typeof e.id === 'string' && typeof e.date === 'string' && typeof e.body === 'string'))
      .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.updatedAt - a.updatedAt));
  } catch {
    return [];
  }
}

export function saveJournalEntries(entries: JournalEntry[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage quota errors
  }
}

interface JournalModalProps {
  open: boolean;
  author: string;
  entries: JournalEntry[];
  onSaveEntry: (entry: JournalEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClose: () => void;
}

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const JournalModal: React.FC<JournalModalProps> = ({
  open,
  author,
  entries,
  onSaveEntry,
  onDeleteEntry,
  onClose,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(todayIso);
  const [title, setTitle] = useState('');
  const [mood, setMood] = useState<JournalEntry['mood']>('cozy');
  const [body, setBody] = useState('');
  const [search, setSearch] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...entries].sort((a, b) =>
      b.date !== a.date ? b.date.localeCompare(a.date) : b.updatedAt - a.updatedAt,
    );
    if (!q) return sorted;
    return sorted.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.body.toLowerCase().includes(q) ||
        e.date.includes(q) ||
        e.author.toLowerCase().includes(q),
    );
  }, [entries, search]);

  if (!open) return null;

  const resetDraft = () => {
    setEditingId(null);
    setDate(todayIso());
    setTitle('');
    setMood('cozy');
    setBody('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) return;
    const entry: JournalEntry = {
      id: editingId ?? `j_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date: date || todayIso(),
      title: title.trim() || `Entry for ${date || todayIso()}`,
      mood,
      body: trimmed,
      author,
      updatedAt: Date.now(),
    };
    onSaveEntry(entry);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
    resetDraft();
  };

  const startEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setDate(entry.date);
    setTitle(entry.title);
    setMood(entry.mood);
    setBody(entry.body);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Cozy Journal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-[#a86d3b] bg-[#f8efd9] text-[#3a2214] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#d4b88d] bg-[#4a2b17] px-5 py-3 text-[#fff2d6]">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-[#ffd166]" />
            <div>
              <h2 className="text-base font-bold leading-tight">Our Cozy Journal</h2>
              <p className="text-[11px] text-[#e8d1a8]">Dated notes & reflections saved together</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close journal"
            className="rounded-lg p-1.5 text-[#ffe6bc] hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Two-column body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[1.15fr_0.85fr]">
          {/* Editor */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3 overflow-y-auto border-b border-[#dcc49e] p-4 md:border-b-0 md:border-r">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#5a351c]">
                <Calendar className="h-3.5 w-3.5" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="rounded-lg border border-[#c9a87c] bg-[#fffaf0] px-2 py-1 text-xs font-mono text-[#3a2214] focus:border-[#9e5d2c] focus:outline-none"
                />
              </label>
              {editingId && (
                <button
                  type="button"
                  onClick={resetDraft}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#c9a87c] bg-[#efe1c2] px-2 py-1 text-[11px] font-bold text-[#5a351c] hover:bg-[#e5d2aa]"
                >
                  <Plus className="h-3 w-3" /> New Entry
                </button>
              )}
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (optional)…"
              className="rounded-xl border border-[#c9a87c] bg-[#fffaf0] px-3 py-2 text-sm font-semibold text-[#3a2214] placeholder:text-[#a08667] focus:border-[#9e5d2c] focus:outline-none"
            />

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mood">
              {MOOD_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMood(m.id)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                    mood === m.id
                      ? 'border-[#8f4f22] bg-[#8f4f22] text-[#fff6e3]'
                      : 'border-[#d3b992] bg-[#f3e5c9] text-[#5a351c] hover:bg-[#e9d7b5]'
                  }`}
                >
                  {m.emoji} {m.label}
                </button>
              ))}
            </div>

            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write about today, a favorite moment, or a thought to remember…"
              rows={8}
              className="min-h-[160px] flex-1 resize-none rounded-xl border border-[#c9a87c] bg-[#fffaf0] p-3 text-sm leading-relaxed text-[#3a2214] placeholder:text-[#a08667] focus:border-[#9e5d2c] focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] font-mono text-[#7a5233]">
                {savedNotice ? 'Entry saved!' : editingId ? 'Editing saved entry' : `Writing as ${author}`}
              </span>
              <button
                type="submit"
                disabled={!body.trim()}
                className="rounded-xl bg-[#7b431d] px-4 py-2 text-xs font-bold text-[#fff5e0] shadow hover:bg-[#663616] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {editingId ? 'Update Entry' : 'Save Entry'}
              </button>
            </div>
          </form>

          {/* Saved entries list */}
          <div className="flex min-h-0 flex-col bg-[#f1e4c6]/70 p-4">
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8c694a]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search entries…"
                className="w-full rounded-xl border border-[#c9a87c] bg-[#fffaf0] py-1.5 pl-8 pr-3 text-xs text-[#3a2214] placeholder:text-[#a08667] focus:border-[#9e5d2c] focus:outline-none"
              />
            </div>

            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {filtered.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#c9a87c] bg-[#f8efd9]/80 p-4 text-center text-xs text-[#7a5233]">
                  {entries.length === 0 ? 'No journal entries yet. Write your first note!' : 'No matching entries found.'}
                </p>
              ) : (
                filtered.map((entry) => {
                  const moodMeta = MOOD_OPTIONS.find((m) => m.id === entry.mood) ?? MOOD_OPTIONS[0];
                  return (
                    <article
                      key={entry.id}
                      className={`rounded-xl border bg-[#fffaf0] p-3 shadow-sm ${
                        editingId === entry.id ? 'border-[#8f4f22] ring-1 ring-[#8f4f22]' : 'border-[#d8c09c]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#3a2214]">
                            {moodMeta.emoji} {entry.title}
                          </p>
                          <p className="text-[10px] font-mono text-[#825937]">
                            {entry.date} · {entry.author}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(entry)}
                            aria-label="Edit entry"
                            className="rounded-md p-1 text-[#6e4323] hover:bg-[#efe0c0]"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (editingId === entry.id) resetDraft();
                              onDeleteEntry(entry.id);
                            }}
                            aria-label="Delete entry"
                            className="rounded-md p-1 text-[#9b3d2f] hover:bg-[#f7dfd9]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-[11px] leading-relaxed text-[#4f311c]">
                        {entry.body}
                      </p>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
