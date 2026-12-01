import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Disc3,
  Heart,
  ListPlus,
  Play,
  Radio,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { Artist, Genre, Playlist, Song, User } from './types';
import { fetchCatalog, recordPlatformVisit, toggleFavoriteSong } from './services/api';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { Navbar, type PageTab } from './components/Navbar';
import { SongCard } from './components/SongCard';
import { SongDetailModal } from './components/SongDetailModal';
import { AuthModal } from './components/AuthModal';
import { PlayerBar } from './components/PlayerBar';
import { UploadStudio } from './components/UploadStudio';
import { AiMoodPanel } from './components/AiMoodPanel';
import { CoverArt } from './components/CoverArt';
import { SearchModal } from './components/SearchModal';
import { matchesSearchQuery } from './utils/searchUtils';

const GENRE_FILTERS: Array<'Tất cả' | Genre> = [
  'Tất cả',
  'Indie Pop',
  'Lo-fi / Acoustic',
  'Underground / Rap',
  'Rock / Alternative',
  'Nhạc Sinh Viên',
  'Sáng tác gốc',
];

type BpmFilter = 'all' | 'slow' | 'medium' | 'fast';
type DiscoverTab = 'all' | 'trending' | 'new' | 'original';

let hasRecordedPageVisit = false;

