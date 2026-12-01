import type { Artist, Playlist, Song } from '../types';

export function normalizeVietnamese(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function matchesSearchQuery(query: string, fields: Array<string | undefined>): boolean {
  const raw = query.normalize('NFC').toLowerCase().trim();
  if (!raw) return true;

  const normalizedQuery = normalizeVietnamese(raw);
  const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean);

  const combinedRaw = fields
    .filter((f): f is string => typeof f === 'string' && f.length > 0)
    .join(' ')
    .normalize('NFC')
    .toLowerCase();

  if (combinedRaw.includes(raw)) return true;

  const combinedNormalized = normalizeVietnamese(combinedRaw);
  return queryTokens.every((token) => combinedNormalized.includes(token));
}

export function searchCatalog(
  query: string,
  songs: Song[],
  artists: Artist[],
  playlists: Playlist[]
): {
  songs: Song[];
  artists: Artist[];
  playlists: Playlist[];
} {
  const trimmed = query.trim();
  if (!trimmed) {
    return { songs: [], artists: [], playlists: [] };
  }

  return {
    songs: songs.filter((s) =>
      matchesSearchQuery(trimmed, [
        s.title,
        s.artistName,
        s.genre,
        s.mood,
        s.description,
        s.lyrics,
      ])
    ),
    artists: artists.filter((a) =>
      matchesSearchQuery(trimmed, [a.name, a.roleLabel, a.city, a.bio])
    ),
    playlists: playlists.filter((p) =>
      matchesSearchQuery(trimmed, [p.title, p.moodOrGenre, p.description, p.curatorName])
    ),
  };
}
