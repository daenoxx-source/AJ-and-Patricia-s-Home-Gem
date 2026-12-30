import React, { useEffect, useMemo, useState } from 'react';
import { Disc3, Minimize2, Music2, Pause, Play, RefreshCw, X } from 'lucide-react';

import { DEFAULT_SPOTIFY_URL } from '../data/spotifyDefaults';

export { DEFAULT_SPOTIFY_URL };

export interface MusicSyncState {
  url: string;
  open: boolean;
  playing: boolean;
  positionSec: number;
  updatedAt: number;
  controllerId: string;
}

const DEFAULT_DURATION_SEC = 210; // 3m30s scrub fallback when Spotify iframe does not expose track length

const COZY_PRESETS: { label: string; url: string }[] = [
  { label: 'Lofi Beats', url: 'https://open.spotify.com/playlist/37i9dQZF1DWWQRwui0ExPn' },
  { label: 'Acoustic Chill', url: 'https://open.spotify.com/playlist/37i9dQZF1DX4E3UdUs7fUx' },
  { label: 'Jazz Vibes', url: 'https://open.spotify.com/playlist/37i9dQZF1DX0SM0LYsmbMT' },
  { label: 'Bossa Nova', url: 'https://open.spotify.com/playlist/37i9dQZF1DWV7EzJMK2FUI' },
];

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

/** Converts any Spotify share link or spotify: URI into an embeddable player URL with optional start offset */
export function toSpotifyEmbedUrl(raw: string, startSec?: number): string | null {
  const input = raw.trim();
  if (!input) return null;

  const appendStart = (base: string) => {
    const clean = Math.max(0, Math.floor(startSec ?? 0));
    if (clean <= 0) return base;
    return base.includes('?') ? `${base}&t=${clean}` : `${base}?t=${clean}`;
  };

  if (input.includes('open.spotify.com/embed/')) {
    const base = input.includes('?') ? input : `${input}?utm_source=generator&theme=0`;
    return appendStart(base);
  }

  const uriMatch = input.match(/^spotify:(track|album|playlist|episode|show|artist):([a-zA-Z0-9]+)/);
  if (uriMatch) {
    return appendStart(`https://open.spotify.com/embed/${uriMatch[1]}/${uriMatch[2]}?utm_source=generator&theme=0`);
  }

  const urlMatch = input.match(
    /open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode|show|artist)\/([a-zA-Z0-9]+)/
  );
  if (urlMatch) {
    return appendStart(`https://open.spotify.com/embed/${urlMatch[1]}/${urlMatch[2]}?utm_source=generator&theme=0`);
  }

  return null;
}

interface SpotifyPlayerProps {
  open: boolean;
  minimized: boolean;
  url: string;
  playing?: boolean;
  positionSec?: number;
  updatedAt?: number;
  showMinimizedPill?: boolean;
  onChangeUrl: (url: string) => void;
  onTogglePlay?: (playing: boolean, positionSec: number) => void;
  onSeek?: (positionSec: number) => void;
  onSyncNow?: (positionSec: number) => void;
  onMinimize: (minimized: boolean) => void;
  onClose: () => void;
}