function MuseAppContent() {
  const { currentSong, playSong, startAutoRadio, addToQueue, setAllSongsRef } = usePlayer();

  const [activeTab, setActiveTab] = useState<PageTab>('home');
  const [songs, setSongs] = useState<Song[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [guestFavorites, setGuestFavorites] = useState<string[]>([]);
  const [adminClaimed, setAdminClaimed] = useState(false);
  const [hasEnvAdminPasscode, setHasEnvAdminPasscode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [selectedSong, setSelectedSong] = useState<Song | null>(null);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [selectedArtistId, setSelectedArtistId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [discoverTab, setDiscoverTab] = useState<DiscoverTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [artistSearchQuery, setArtistSearchQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState<'Tất cả' | Genre>('Tất cả');
  const [bpmFilter, setBpmFilter] = useState<BpmFilter>('all');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  useEffect(() => {
    let active = true;
    if (!hasRecordedPageVisit) {
      hasRecordedPageVisit = true;
      void recordPlatformVisit();
    }
    fetchCatalog()
      .then((data) => {
        if (!active) return;
        setSongs(data.songs);
        setPlaylists(data.playlists);
        setArtists(data.artists);
        setUser(data.user);
        setAdminClaimed(data.adminClaimed);
        setHasEnvAdminPasscode(data.hasEnvAdminPasscode);
        setAllSongsRef(data.songs);
        if (data.playlists[0]) {
          setSelectedPlaylistId(data.playlists[0].id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu nền tảng.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [setAllSongsRef]);

  useEffect(() => {
    setAllSongsRef(songs);
  }, [songs, setAllSongsRef]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const favoriteSongIds = user ? user.favoriteSongIds : guestFavorites;

  const handleToggleFavorite = async (songId: string) => {
    if (!user) {
      setGuestFavorites((prev) =>
        prev.includes(songId) ? prev.filter((id) => id !== songId) : [songId, ...prev]
      );
      showToast('Đã lưu tạm vào Yêu thích. Đăng nhập để đồng bộ vĩnh viễn vào tài khoản.');
      return;
    }

    try {
      const res = await toggleFavoriteSong(songId);
      setUser((prev) => (prev ? { ...prev, favoriteSongIds: res.favoriteSongIds } : null));
      setSongs((prev) =>
        prev.map((s) => (s.id === songId ? { ...s, likes: res.likes } : s))
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể cập nhật yêu thích.');
    }
  };

  const handleSelectArtistByName = (artistName: string) => {
    const match = artists.find(
      (a) => a.name.toLowerCase() === artistName.toLowerCase()
    );
    if (match) {
      setSelectedArtistId(match.id);
      setActiveTab('artists');
    } else {
      setSearchQuery(artistName);
      setActiveTab('discover');
    }
  };

  const filteredDiscoverSongs = useMemo(() => {
    return songs.filter((song) => {
      if (discoverTab === 'trending' && !song.isTrending && song.plays < 40000) return false;
      if (discoverTab === 'new' && !song.isNewRelease) return false;
      if (discoverTab === 'original' && !song.isOriginalGroupWork) return false;

      if (genreFilter !== 'Tất cả' && song.genre !== genreFilter) return false;

      if (bpmFilter === 'slow' && song.bpm >= 85) return false;
      if (bpmFilter === 'medium' && (song.bpm < 85 || song.bpm > 115)) return false;
      if (bpmFilter === 'fast' && song.bpm <= 115) return false;

      if (searchQuery.trim()) {
        const matched = matchesSearchQuery(searchQuery, [
          song.title,
          song.artistName,
          song.genre,
          song.mood,
          song.description,
          song.lyrics,
        ]);
        if (!matched) return false;
      }

      return true;
    });
  }, [songs, discoverTab, genreFilter, bpmFilter, searchQuery]);

  const trendingSongs = useMemo(
    () => [...songs].sort((a, b) => b.plays - a.plays).slice(0, 8),
    [songs]
  );

  const newReleaseSongs = useMemo(
    () =>
      songs
        .filter(
          (s) =>
            s.isNewRelease ||
            s.uploadedByRole === 'admin' ||
            s.uploadedByRole === 'artist' ||
            s.uploadedByRole === 'listener'
        )
        .slice(0, 8),
    [songs]
  );

  const originalGroupSongs = useMemo(
    () => songs.filter((s) => s.isOriginalGroupWork),
    [songs]
  );

  const favoriteSongs = useMemo(
    () => songs.filter((s) => favoriteSongIds.includes(s.id)),
    [songs, favoriteSongIds]
  );

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) || playlists[0] || null,
    [playlists, selectedPlaylistId]
  );

  const activeArtist = useMemo(
    () => artists.find((a) => a.id === selectedArtistId) || null,
    [artists, selectedArtistId]
  );

  const handleNavigate = (tab: PageTab) => {
    setActiveTab(tab);
    if (tab !== 'artists') {
      setSelectedArtistId(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className={`min-h-screen bg-white text-[#1A1026] ${currentSong ? 'pb-28' : 'pb-12'}`}>
      <Navbar
        activeTab={activeTab}
        onNavigate={handleNavigate}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenSearch={() => setSearchModalOpen(true)}
      />

      {toastMessage && (
        <div className="fixed top-20 right-4 z-50 max-w-sm rounded-xl border border-pink-200 bg-white/95 px-4 py-3 text-xs font-medium text-[#1A1026] shadow-xl backdrop-blur-md">
          {toastMessage}
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {loading && (
          <div className="space-y-6 py-8">
            <div className="h-72 animate-pulse rounded-2xl bg-[#FAF6FC]" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-64 animate-pulse rounded-2xl bg-[#FAF6FC]" />
              ))}
            </div>
          </div>
        )}

        {loadError && !loading && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
            {loadError}
          </div>
        )}

        {!loading && !loadError && activeTab === 'home' && (
          <div className="space-y-12">
            {/* Hero Split Section */}
            <section className="grid items-stretch gap-6 lg:grid-cols-12">
              <div className="flex flex-col justify-between rounded-2xl border border-pink-100 bg-gradient-to-br from-[#FDF7FB] via-white to-[#F7F1FD] p-7 sm:p-10 lg:col-span-7">
                <div>
                  <p className="text-xs font-semibold text-pink-700">
                    Nền tảng nhạc Việt độc lập · Indie, Underground & Sinh viên
                  </p>
                  <h1 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight text-[#1A1026] sm:text-5xl">
                    Thanh âm tự do của thế hệ nghệ sĩ trẻ Việt Nam
                  </h1>
                  <p className="mt-4 max-w-xl text-base leading-relaxed text-[#5B4B73]">
                    Lắng nghe những bản thu mộc mạc từ phòng trọ sinh viên, các ban nhạc indie đường phố đến những sản phẩm sáng tác gốc của chính bạn và bạn bè.
                  </p>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => startAutoRadio(songs[0])}
                    className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:from-pink-500 hover:to-purple-500 transition-colors whitespace-nowrap"
                  >
                    <Radio className="h-4 w-4" />
                    Nghe Radio MUSE
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('discover')}
                    className="inline-flex items-center gap-2 rounded-lg border border-purple-200 bg-white px-5 py-3 text-sm font-medium text-[#1A1026] hover:bg-pink-50/60 transition-colors whitespace-nowrap"
                  >
                    Khám phá kho nhạc
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (user) {
                        handleNavigate('studio');
                      } else {
                        setAuthModalOpen(true);
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-lg px-3 py-3 text-sm font-semibold text-pink-700 hover:text-pink-600 transition-colors whitespace-nowrap"
                  >
                    <Upload className="h-4 w-4" />
                    {user ? 'Đăng bài hát mới' : 'Đăng nhập tải nhạc'}
                  </button>
                </div>
              </div>

              <div className="relative min-h-[260px] overflow-hidden rounded-2xl border border-pink-100 lg:col-span-5">
                <img
                  src="/src/assets/images/hero_indie_stage_1796132653221.jpg"
                  alt="Ban nhạc indie Việt Nam biểu diễn trong phòng thu ánh sáng hồng tím"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1A1026]/85 via-[#1A1026]/20 to-transparent" />
                <div className="absolute right-5 bottom-5 left-5">
                  <p className="text-xs font-medium text-pink-300">Phiên thu âm tiêu biểu</p>
                  <p className="mt-1 font-display text-lg font-semibold text-white">
                    Không gian kết nối Indie, Underground và Sáng tác sinh viên
                  </p>
                </div>
              </div>
            </section>

            {/* Full-width 4-column Summary Strip */}
            <section className="grid grid-cols-2 gap-4 border-y border-pink-100 py-6 sm:grid-cols-4">
              <div>
                <p className="font-mono text-2xl font-bold text-[#1A1026] tabular-nums">
                  {songs.length}
                </p>
                <p className="mt-1 text-xs text-[#5B4B73]">Bài hát nhúng có thể nghe ngay</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold text-[#1A1026] tabular-nums">
                  {playlists.length}
                </p>
                <p className="mt-1 text-xs text-[#5B4B73]">Playlist theo tâm trạng & thể loại</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold text-[#1A1026] tabular-nums">
                  {artists.length}
                </p>
                <p className="mt-1 text-xs text-[#5B4B73]">Nghệ sĩ & ban nhạc Việt Nam</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold text-pink-700 tabular-nums">
                  {originalGroupSongs.length}
                </p>
                <p className="mt-1 text-xs text-[#5B4B73]">Sáng tác gốc & bản cover thành viên</p>
              </div>
            </section>

            {/* Mood Playlists Showcase */}
            <section>
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#1A1026]">
                    Playlist theo tâm trạng & thể loại
                  </h2>
                  <p className="mt-1 text-sm text-[#5B4B73]">
                    Chọn một không gian âm nhạc phù hợp với nhịp sống hôm nay của bạn.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleNavigate('playlists')}
                  className="text-xs font-semibold text-pink-700 hover:underline whitespace-nowrap shrink-0"
                >
                  Xem tất cả playlist
                </button>
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {playlists.slice(0, 4).map((pl) => {
                  const plSongs = pl.songIds
                    .map((id) => songs.find((s) => s.id === id))
                    .filter((s): s is Song => Boolean(s));
                  return (
                    <article
                      key={pl.id}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-purple-100 bg-white hover:border-pink-300 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPlaylistId(pl.id);
                          handleNavigate('playlists');
                        }}
                        className="relative aspect-square w-full overflow-hidden text-left"
                      >
                        <CoverArt
                          src={pl.coverUrl}
                          alt={`Ảnh bìa playlist ${pl.title}`}
                          title={pl.title}
                          className="h-full w-full"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#1A1026]/85 via-[#1A1026]/20 to-transparent" />
                        <div className="absolute right-3 bottom-3 left-3 flex items-end justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-[11px] font-medium text-pink-200">
                              {pl.moodOrGenre}
                            </p>
                            <h3 className="line-clamp-2 font-display text-base font-bold text-white">
                              {pl.title}
                            </h3>
                          </div>
                        </div>
                      </button>
                      <div className="flex flex-1 flex-col justify-between p-4">
                        <p className="line-clamp-2 text-xs leading-relaxed text-[#5B4B73]">
                          {pl.description}
                        </p>
                        <div className="mt-4 flex items-center justify-between border-t border-pink-100 pt-3">
                          <span className="font-mono text-[11px] text-[#6E5C85] tabular-nums">
                            {plSongs.length} bài hát
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (plSongs[0]) playSong(plSongs[0], plSongs);
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-pink-700 hover:text-pink-600"
                          >
                            <Play className="h-3.5 w-3.5 fill-pink-700" />
                            Phát ngay
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Trending & New Releases */}
            <section>
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#1A1026]">
                    Mới phát hành & Đáng chú ý
                  </h2>
                  <p className="mt-1 text-sm text-[#5B4B73]">
                    Những ca khúc mới nhất cùng các bản thu được cộng đồng MUSE yêu thích.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleNavigate('discover')}
                  className="text-xs font-semibold text-pink-700 hover:underline whitespace-nowrap shrink-0"
                >
                  Khám phá toàn bộ
                </button>
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {newReleaseSongs.slice(0, 8).map((song) => (
                  <SongCard
                    key={song.id}
                    song={song}
                    isFavorite={favoriteSongIds.includes(song.id)}
                    onToggleFavorite={handleToggleFavorite}
                    onSelectSong={setSelectedSong}
                    onSelectArtist={handleSelectArtistByName}
                    queueContext={newReleaseSongs}
                  />
                ))}
              </div>
            </section>

            {/* AI Mood DJ Panel */}
            <AiMoodPanel songs={songs} onSelectSong={setSelectedSong} />
          </div>
        )}

        {!loading && !loadError && activeTab === 'discover' && (
          <div className="space-y-8">
            <div className="flex flex-col gap-4 border-b border-pink-100 pb-6 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="font-display text-3xl font-bold text-[#1A1026]">
                  Khám phá nhạc Việt độc lập
                </h1>
                <p className="mt-1 text-sm text-[#5B4B73]">
                  Tìm kiếm bài hát, lọc theo thể loại và nhịp độ BPM phù hợp với tâm trạng.
                </p>
              </div>

              <div className="relative w-full md:w-80">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6E5C85]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên bài hát, nghệ sĩ..."
                  className="h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] pr-3 pl-10 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Discover Tabs & Filters */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-lg border border-purple-100 bg-[#FAF6FC] p-1">
                  {[
                    { id: 'all', label: 'Tất cả bài hát' },
                    { id: 'trending', label: 'Trending' },
                    { id: 'new', label: 'Mới phát hành' },
                    { id: 'original', label: 'Sáng tác gốc nhóm' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setDiscoverTab(t.id as DiscoverTab)}
                      className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        discoverTab === t.id
                          ? 'bg-gradient-to-r from-pink-600 to-purple-600 text-white'
                          : 'text-[#5B4B73] hover:text-[#1A1026]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* BPM Filter */}
                <div className="inline-flex items-center gap-1 rounded-lg border border-purple-100 bg-[#FAF6FC] p-1">
                  {[
                    { id: 'all', label: 'Mọi BPM' },
                    { id: 'slow', label: 'Chậm (< 85)' },
                    { id: 'medium', label: 'Vừa (85–115)' },
                    { id: 'fast', label: 'Nhanh (> 115)' },
                  ].map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBpmFilter(b.id as BpmFilter)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        bpmFilter === b.id
                          ? 'bg-white text-pink-700 shadow-sm'
                          : 'text-[#5B4B73] hover:text-[#1A1026]'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Genre Filter Bar */}
              <div className="flex flex-wrap items-center gap-2">
                {GENRE_FILTERS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGenreFilter(g)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      genreFilter === g
                        ? 'border-pink-400 bg-pink-50 text-pink-700'
                        : 'border-purple-200 bg-white text-[#5B4B73] hover:border-pink-200 hover:text-[#1A1026]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            {discoverTab === 'trending' && (
              <div className="rounded-2xl border border-pink-100 bg-[#FAF6FC] p-5">
                <div className="flex items-center justify-between pb-3">
                  <h2 className="font-display text-lg font-semibold text-[#1A1026]">
                    Bảng xếp hạng nghe nhiều nhất
                  </h2>
                  <button
                    type="button"
                    onClick={() => trendingSongs[0] && playSong(trendingSongs[0], trendingSongs)}
                    className="text-xs font-semibold text-pink-700 hover:underline"
                  >
                    Phát top trending
                  </button>
                </div>
                <div className="space-y-2">
                  {trendingSongs.map((song, idx) => (
                    <SongCard
                      key={song.id}
                      song={song}
                      index={idx}
                      layout="row"
                      isFavorite={favoriteSongIds.includes(song.id)}
                      onToggleFavorite={handleToggleFavorite}
                      onSelectSong={setSelectedSong}
                      onSelectArtist={handleSelectArtistByName}
                      queueContext={trendingSongs}
                    />
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="mb-4 flex items-center justify-between">
                <p className="text-xs text-[#5B4B73]">
                  Hiển thị <span className="font-mono font-semibold text-[#1A1026] tabular-nums">{filteredDiscoverSongs.length}</span> bài hát phù hợp
                </p>
                {filteredDiscoverSongs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => playSong(filteredDiscoverSongs[0], filteredDiscoverSongs)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-pink-700 hover:underline"
                  >
                    <Play className="h-3.5 w-3.5 fill-pink-700" />
                    Phát danh sách này
                  </button>
                )}
              </div>

              {filteredDiscoverSongs.length === 0 ? (
                <div className="rounded-2xl border border-pink-100 bg-[#FAF6FC] p-10 text-center">
                  <p className="font-display text-base font-semibold text-[#1A1026]">
                    {discoverTab === 'original'
                      ? 'Chưa có bài hát sáng tác gốc nào được đăng tải'
                      : 'Không tìm thấy bài hát phù hợp với bộ lọc hiện tại'}
                  </p>
                  <p className="mt-1 text-xs text-[#5B4B73]">
                    {discoverTab === 'original'
                      ? 'Thành viên, nghệ sĩ hoặc quản trị viên đều có thể đăng bài hát sáng tác gốc từ phòng tải nhạc.'
                      : 'Thử thay đổi thể loại, mức BPM hoặc từ khóa tìm kiếm.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDiscoverTab('all');
                      setGenreFilter('Tất cả');
                      setBpmFilter('all');
                      setSearchQuery('');
                    }}
                    className="mt-4 rounded-lg border border-pink-300 bg-white px-4 py-2 text-xs font-semibold text-pink-700 hover:bg-pink-50"
                  >
                    Đặt lại bộ lọc
                  </button>
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {filteredDiscoverSongs.map((song) => (
                    <SongCard
                      key={song.id}
                      song={song}
                      isFavorite={favoriteSongIds.includes(song.id)}
                      onToggleFavorite={handleToggleFavorite}
                      onSelectSong={setSelectedSong}
                      onSelectArtist={handleSelectArtistByName}
                      queueContext={filteredDiscoverSongs}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {!loading && !loadError && activeTab === 'playlists' && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-pink-100 pb-6">
              <div>
                <h1 className="font-display text-3xl font-bold text-[#1A1026]">
                  Playlist theo tâm trạng & thể loại
                </h1>
                <p className="mt-1 text-sm text-[#5B4B73]">
                  Các danh sách phát được tuyển chọn kỹ lưỡng cho từng khoảnh khắc nghe nhạc.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (user) {
                    handleNavigate('studio');
                  } else {
                    setAuthModalOpen(true);
                  }
                }}
                className="rounded-lg border border-pink-300 bg-pink-50 px-4 py-2 text-xs font-semibold text-pink-700 hover:bg-pink-100 transition-colors whitespace-nowrap"
              >
                {user ? 'Tạo playlist mới' : 'Đăng nhập để tạo playlist'}
              </button>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-5">
                {playlists.map((pl) => {
                  const isActive = activePlaylist?.id === pl.id;
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => setSelectedPlaylistId(pl.id)}
                      className={`flex w-full items-center gap-4 rounded-2xl border p-3.5 text-left transition-colors ${
                        isActive
                          ? 'border-pink-400 bg-pink-50/70'
                          : 'border-purple-100 bg-white hover:border-pink-200 hover:bg-[#FDF9FC]'
                      }`}
                    >
                      <CoverArt
                        src={pl.coverUrl}
                        alt={pl.title}
                        title={pl.title}
                        size="sm"
                        className="h-16 w-16 shrink-0 rounded-xl"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-semibold text-pink-700">
                          {pl.moodOrGenre}
                        </p>
                        <h2 className="truncate font-display text-base font-bold text-[#1A1026]">
                          {pl.title}
                        </h2>
                        <p className="mt-0.5 line-clamp-1 text-xs text-[#6E5C85]">
                          {pl.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-7">
                {activePlaylist && (() => {
                  const plSongs = activePlaylist.songIds
                    .map((id) => songs.find((s) => s.id === id))
                    .filter((s): s is Song => Boolean(s));

                  return (
                    <div className="rounded-2xl border border-pink-100 bg-white p-6 shadow-sm">
                      <div className="flex flex-col gap-5 border-b border-pink-100 pb-6 sm:flex-row sm:items-center">
                        <CoverArt
                          src={activePlaylist.coverUrl}
                          alt={activePlaylist.title}
                          title={activePlaylist.title}
                          className="h-36 w-36 shrink-0 rounded-xl"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-pink-700">
                            {activePlaylist.moodOrGenre}
                          </p>
                          <h2 className="mt-1 font-display text-2xl font-bold text-[#1A1026]">
                            {activePlaylist.title}
                          </h2>
                          <p className="mt-2 text-sm leading-relaxed text-[#5B4B73]">
                            {activePlaylist.description}
                          </p>
                          <div className="mt-4 flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={() => plSongs[0] && playSong(plSongs[0], plSongs)}
                              disabled={plSongs.length === 0}
                              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 px-4 py-2 text-xs font-semibold text-white hover:from-pink-500 hover:to-purple-500 disabled:opacity-50"
                            >
                              <Play className="h-3.5 w-3.5 fill-white" />
                              Phát toàn bộ playlist
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                plSongs.forEach((s) => addToQueue(s));
                                showToast(`Đã thêm ${plSongs.length} bài hát vào hàng đợi.`);
                              }}
                              disabled={plSongs.length === 0}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-[#FAF6FC] px-3.5 py-2 text-xs font-medium text-[#1A1026] hover:bg-pink-50"
                            >
                              <ListPlus className="h-3.5 w-3.5" />
                              Thêm vào hàng đợi
                            </button>
                            <span className="text-xs text-[#6E5C85]">
                              Tuyển chọn bởi {activePlaylist.curatorName}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 space-y-2">
                        {plSongs.length === 0 ? (
                          <p className="py-6 text-center text-sm text-[#6E5C85]">
                            Playlist này chưa có bài hát nào.
                          </p>
                        ) : (
                          plSongs.map((song, idx) => (
                            <SongCard
                              key={song.id}
                              song={song}
                              index={idx}
                              layout="row"
                              isFavorite={favoriteSongIds.includes(song.id)}
                              onToggleFavorite={handleToggleFavorite}
                              onSelectSong={setSelectedSong}
                              onSelectArtist={handleSelectArtistByName}
                              queueContext={plSongs}
                            />
                          ))
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {!loading && !loadError && activeTab === 'artists' && (
          <div className="space-y-8">
            {activeArtist ? (
              (() => {
                const artistSongs = songs.filter(
                  (s) =>
                    s.artistId === activeArtist.id ||
                    s.artistName.toLowerCase().includes(activeArtist.name.toLowerCase())
                );
                return (
                  <div className="space-y-6">
                    <button
                      type="button"
                      onClick={() => setSelectedArtistId(null)}
                      className="inline-flex items-center gap-2 text-xs font-semibold text-pink-700 hover:underline"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Quay lại danh sách nghệ sĩ
                    </button>

                    <div className="flex flex-col gap-6 rounded-2xl border border-pink-100 bg-[#FAF6FC] p-6 sm:flex-row sm:items-center">
                      <CoverArt
                        src={activeArtist.avatarUrl}
                        alt={`Chân dung ${activeArtist.name}`}
                        title={activeArtist.name}
                        className="h-36 w-36 shrink-0 rounded-2xl"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-pink-700">
                          {activeArtist.roleLabel}
                        </p>
                        <h1 className="mt-1 font-display text-3xl font-bold text-[#1A1026]">
                          {activeArtist.name}
                        </h1>
                        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5B4B73]">
                          {activeArtist.bio}
                        </p>
                        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[#6E5C85]">
                          <span>{activeArtist.city}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {activeArtist.followers.toLocaleString('vi-VN')} người theo dõi
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {artistSongs.length} ca khúc trên MUSE
                          </span>
                        </div>
                        {artistSongs.length > 0 && (
                          <button
                            type="button"
                            onClick={() => playSong(artistSongs[0], artistSongs)}
                            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 px-5 py-2.5 text-xs font-semibold text-white hover:from-pink-500 hover:to-purple-500"
                          >
                            <Play className="h-3.5 w-3.5 fill-white" />
                            Phát nhạc của {activeArtist.name}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <h2 className="font-display text-xl font-bold text-[#1A1026]">
                        Danh sách ca khúc
                      </h2>
                      {artistSongs.length === 0 ? (
                        <p className="text-sm text-[#6E5C85]">
                          Nghệ sĩ này chưa đăng tải bài hát nào.
                        </p>
                      ) : (
                        artistSongs.map((song, idx) => (
                          <SongCard
                            key={song.id}
                            song={song}
                            index={idx}
                            layout="row"
                            isFavorite={favoriteSongIds.includes(song.id)}
                            onToggleFavorite={handleToggleFavorite}
                            onSelectSong={setSelectedSong}
                            onSelectArtist={handleSelectArtistByName}
                            queueContext={artistSongs}
                          />
                        ))
                      )}
                    </div>
                  </div>
                );
              })()
            ) : (
              <>
                <div className="flex flex-col gap-4 border-b border-pink-100 pb-6 md:flex-row md:items-end md:justify-between">
                  <div>
                    <h1 className="font-display text-3xl font-bold text-[#1A1026]">
                      Nghệ sĩ & Cộng đồng sáng tác
                    </h1>
                    <p className="mt-1 text-sm text-[#5B4B73]">
                      Những gương mặt tiêu biểu của dòng nhạc indie, underground và sáng tác sinh viên Việt Nam.
                    </p>
                  </div>
                  <div className="relative w-full md:w-80">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6E5C85]" />
                    <input
                      type="search"
                      value={artistSearchQuery}
                      onChange={(e) => setArtistSearchQuery(e.target.value)}
                      placeholder="Tìm tên nghệ sĩ, thành phố..."
                      className="h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] pr-3 pl-10 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {(() => {
                  const filteredArtists = artists.filter((artist) =>
                    matchesSearchQuery(artistSearchQuery, [
                      artist.name,
                      artist.roleLabel,
                      artist.city,
                      artist.bio,
                    ])
                  );
                  if (filteredArtists.length === 0) {
                    return (
                      <div className="rounded-2xl border border-pink-100 bg-[#FAF6FC] p-10 text-center">
                        <p className="font-display text-base font-semibold text-[#1A1026]">
                          Không tìm thấy nghệ sĩ phù hợp
                        </p>
                        <button
                          type="button"
                          onClick={() => setArtistSearchQuery('')}
                          className="mt-3 rounded-lg border border-pink-300 bg-white px-4 py-2 text-xs font-semibold text-pink-700 hover:bg-pink-50"
                        >
                          Xem tất cả nghệ sĩ
                        </button>
                      </div>
                    );
                  }
                  return (
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      {filteredArtists.map((artist) => {
                        const count = songs.filter(
                          (s) =>
                            s.artistId === artist.id ||
                            s.artistName.toLowerCase().includes(artist.name.toLowerCase())
                        ).length;
                        return (
                          <button
                            key={artist.id}
                            type="button"
                            onClick={() => setSelectedArtistId(artist.id)}
                            className="group flex items-start gap-4 rounded-2xl border border-purple-100 bg-white p-5 text-left hover:border-pink-300 hover:bg-[#FDF9FC] transition-colors"
                          >
                            <CoverArt
                              src={artist.avatarUrl}
                              alt={artist.name}
                              title={artist.name}
                              size="sm"
                              className="h-20 w-20 shrink-0 rounded-xl"
                            />
                            <div className="min-w-0 flex-1">
                              <h2 className="truncate font-display text-lg font-bold text-[#1A1026] group-hover:text-pink-700 transition-colors">
                                {artist.name}
                              </h2>
                              <p className="mt-0.5 truncate text-xs font-medium text-pink-700">
                                {artist.roleLabel}
                              </p>
                              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#5B4B73]">
                                {artist.bio}
                              </p>
                              <p className="mt-3 font-mono text-[11px] text-[#6E5C85] tabular-nums">
                                {count} bài hát · {artist.followers.toLocaleString('vi-VN')} theo dõi
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        )}

        {!loading && !loadError && activeTab === 'favorites' && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-pink-100 pb-6">
              <div>
                <h1 className="font-display text-3xl font-bold text-[#1A1026]">
                  Bài hát yêu thích
                </h1>
                <p className="mt-1 text-sm text-[#5B4B73]">
                  {user
                    ? `Danh sách lưu vĩnh viễn trong tài khoản ${user.displayName}.`
                    : 'Lưu tạm trong phiên hiện tại. Đăng nhập để lưu vĩnh viễn vào tài khoản của bạn.'}
                </p>
              </div>
              {favoriteSongs.length > 0 && (
                <button
                  type="button"
                  onClick={() => playSong(favoriteSongs[0], favoriteSongs)}
                  className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 px-4 py-2 text-xs font-semibold text-white hover:from-pink-500 hover:to-purple-500"
                >
                  <Play className="h-3.5 w-3.5 fill-white" />
                  Phát tất cả ({favoriteSongs.length})
                </button>
              )}
            </div>

            {favoriteSongs.length === 0 ? (
              <div className="rounded-2xl border border-pink-100 bg-[#FAF6FC] p-12 text-center">
                <Heart className="mx-auto h-10 w-10 text-pink-500" />
                <h2 className="mt-3 font-display text-lg font-semibold text-[#1A1026]">
                  Bạn chưa lưu bài hát yêu thích nào
                </h2>
                <p className="mt-1 text-sm text-[#5B4B73]">
                  Nhấn vào biểu tượng trái tim trên bất kỳ bài hát nào để thêm vào bộ sưu tập cá nhân.
                </p>
                <button
                  type="button"
                  onClick={() => handleNavigate('discover')}
                  className="mt-5 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 px-5 py-2.5 text-xs font-semibold text-white"
                >
                  Khám phá bài hát ngay
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {favoriteSongs.map((song, idx) => (
                  <SongCard
                    key={song.id}
                    song={song}
                    index={idx}
                    layout="row"
                    isFavorite={true}
                    onToggleFavorite={handleToggleFavorite}
                    onSelectSong={setSelectedSong}
                    onSelectArtist={handleSelectArtistByName}
                    queueContext={favoriteSongs}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {!loading && !loadError && activeTab === 'studio' && (
          <UploadStudio
            user={user}
            songs={songs}
            onOpenAuth={() => setAuthModalOpen(true)}
            onSongCreated={(newSong, createdArtist) => {
              setSongs((prev) => [newSong, ...prev]);
              if (createdArtist) {
                setArtists((prev) => [createdArtist, ...prev]);
              }
              if (newSong.isOriginalGroupWork) {
                setPlaylists((prev) =>
                  prev.map((pl) =>
                    pl.id === 'pl-goc-sang-tac' && !pl.songIds.includes(newSong.id)
                      ? { ...pl, songIds: [newSong.id, ...pl.songIds] }
                      : pl
                  )
                );
              }
            }}
            onSongDeleted={(songId) => {
              setSongs((prev) => prev.filter((s) => s.id !== songId));
              setPlaylists((prev) =>
                prev.map((pl) => ({
                  ...pl,
                  songIds: pl.songIds.filter((id) => id !== songId),
                }))
              );
            }}
            onPlaylistCreated={(newPl) => {
              setPlaylists((prev) => [newPl, ...prev]);
            }}
            onUserLoggedOut={() => {
              setUser(null);
              setActiveTab('home');
              showToast('Đã đăng xuất khỏi tài khoản.');
            }}
          />
        )}
      </main>

      {/* Clean Editorial Footer */}
      <footer className="mx-auto mt-16 max-w-7xl border-t border-pink-100 px-4 pt-8 pb-6 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-base font-bold text-[#1A1026]">
              MUSE - Nền tảng nhạc Việt độc lập
            </p>
            <p className="mt-1 text-xs text-[#6E5C85]">
              Không gian dành cho nhạc indie, underground và sáng tác sinh viên Việt Nam.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-[#5B4B73]">
            <button type="button" onClick={() => handleNavigate('discover')} className="hover:text-pink-700">
              Khám phá
            </button>
            <button type="button" onClick={() => handleNavigate('playlists')} className="hover:text-pink-700">
              Playlist tâm trạng
            </button>
            <button type="button" onClick={() => handleNavigate('artists')} className="hover:text-pink-700">
              Nghệ sĩ
            </button>
            <button
              type="button"
              onClick={() => {
                if (user) {
                  handleNavigate('studio');
                } else {
                  setAuthModalOpen(true);
                }
              }}
              className="inline-flex items-center gap-1 font-medium text-pink-700 hover:underline"
            >
              <Disc3 className="h-3.5 w-3.5" />
              {user ? 'Phòng tải nhạc' : 'Đăng nhập / Quản trị'}
            </button>
            <button
              type="button"
              onClick={() => {
                handleNavigate('home');
                window.setTimeout(() => {
                  document.getElementById('ai-mood-dj')?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              className="inline-flex items-center gap-1 font-medium text-purple-700 hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI gợi ý nhạc
            </button>
          </div>
        </div>
      </footer>

      {/* Modals & Persistent Player */}
      <SongDetailModal
        song={selectedSong}
        isFavorite={selectedSong ? favoriteSongIds.includes(selectedSong.id) : false}
        onClose={() => setSelectedSong(null)}
        onToggleFavorite={handleToggleFavorite}
        onSelectArtist={handleSelectArtistByName}
      />

      <AuthModal
        isOpen={authModalOpen}
        adminClaimed={adminClaimed}
        hasEnvAdminPasscode={hasEnvAdminPasscode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          if (loggedInUser.role === 'admin') {
            setAdminClaimed(true);
          }
          showToast(`Xin chào ${loggedInUser.displayName}!`);
          setActiveTab('studio');
        }}
      />

      <SearchModal
        isOpen={searchModalOpen}
        songs={songs}
        artists={artists}
        playlists={playlists}
        onClose={() => setSearchModalOpen(false)}
        onSelectSong={(song) => setSelectedSong(song)}
        onSelectArtist={(artistId) => {
          setSelectedArtistId(artistId);
          setActiveTab('artists');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectPlaylist={(playlistId) => {
          setSelectedPlaylistId(playlistId);
          setActiveTab('playlists');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenDiscoverWithQuery={(q) => {
          setSearchQuery(q);
          setDiscoverTab('all');
          setActiveTab('discover');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <PlayerBar
        favoriteSongIds={favoriteSongIds}
        onToggleFavorite={handleToggleFavorite}
        onOpenSongDetail={setSelectedSong}
      />
    </div>
  );
}

export default function App() {
  return (
    <PlayerProvider>
      <MuseAppContent />
    </PlayerProvider>
  );
}
