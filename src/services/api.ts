import type { AdminStats, AiRecommendationResult, Artist, Playlist, Song, User } from '../types';

let memoryAuthToken: string | null = null;

export function setMemoryAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Đã có lỗi xảy ra khi kết nối máy chủ.');
  }
  return data as T;
}

export interface CatalogResponse {
  songs: Song[];
  playlists: Playlist[];
  artists: Artist[];
  adminClaimed: boolean;
  hasEnvAdminPasscode: boolean;
  user: User | null;
}

export async function fetchCatalog(): Promise<CatalogResponse> {
  return apiFetch<CatalogResponse>('/api/catalog');
}

export async function registerAccount(payload: {
  username: string;
  email: string;
  password: string;
  displayName: string;
  role: 'listener' | 'artist';
  artistBio?: string;
}): Promise<{ user: User; token: string }> {
  const res = await apiFetch<{ user: User; token: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setMemoryAuthToken(res.token);
  return res;
}

export async function loginAccount(payload: {
  identifier: string;
  password: string;
}): Promise<{ user: User; token: string }> {
  const res = await apiFetch<{ user: User; token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setMemoryAuthToken(res.token);
  return res;
}

export async function claimAdminAccess(payload: {
  email: string;
  displayName: string;
  passcode: string;
}): Promise<{ user: User; token: string }> {
  const res = await apiFetch<{ user: User; token: string }>('/api/auth/claim-admin', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setMemoryAuthToken(res.token);
  return res;
}

export async function loginAdminAccess(payload: {
  passcode: string;
}): Promise<{ user: User; token: string }> {
  const res = await apiFetch<{ user: User; token: string }>('/api/auth/login-admin', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setMemoryAuthToken(res.token);
  return res;
}

export async function logoutAccount(): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  setMemoryAuthToken(null);
}

export async function createSong(payload: {
  title: string;
  artistName: string;
  sourceUrl: string;
  embedUrl: string;
  coverUrl: string;
  genre: Song['genre'];
  mood: Song['mood'];
  bpm: number;
  durationSec?: number;
  description: string;
  lyrics?: string;
  isOriginalGroupWork?: boolean;
}): Promise<{ song: Song; artist?: Artist }> {
  return apiFetch<{ song: Song; artist?: Artist }>('/api/songs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteSong(songId: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/songs/${encodeURIComponent(songId)}`, {
    method: 'DELETE',
  });
}

export async function toggleFavoriteSong(songId: string): Promise<{ favoriteSongIds: string[]; likes: number }> {
  return apiFetch<{ favoriteSongIds: string[]; likes: number }>(
    `/api/favorites/${encodeURIComponent(songId)}`,
    { method: 'POST' }
  );
}

export async function recordSongPlay(songId: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/songs/${encodeURIComponent(songId)}/play`, {
    method: 'POST',
  }).catch(() => {});
}

export async function recordPlatformVisit(): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/analytics/visit', {
    method: 'POST',
  }).catch(() => {});
}

export async function fetchAdminStats(): Promise<AdminStats> {
  return apiFetch<AdminStats>('/api/admin/stats');
}

export async function createPlaylist(payload: {
  title: string;
  moodOrGenre: string;
  description: string;
  coverUrl: string;
  songIds: string[];
}): Promise<{ playlist: Playlist }> {
  return apiFetch<{ playlist: Playlist }>('/api/playlists', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function askAiMoodRecommendation(payload: {
  moodPrompt: string;
  preferredGenre?: string;
}): Promise<AiRecommendationResult> {
  return apiFetch<AiRecommendationResult>('/api/ai/recommend', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Không thể đọc tệp ảnh.'));
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}

function compressCoverImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedTypes.has(file.type)) {
      reject(new Error('Vui lòng chọn ảnh định dạng JPG, PNG hoặc WebP.'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 960;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        void readFileAsDataUrl(file).then(resolve).catch(reject);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      const dataUrl = canvas.toDataURL(outputMime, 0.88);
      resolve(dataUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể xử lý tệp ảnh này.'));
    };
    img.src = objectUrl;
  });
}

export async function uploadCoverImage(file: File): Promise<{ url: string }> {
  const dataUrl = await compressCoverImage(file);
  return apiFetch<{ url: string }>('/api/uploads/cover', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
}

function readAudioDuration(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const d = Number.isFinite(audio.duration) && audio.duration >= 10 ? Math.round(audio.duration) : undefined;
      URL.revokeObjectURL(objectUrl);
      resolve(d);
    };
    audio.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(undefined);
    };
    audio.src = objectUrl;
  });
}

export async function uploadAudioMp3(file: File): Promise<{ url: string; durationSec?: number }> {
  const isMp3Mime = file.type === 'audio/mpeg' || file.type === 'audio/mp3' || file.type === '';
  const isMp3Ext = file.name.toLowerCase().endsWith('.mp3');
  if (!isMp3Ext && !isMp3Mime) {
    throw new Error('Vui lòng chọn tệp âm thanh định dạng MP3.');
  }
  if (file.size === 0 || file.size > 15 * 1024 * 1024) {
    throw new Error('Dung lượng tệp MP3 tối đa là 15 MB.');
  }

  const durationSec = await readAudioDuration(file);
  const headers: Record<string, string> = {
    'Content-Type': 'audio/mpeg',
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }

  const res = await fetch('/api/uploads/audio', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: file,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || 'Không thể tải tệp MP3 lên.');
  }
  return { url: (data as { url: string }).url, durationSec };
}