export const SpotifyPlayer: React.FC<SpotifyPlayerProps> = ({
  open,
  minimized,
  url,
  playing = false,
  positionSec = 0,
  updatedAt = 0,
  showMinimizedPill = true,
  onChangeUrl,
  onTogglePlay,
  onSeek,
  onSyncNow,
  onMinimize,
  onClose,
}) => {
  const [draft, setDraft] = useState(url);
  const [error, setError] = useState('');
  const [embedSeekSec, setEmbedSeekSec] = useState(0);
  const [liveSec, setLiveSec] = useState(positionSec);

  // Sync ticking elapsed timer with shared playback clock & drift correction
  useEffect(() => {
    const computeElapsed = () => {
      if (!playing) return positionSec;
      const elapsed = updatedAt > 0 ? Math.max(0, (Date.now() - updatedAt) / 1000) : 0;
      return Math.min(DEFAULT_DURATION_SEC, positionSec + elapsed);
    };
    setLiveSec(computeElapsed());
    if (!playing) return;
    const id = window.setInterval(() => {
      setLiveSec(computeElapsed());
    }, 500);
    return () => window.clearInterval(id);
  }, [playing, positionSec, updatedAt]);

  // Reload iframe only when URL or an explicit seek/Sync Now occurs
  const embedUrl = useMemo(
    () => toSpotifyEmbedUrl(url, embedSeekSec) ?? toSpotifyEmbedUrl(DEFAULT_SPOTIFY_URL, embedSeekSec)!,
    [url, embedSeekSec],
  );

  if (!open) return null;

  const applyUrl = (next: string) => {
    const valid = toSpotifyEmbedUrl(next);
    if (!valid) {
      setError('Paste a valid Spotify song, album, or playlist link.');
      return;
    }
    setError('');
    setDraft(next.trim());
    setEmbedSeekSec(0);
    onChangeUrl(next.trim());
  };

  return (
    <>
      {minimized && showMinimizedPill && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-[#121212]/95 border border-[#1ed760]/60 px-3.5 py-2 shadow-xl text-xs font-mono text-amber-50">
          <Disc3 className={`w-4 h-4 text-[#1ed760] ${playing ? 'animate-spin' : ''}`} style={{ animationDuration: '3s' }} />
          <button type="button" onClick={() => onMinimize(false)} className="hover:text-[#1ed760] transition">
            {playing ? `Playing · ${formatTime(liveSec)}` : `Paused · ${formatTime(liveSec)}`}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close music player"
            className="text-amber-100/70 hover:text-white ml-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div
        data-spotify-player
        className={`fixed bottom-[68px] lg:left-[262px] max-lg:left-3 max-lg:bottom-[154px] z-30 w-[330px] max-w-[calc(100vw-24px)] rounded-2xl bg-[#181512]/95 border border-[#1ed760]/50 shadow-2xl p-3 space-y-2.5 backdrop-blur-md transition-all ${
          minimized ? 'hidden' : 'block'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Music2 className="w-4 h-4 text-[#1ed760] shrink-0" />
            <span className="text-xs font-bold text-amber-100 truncate">Classic Music Player</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onMinimize(true)}
              aria-label="Minimize music player"
              title="Minimize (keeps playing)"
              className="p-1 rounded-lg text-amber-200/80 hover:text-white hover:bg-white/10"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close music player"
              title="Close player"
              className="p-1 rounded-lg text-amber-200/80 hover:text-white hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <iframe
          key={embedUrl}
          title="Music Player"
          src={embedUrl}
          width="100%"
          height="152"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          className="rounded-xl border border-white/10 bg-[#121212]"
        />

        {/* Shared live playback transport (Play/Pause, scrub bar, Sync Now) */}
        <div className="rounded-xl border border-white/10 bg-black/35 px-2.5 py-2 space-y-1.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onTogglePlay?.(!playing, Math.floor(liveSec))}
              aria-label={playing ? 'Pause shared music' : 'Play shared music'}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1ed760] text-[#121212] hover:bg-[#1fdf64]"
            >
              {playing ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            </button>
            <input
              type="range"
              min={0}
              max={DEFAULT_DURATION_SEC}
              step={1}
              value={Math.floor(liveSec)}
              aria-label="Music playback position"
              onChange={(e) => {
                const next = Number(e.target.value);
                setLiveSec(next);
              }}
              onMouseUp={(e) => {
                const next = Number((e.target as HTMLInputElement).value);
                setEmbedSeekSec(next);
                onSeek?.(next);
              }}
              onTouchEnd={(e) => {
                const next = Number((e.target as HTMLInputElement).value);
                setEmbedSeekSec(next);
                onSeek?.(next);
              }}
              className="flex-1 accent-[#1ed760] h-1.5 cursor-pointer"
            />
            <span className="w-9 text-right text-[10px] font-mono text-amber-100/80">
              {formatTime(liveSec)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-amber-200/70">
            <span>{playing ? 'Synced · Playing' : 'Synced · Paused'}</span>
            <button
              type="button"
              onClick={() => {
                const target = Math.floor(liveSec);
                setEmbedSeekSec(target);
                onSyncNow?.(target);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[#1ed760]/40 bg-[#1ed760]/10 px-1.5 py-0.5 text-[#1ed760] hover:bg-[#1ed760]/20"
            >
              <RefreshCw className="w-2.5 h-2.5" /> Sync Now
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          {COZY_PRESETS.map((preset) => {
            const active = url.trim() === preset.url;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyUrl(preset.url)}
                className={`px-2 py-1 rounded-lg text-[10px] font-mono transition ${
                  active
                    ? 'bg-[#1ed760] text-[#121212] font-bold'
                    : 'bg-white/10 text-amber-100 hover:bg-white/20'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyUrl(draft);
          }}
          className="flex items-center gap-1.5"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Paste music link (song/playlist)..."
            className="flex-1 min-w-0 bg-black/40 border border-amber-300/25 rounded-xl px-2.5 py-1.5 text-[11px] font-mono text-amber-50 focus:outline-none focus:border-[#1ed760]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 bg-[#1ed760] hover:bg-[#1fdf64] text-[#121212] font-bold text-[11px] px-2.5 py-1.5 rounded-xl shrink-0"
          >
            <Play className="w-3 h-3 fill-current" />
            Play
          </button>
        </form>
        {error && <p className="text-[10px] font-mono text-rose-300">{error}</p>}
      </div>
    </>
  );
};
