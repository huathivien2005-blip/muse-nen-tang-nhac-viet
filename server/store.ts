import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Artist, Playlist, Song, User } from '../src/types';
import { INITIAL_ARTISTS, INITIAL_PLAYLISTS, INITIAL_SONGS } from './seedData';

export interface StoredUser extends User {
  passwordHash: string;
  passwordSalt: string;
}

export interface PlatformAnalytics {
  totalVisits: number;
  dailyVisits: Record<string, number>;
  dailyPlays: Record<string, number>;
}

export interface MuseDatabase {
  songs: Song[];
  playlists: Playlist[];
  artists: Artist[];
  users: StoredUser[];
  adminPasscodeHash: string | null;
  adminPasscodeSalt: string | null;
  adminEmail: string | null;
  analytics: PlatformAnalytics;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'muse-db.json');

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function createInitialDb(): MuseDatabase {
  return {
    songs: INITIAL_SONGS,
    playlists: INITIAL_PLAYLISTS,
    artists: INITIAL_ARTISTS,
    users: [],
    adminPasscodeHash: null,
    adminPasscodeSalt: null,
    adminEmail: null,
    analytics: {
      totalVisits: 0,
      dailyVisits: {},
      dailyPlays: {},
    },
  };
}

let cachedDb: MuseDatabase | null = null;

export function loadDb(): MuseDatabase {
  if (cachedDb) return cachedDb;

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDb();
    saveDb(initial);
    cachedDb = initial;
    return cachedDb;
  }

  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<MuseDatabase>;
    const cleanSongs = Array.isArray(parsed.songs)
      ? parsed.songs.filter(
          (s) => s.sourceType !== 'studio' && !s.sourceUrl?.startsWith('/api/audio/')
        )
      : [];
    const cleanPlaylists = Array.isArray(parsed.playlists)
      ? parsed.playlists.map((pl) => ({
          ...pl,
          songIds: Array.isArray(pl.songIds)
            ? pl.songIds.filter((id) => id !== 'muse-orig-1' && id !== 'muse-orig-2')
            : [],
        }))
      : INITIAL_PLAYLISTS;
    const rawAnalytics = parsed.analytics;
    cachedDb = {
      songs: cleanSongs.length > 0 ? cleanSongs : INITIAL_SONGS,
      playlists: cleanPlaylists.length > 0 ? cleanPlaylists : INITIAL_PLAYLISTS,
      artists:
        Array.isArray(parsed.artists) && parsed.artists.length > 0
          ? parsed.artists
          : INITIAL_ARTISTS,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      adminPasscodeHash: parsed.adminPasscodeHash ?? null,
      adminPasscodeSalt: parsed.adminPasscodeSalt ?? null,
      adminEmail: parsed.adminEmail ?? null,
      analytics: {
        totalVisits:
          typeof rawAnalytics?.totalVisits === 'number' && Number.isFinite(rawAnalytics.totalVisits)
            ? rawAnalytics.totalVisits
            : 0,
        dailyVisits:
          rawAnalytics?.dailyVisits && typeof rawAnalytics.dailyVisits === 'object'
            ? rawAnalytics.dailyVisits
            : {},
        dailyPlays:
          rawAnalytics?.dailyPlays && typeof rawAnalytics.dailyPlays === 'object'
            ? rawAnalytics.dailyPlays
            : {},
      },
    };
    return cachedDb;
  } catch {
    const fallback = createInitialDb();
    saveDb(fallback);
    cachedDb = fallback;
    return cachedDb;
  }
}

export function saveDb(db: MuseDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
  cachedDb = db;
}

export function sanitizeUser(user: StoredUser): User {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    artistBio: user.artistBio,
    favoriteSongIds: Array.isArray(user.favoriteSongIds) ? user.favoriteSongIds : [],
    createdAt: user.createdAt,
  };
}

export function isSafeMediaUrl(url: string): boolean {
  if (!url) return false;
  if (url.includes('..')) return false;
  if (
    url.startsWith('/api/uploads/covers/') ||
    url.startsWith('/api/uploads/audio/') ||
    url.startsWith('/src/assets/')
  ) {
    return true;
  }
  if (url.startsWith('svg-preset:')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
