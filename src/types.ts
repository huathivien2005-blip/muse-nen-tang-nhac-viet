export type SongSourceType = 'youtube' | 'soundcloud' | 'mp3' | 'studio';

export type Genre =
  | 'Indie Pop'
  | 'Lo-fi / Acoustic'
  | 'Underground / Rap'
  | 'Rock / Alternative'
  | 'Nhạc Sinh Viên'
  | 'Sáng tác gốc';

export type Mood =
  | 'Chill đêm khuya'
  | 'Thanh xuân rực rỡ'
  | 'Sâu lắng suy tư'
  | 'Năng lượng đường phố'
  | 'Mộc mạc sinh viên';

export interface Song {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  sourceUrl: string;
  embedUrl: string;
  sourceType: SongSourceType;
  coverUrl: string;
  genre: Genre;
  mood: Mood;
  bpm: number;
  durationSec: number;
  description: string;
  lyrics?: string;
  isOriginalGroupWork?: boolean;
  plays: number;
  likes: number;
  releaseDate: string;
  isTrending?: boolean;
  isNewRelease?: boolean;
  uploadedByUserId?: string;
  uploadedByRole?: 'admin' | 'artist' | 'listener' | 'seed';
  createdAt: string;
}

export interface Playlist {
  id: string;
  title: string;
  moodOrGenre: string;
  description: string;
  coverUrl: string;
  songIds: string[];
  curatorName: string;
  createdAt: string;
}

export interface Artist {
  id: string;
  name: string;
  roleLabel: string;
  city: string;
  bio: string;
  avatarUrl: string;
  followers: number;
  verifiedIndie: boolean;
}

export interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  role: 'listener' | 'artist' | 'admin';
  artistBio?: string;
  favoriteSongIds: string[];
  createdAt: string;
}

export interface AiRecommendationResult {
  moodSummary: string;
  curatorNote: string;
  recommendedSongs: Array<{
    songId: string;
    reason: string;
  }>;
}

export interface AdminStats {
  generatedAt: string;
  visits: {
    totalVisits: number;
    todayVisits: number;
    last7Days: Array<{
      date: string;
      label: string;
      visits: number;
      plays: number;
      registrations: number;
    }>;
  };
  registrations: {
    totalUsers: number;
    listenerCount: number;
    artistCount: number;
    adminCount: number;
    todayRegistrations: number;
    recentUsers: Array<{
      id: string;
      displayName: string;
      role: 'listener' | 'artist' | 'admin';
      createdAt: string;
    }>;
  };
  content: {
    totalPlays: number;
    todayPlays: number;
    totalLikes: number;
    totalSongs: number;
    communityUploadedSongs: number;
    originalGroupSongs: number;
    totalPlaylists: number;
    totalArtists: number;
    topSongs: Array<{
      id: string;
      title: string;
      artistName: string;
      genre: Genre;
      plays: number;
      likes: number;
      sourceType: SongSourceType;
    }>;
    genreBreakdown: Array<{
      genre: Genre;
      songCount: number;
      plays: number;
    }>;
  };
}

