import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Disc3, Play, Search, UserRound, X } from 'lucide-react';
import type { Artist, Playlist, Song } from '../types';
import { searchCatalog } from '../utils/searchUtils';
import { CoverArt } from './CoverArt';
import { usePlayer } from '../context/PlayerContext';

interface SearchModalProps {
  isOpen: boolean;
  songs: Song[];
  artists: Artist[];
  playlists: Playlist[];
  onClose: () => void;
  onSelectSong: (song: Song) => void;
  onSelectArtist: (artistId: string) => void;
  onSelectPlaylist: (playlistId: string) => void;
  onOpenDiscoverWithQuery: (query: string) => void;
}

type SearchScope = 'all' | 'songs' | 'artists' | 'playlists';

const QUICK_SUGGESTIONS = [
  'Ngọt',
  'Vũ.',
  'Cá Hồi Hoang',
  'Indie Pop',
  'Nhạc Sinh Viên',
  'Đêm mưa',
  'Sáng tác gốc',
];

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  songs,
  artists,
  playlists,
  onClose,
  onSelectSong,
  onSelectArtist,
  onSelectPlaylist,
  onOpenDiscoverWithQuery,
}) => {
  const { playSong } = usePlayer();
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const results = useMemo(
    () => searchCatalog(query, songs, artists, playlists),
    [query, songs, artists, playlists]
  );

  if (!isOpen) return null;

  const hasQuery = query.trim().length > 0;
  const totalCount =
    results.songs.length + results.artists.length + results.playlists.length;

  const showArtists = scope === 'all' || scope === 'artists';
  const showSongs = scope === 'all' || scope === 'songs';
  const showPlaylists = scope === 'all' || scope === 'playlists';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#1A1026]/55 px-4 pt-12 pb-6 backdrop-blur-sm sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm trên MUSE"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-pink-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-pink-100 px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-pink-600" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm bài hát, nghệ sĩ, playlist, thể loại hoặc lời bài hát..."
            className="min-w-0 flex-1 bg-transparent text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:outline-none"
          />
          {hasQuery && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-md px-2 py-1 text-xs font-medium text-[#6E5C85] hover:bg-pink-50 hover:text-pink-700"
            >
              Xóa
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-purple-200 text-[#5B4B73] hover:bg-pink-50 hover:text-[#1A1026]"
            aria-label="Đóng tìm kiếm"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scope Filter Tabs */}
        <div className="flex items-center justify-between gap-3 border-b border-pink-100 bg-[#FAF6FC] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: `Tất cả${hasQuery ? ` (${totalCount})` : ''}` },
              { id: 'songs', label: `Bài hát${hasQuery ? ` (${results.songs.length})` : ''}` },
              { id: 'artists', label: `Nghệ sĩ${hasQuery ? ` (${results.artists.length})` : ''}` },
              { id: 'playlists', label: `Playlist${hasQuery ? ` (${results.playlists.length})` : ''}` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScope(item.id as SearchScope)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  scope === item.id
                    ? 'bg-gradient-to-r from-pink-600 to-purple-600 text-white'
                    : 'text-[#5B4B73] hover:bg-white hover:text-[#1A1026]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <span className="hidden sm:inline text-[11px] text-[#6E5C85]">
            Hỗ trợ gõ không dấu
          </span>
        </div>

        {/* Results Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {!hasQuery ? (
            <div className="space-y-4 py-2">
              <div>
                <p className="text-xs font-semibold text-[#3D2E54]">
                  Gợi ý tìm kiếm nhanh
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {QUICK_SUGGESTIONS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className="rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 py-1.5 text-xs font-medium text-[#3D2E54] hover:border-pink-300 hover:bg-pink-50 hover:text-pink-700 transition-colors"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-pink-100 pt-4">
                <p className="text-xs font-semibold text-[#3D2E54]">
                  Nghệ sĩ nổi bật trên MUSE
                </p>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {artists.slice(0, 4).map((artist) => (
                    <button
                      key={artist.id}
                      type="button"
                      onClick={() => {
                        onSelectArtist(artist.id);
                        onClose();
                      }}
                      className="flex items-center gap-3 rounded-xl border border-purple-100 bg-[#FAF6FC] p-2.5 text-left hover:border-pink-300 hover:bg-pink-50/60 transition-colors"
                    >
                      <CoverArt
                        src={artist.avatarUrl}
                        alt={artist.name}
                        title={artist.name}
                        size="sm"
                        className="h-10 w-10 shrink-0 rounded-lg"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#1A1026]">
                          {artist.name}
                        </p>
                        <p className="truncate text-[11px] text-[#6E5C85]">
                          {artist.roleLabel}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : totalCount === 0 ? (
            <div className="py-10 text-center">
              <p className="font-display text-base font-semibold text-[#1A1026]">
                Không tìm thấy kết quả cho "{query.trim()}"
              </p>
              <p className="mt-1 text-xs text-[#6E5C85]">
                Thử tìm theo tên nghệ sĩ, tên bài hát, thể loại hoặc từ khóa không dấu.
              </p>
            </div>
          ) : (
            <>
              {/* Matching Artists */}
              {showArtists && results.artists.length > 0 && (
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-pink-700">
                    <UserRound className="h-3.5 w-3.5" />
                    Nghệ sĩ ({results.artists.length})
                  </h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {results.artists.slice(0, 6).map((artist) => (
                      <button
                        key={artist.id}
                        type="button"
                        onClick={() => {
                          onSelectArtist(artist.id);
                          onClose();
                        }}
                        className="flex items-center gap-3 rounded-xl border border-purple-100 bg-[#FAF6FC] p-2.5 text-left hover:border-pink-300 hover:bg-pink-50/70 transition-colors"
                      >
                        <CoverArt
                          src={artist.avatarUrl}
                          alt={artist.name}
                          title={artist.name}
                          size="sm"
                          className="h-11 w-11 shrink-0 rounded-lg"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#1A1026]">
                            {artist.name}
                          </p>
                          <p className="truncate text-[11px] text-[#6E5C85]">
                            {artist.roleLabel}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Matching Songs */}
              {showSongs && results.songs.length > 0 && (
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-pink-700">
                      Bài hát ({results.songs.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenDiscoverWithQuery(query.trim());
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-700 hover:underline"
                    >
                      Mở trong Khám phá
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {results.songs.slice(0, 10).map((song) => (
                      <div
                        key={song.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-purple-100 bg-white px-3 py-2 hover:border-pink-300 hover:bg-[#FDF9FC] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSong(song);
                            onClose();
                          }}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <CoverArt
                            src={song.coverUrl}
                            alt={song.title}
                            title={song.title}
                            size="sm"
                            className="h-10 w-10 shrink-0 rounded-lg"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-[#1A1026]">
                              {song.title}
                            </p>
                            <p className="truncate text-[11px] text-[#6E5C85]">
                              {song.artistName} · {song.genre} · {song.bpm} BPM
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playSong(song, results.songs);
                            onClose();
                          }}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-pink-600 to-purple-600 text-white hover:from-pink-500 hover:to-purple-500"
                          aria-label={`Phát ${song.title}`}
                        >
                          <Play className="h-3.5 w-3.5 fill-white ml-0.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Matching Playlists */}
              {showPlaylists && results.playlists.length > 0 && (
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-pink-700">
                    <Disc3 className="h-3.5 w-3.5" />
                    Playlist ({results.playlists.length})
                  </h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {results.playlists.slice(0, 6).map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => {
                          onSelectPlaylist(pl.id);
                          onClose();
                        }}
                        className="flex items-center gap-3 rounded-xl border border-purple-100 bg-[#FAF6FC] p-2.5 text-left hover:border-pink-300 hover:bg-pink-50/70 transition-colors"
                      >
                        <CoverArt
                          src={pl.coverUrl}
                          alt={pl.title}
                          title={pl.title}
                          size="sm"
                          className="h-11 w-11 shrink-0 rounded-lg"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#1A1026]">
                            {pl.title}
                          </p>
                          <p className="truncate text-[11px] text-[#6E5C85]">
                            {pl.moodOrGenre} · {pl.songIds.length} bài
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
