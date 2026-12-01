import React, { useState } from 'react';
import { Disc3 } from 'lucide-react';

interface CoverArtProps {
  src: string;
  alt: string;
  title: string;
  artist?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const PALETTES: Record<string, { bg: string; accent: string; ring: string }> = {
  rose: {
    bg: 'from-pink-100 via-fuchsia-50 to-purple-100',
    accent: '#DB2777',
    ring: 'border-pink-200',
  },
  violet: {
    bg: 'from-purple-100 via-violet-50 to-pink-100',
    accent: '#9333EA',
    ring: 'border-purple-200',
  },
  plum: {
    bg: 'from-rose-100 via-pink-50 to-purple-100',
    accent: '#BE185D',
    ring: 'border-rose-200',
  },
  twilight: {
    bg: 'from-fuchsia-100 via-purple-50 to-pink-50',
    accent: '#A21CAF',
    ring: 'border-fuchsia-200',
  },
  berry: {
    bg: 'from-pink-100 via-rose-50 to-fuchsia-100',
    accent: '#E11D48',
    ring: 'border-pink-200',
  },
  lavender: {
    bg: 'from-violet-100 via-purple-50 to-rose-50',
    accent: '#7C3AED',
    ring: 'border-violet-200',
  },
};

function getPaletteKey(title: string): string {
  const keys = Object.keys(PALETTES);
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  }
  return keys[hash % keys.length];
}

export const CoverArt: React.FC<CoverArtProps> = ({
  src,
  alt,
  title,
  artist,
  className = '',
  size = 'md',
}) => {
  const [failed, setFailed] = useState(false);

  const isSvgPreset = !src || src.startsWith('svg-preset:');
  const presetKey = src?.startsWith('svg-preset:')
    ? src.replace('svg-preset:', '')
    : getPaletteKey(title);
  const palette = PALETTES[presetKey] || PALETTES.rose;

  if (!isSvgPreset && !failed) {
    return (
      <div className={`relative overflow-hidden bg-pink-50 ${className}`}>
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  const showFullText = size !== 'sm';

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden bg-gradient-to-br ${palette.bg} p-3 border ${palette.ring} ${className}`}
      aria-label={alt}
    >
      <svg
        viewBox="0 0 120 120"
        className="pointer-events-none absolute -right-6 -bottom-6 h-4/5 w-4/5 opacity-25"
        aria-hidden="true"
      >
        <circle cx="60" cy="60" r="54" fill="none" stroke={palette.accent} strokeWidth="1.4" />
        <circle cx="60" cy="60" r="42" fill="none" stroke={palette.accent} strokeWidth="1" />
        <circle cx="60" cy="60" r="30" fill="none" stroke={palette.accent} strokeWidth="1" />
        <circle cx="60" cy="60" r="14" fill={palette.accent} fillOpacity="0.25" />
      </svg>

      <div className="relative z-10 flex items-center justify-between text-pink-700">
        <Disc3 className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} />
        {showFullText && (
          <span className="font-mono text-[10px] font-medium tracking-wider text-purple-700/75">
            MUSE
          </span>
        )}
      </div>

      {showFullText && (
        <div className="relative z-10 min-w-0">
          <p className="line-clamp-2 font-display text-sm font-semibold leading-tight text-[#1A1026]">
            {title}
          </p>
          {artist && (
            <p className="mt-1 truncate text-[11px] font-medium text-[#5B4B73]">{artist}</p>
          )}
        </div>
      )}
    </div>
  );
};
