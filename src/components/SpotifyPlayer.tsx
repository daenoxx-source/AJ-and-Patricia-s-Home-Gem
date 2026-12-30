import React, { useMemo, useState } from 'react';
import { Disc3, Minimize2, Music2, Play, X } from 'lucide-react';

import { DEFAULT_SPOTIFY_URL } from '../data/spotifyDefaults';

export { DEFAULT_SPOTIFY_URL };

const COZY_PRESETS: { label: string; url: string }[] = [
  { label: 'Lofi Beats', url: 'https://open.spotify.com/playlist/37i9dQZF1DWWQRwui0ExPn' },
  { label: 'Acoustic Chill', url: 'https://open.spotify.com/playlist/37i9dQZF1DX4E3UdUs7fUx' },
  { label: 'Jazz Vibes', url: 'https://open.spotify.com/playlist/37i9dQZF1DX0SM0LYsmbMT' },
  { label: 'Bossa Nova', url: 'https://open.spotify.com/playlist/37i9dQZF1DWV7EzJMK2FUI' },
];

/** Converts any Spotify share link or spotify: URI into an embeddable player URL */
export function toSpotifyEmbedUrl(raw: string): string | null {
  const input = raw.trim();
  if (!input) return null;

  // Already an embed URL
  if (input.includes('open.spotify.com/embed/')) {
    return input.includes('?') ? input : `${input}?utm_source=generator&theme=0`;
  }

  // spotify:track:ID or spotify:playlist:ID URI
  const uriMatch = input.match(/^spotify:(track|album|playlist|episode|show|artist):([a-zA-Z0-9]+)/);
  if (uriMatch) {
    return `https://open.spotify.com/embed/${uriMatch[1]}/${uriMatch[2]}?utm_source=generator&theme=0`;
  }

  // Standard https://open.spotify.com/(intl-xx/)?(track|album|playlist|...)/ID
  const urlMatch = input.match(
    /open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode|show|artist)\/([a-zA-Z0-9]+)/
  );
  if (urlMatch) {
    return `https://open.spotify.com/embed/${urlMatch[1]}/${urlMatch[2]}?utm_source=generator&theme=0`;
  }

  return null;
}

interface SpotifyPlayerProps {
  open: boolean;
  minimized: boolean;
  url: string;
  showMinimizedPill?: boolean;
  onChangeUrl: (url: string) => void;
  onMinimize: (minimized: boolean) => void;
  onClose: () => void;
}

export const SpotifyPlayer: React.FC<SpotifyPlayerProps> = ({
  open,
  minimized,
  url,
  showMinimizedPill = true,
  onChangeUrl,
  onMinimize,
  onClose,
}) => {
  const [draft, setDraft] = useState(url);
  const [error, setError] = useState('');

  const embedUrl = useMemo(() => toSpotifyEmbedUrl(url) ?? toSpotifyEmbedUrl(DEFAULT_SPOTIFY_URL)!, [url]);

  if (!open) return null;

  const applyUrl = (next: string) => {
    const valid = toSpotifyEmbedUrl(next);
    if (!valid) {
      setError('Paste a valid Spotify song, album, or playlist link.');
      return;
    }
    setError('');
    setDraft(next.trim());
    onChangeUrl(next.trim());
  };

  return (
    <>
      {/* Minimized floating pill so Spotify continues playing uninterrupted */}
      {minimized && showMinimizedPill && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-[#121212]/95 border border-[#1ed760]/60 px-3.5 py-2 shadow-xl text-xs font-mono text-amber-50">
          <Disc3 className="w-4 h-4 text-[#1ed760] animate-spin" style={{ animationDuration: '3s' }} />
          <button type="button" onClick={() => onMinimize(false)} className="hover:text-[#1ed760] transition">
            Music Playing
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

      {/* Main panel stays mounted (hidden when minimized) so playback never stops */}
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
