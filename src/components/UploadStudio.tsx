import React, { useMemo, useRef, useState } from 'react';
import { FileAudio, ImagePlus, Link2, LogOut, Music2, Plus, Trash2, Upload } from 'lucide-react';
import type { Artist, Genre, Mood, Playlist, Song, User } from '../types';
import {
  createPlaylist,
  createSong,
  deleteSong,
  logoutAccount,
  uploadAudioMp3,
  uploadCoverImage,
} from '../services/api';
import { parseMusicSourceUrl } from '../utils/embedParser';
import { CoverArt } from './CoverArt';
import { AdminStatsPanel } from './AdminStatsPanel';

interface UploadStudioProps {
  user: User | null;
  songs: Song[];
  onOpenAuth: () => void;
  onSongCreated: (song: Song, createdArtist?: Artist) => void;
  onSongDeleted: (songId: string) => void;
  onPlaylistCreated: (playlist: Playlist) => void;
  onUserLoggedOut: () => void;
}

const GENRES: Genre[] = [
  'Indie Pop',
  'Lo-fi / Acoustic',
  'Underground / Rap',
  'Rock / Alternative',
  'Nhạc Sinh Viên',
  'Sáng tác gốc',
];

const MOODS: Mood[] = [
  'Chill đêm khuya',
  'Thanh xuân rực rỡ',
  'Sâu lắng suy tư',
  'Năng lượng đường phố',
  'Mộc mạc sinh viên',
];

const PRESET_COVERS = [
  { label: 'Đêm mưa Hà Nội', value: '/src/assets/images/playlist_dem_mua_1796132620238.jpg' },
  { label: 'Góc ký túc & guitar', value: '/src/assets/images/playlist_thanh_xuan_1796132653479.jpg' },
  { label: 'Phòng thu Underground', value: '/src/assets/images/playlist_underground_saigon_1796132706790.jpg' },
  { label: 'Sổ tay sáng tác', value: '/src/assets/images/playlist_goc_sang_tac_1796132707042.jpg' },
  { label: 'Sân khấu Indie', value: '/src/assets/images/hero_indie_stage_1796132653221.jpg' },
  { label: 'Đĩa than Hồng Phấn', value: 'svg-preset:rose' },
  { label: 'Đĩa than Tím Oải Hương', value: 'svg-preset:violet' },
];

export const UploadStudio: React.FC<UploadStudioProps> = ({
  user,
  songs,
  onOpenAuth,
  onSongCreated,
  onSongDeleted,
  onPlaylistCreated,
  onUserLoggedOut,
}) => {
  const [title, setTitle] = useState('');
  const [artistName, setArtistName] = useState(
    user && user.role !== 'admin' ? user.displayName : ''
  );
  const [sourceMode, setSourceMode] = useState<'link' | 'mp3_file'>('link');
  const [sourceUrl, setSourceUrl] = useState('');
  const [embedUrl, setEmbedUrl] = useState('');
  const [uploadedMp3Name, setUploadedMp3Name] = useState<string | null>(null);
  const [uploadedMp3Duration, setUploadedMp3Duration] = useState<number | undefined>(undefined);
  const [coverUrl, setCoverUrl] = useState(PRESET_COVERS[3].value);
  const [genre, setGenre] = useState<Genre>('Indie Pop');
  const [mood, setMood] = useState<Mood>('Chill đêm khuya');
  const [bpm, setBpm] = useState('92');
  const [description, setDescription] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [isOriginalGroupWork, setIsOriginalGroupWork] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadingPlCover, setUploadingPlCover] = useState(false);
  const [adminTab, setAdminTab] = useState<'stats' | 'manage'>('stats');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const songFileInputRef = useRef<HTMLInputElement | null>(null);
  const mp3FileInputRef = useRef<HTMLInputElement | null>(null);
  const playlistFileInputRef = useRef<HTMLInputElement | null>(null);

  const [plTitle, setPlTitle] = useState('');
  const [plMoodOrGenre, setPlMoodOrGenre] = useState('Chill đêm khuya · Indie Pop');
  const [plDesc, setPlDesc] = useState('');
  const [plCover, setPlCover] = useState(PRESET_COVERS[0].value);
  const [plSongIds, setPlSongIds] = useState<string[]>([]);
  const [plLoading, setPlLoading] = useState(false);

  const handleCoverFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'song' | 'playlist'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFeedback(null);
    if (target === 'song') setUploadingCover(true);
    else setUploadingPlCover(true);

    try {
      const { url } = await uploadCoverImage(file);
      if (target === 'song') setCoverUrl(url);
      else setPlCover(url);
      setFeedback({
        type: 'ok',
        text: 'Đã tải ảnh bìa từ thư viện của bạn lên thành công.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể tải ảnh bìa lên.',
      });
    } finally {
      if (target === 'song') setUploadingCover(false);
      else setUploadingPlCover(false);
    }
  };

  const detectedPreview = useMemo(
    () => parseMusicSourceUrl(sourceUrl, embedUrl),
    [sourceUrl, embedUrl]
  );

  const handleSourceUrlChange = (val: string) => {
    setSourceUrl(val);
    const parsed = parseMusicSourceUrl(val);
    if (parsed.embedUrl) {
      setEmbedUrl(parsed.embedUrl);
    }
  };

  const handleMp3FileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFeedback(null);
    setUploadingAudio(true);
    try {
      const { url, durationSec } = await uploadAudioMp3(file);
      setSourceUrl(url);
      setEmbedUrl(url);
      setUploadedMp3Name(file.name);
      setUploadedMp3Duration(durationSec);
      setFeedback({
        type: 'ok',
        text: `Đã tải tệp MP3 "${file.name}" từ thư viện cá nhân lên thành công.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể tải tệp MP3 lên.',
      });
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleSongSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!sourceUrl.trim()) {
      setFeedback({
        type: 'err',
        text:
          sourceMode === 'mp3_file'
            ? 'Vui lòng chọn tệp MP3 từ thư viện cá nhân trước khi đăng bài hát.'
            : 'Vui lòng điền liên kết SoundCloud hoặc YouTube Audio.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const { song, artist } = await createSong({
        title,
        artistName: artistName || user?.displayName || 'Nghệ sĩ độc lập',
        sourceUrl,
        embedUrl,
        coverUrl,
        genre,
        mood,
        bpm: Number(bpm) || 92,
        durationSec: sourceMode === 'mp3_file' ? uploadedMp3Duration : undefined,
        description,
        lyrics,
        isOriginalGroupWork,
      });
      onSongCreated(song, artist);
      setTitle('');
      setSourceUrl('');
      setEmbedUrl('');
      setUploadedMp3Name(null);
      setUploadedMp3Duration(undefined);
      setDescription('');
      setLyrics('');
      setIsOriginalGroupWork(false);
      setFeedback({
        type: 'ok',
        text: `Đã lưu bài hát "${song.title}" vào kho nhạc MUSE. Dữ liệu sẽ giữ nguyên khi tải lại trang.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể tải bài hát lên.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePlaylistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setPlLoading(true);
    try {
      const { playlist } = await createPlaylist({
        title: plTitle,
        moodOrGenre: plMoodOrGenre,
        description: plDesc,
        coverUrl: plCover,
        songIds: plSongIds,
      });
      onPlaylistCreated(playlist);
      setPlTitle('');
      setPlDesc('');
      setPlSongIds([]);
      setFeedback({
        type: 'ok',
        text: `Đã tạo playlist "${playlist.title}" và lưu trữ trên hệ thống.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể tạo playlist.',
      });
    } finally {
      setPlLoading(false);
    }
  };

  const handleDeleteSong = async (songId: string) => {
    try {
      await deleteSong(songId);
      onSongDeleted(songId);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể xóa bài hát.',
      });
    }
  };

  const handleLogout = async () => {
    await logoutAccount();
    onUserLoggedOut();
  };

  if (!user) {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border border-pink-100 bg-[#FAF6FC] p-8 text-center">
        <Music2 className="mx-auto h-10 w-10 text-pink-600" />
        <h2 className="mt-4 font-display text-2xl font-bold text-[#1A1026]">
          Phòng tải nhạc & Quản lý MUSE
        </h2>
        <p className="mt-2 text-sm text-[#5B4B73]">
          Đăng nhập hoặc đăng ký tài khoản Thành viên, Nghệ sĩ hoặc Quản trị viên để tự đăng bài hát mới và tạo playlist lên nền tảng.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-6 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 px-6 py-2.5 text-sm font-semibold text-white hover:from-pink-500 hover:to-purple-500 transition-colors"
        >
          Đăng nhập hoặc đăng ký ngay
        </button>
      </section>
    );
  }

  const manageableSongs =
    user.role === 'admin'
      ? songs
      : songs.filter((s) => s.uploadedByUserId === user.id);

  return (
    <div className="space-y-8">
      {/* Account header strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-pink-100 bg-[#FAF6FC] p-5">
        <div>
          <p className="text-xs font-semibold text-pink-700">
            {user.role === 'admin'
              ? 'Quản trị viên nền tảng'
              : user.role === 'artist'
                ? 'Tài khoản Nghệ sĩ độc lập'
                : 'Thành viên MUSE · Có thể đăng nhạc'}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold text-[#1A1026]">
            {user.displayName}
          </h1>
          <p className="text-xs text-[#5B4B73]">
            {user.email} · {user.favoriteSongIds.length} bài hát yêu thích
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-lg border border-purple-200 bg-white px-4 py-2 text-xs font-medium text-[#1A1026] hover:bg-pink-50 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Đăng xuất
        </button>
      </div>

      {user.role === 'admin' && (
        <div className="inline-flex rounded-xl border border-purple-100 bg-[#FAF6FC] p-1">
          <button
            type="button"
            onClick={() => setAdminTab('stats')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              adminTab === 'stats'
                ? 'bg-gradient-to-r from-pink-600 to-purple-600 text-white shadow-sm'
                : 'text-[#5B4B73] hover:text-[#1A1026]'
            }`}
          >
            Thống kê nền tảng
          </button>
          <button
            type="button"
            onClick={() => setAdminTab('manage')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              adminTab === 'manage'
                ? 'bg-gradient-to-r from-pink-600 to-purple-600 text-white shadow-sm'
                : 'text-[#5B4B73] hover:text-[#1A1026]'
            }`}
          >
            Đăng nhạc & Quản lý kho
          </button>
        </div>
      )}

      {user.role === 'admin' && adminTab === 'stats' && (
        <AdminStatsPanel refreshTrigger={songs.length} />
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {(user.role !== 'admin' || adminTab === 'manage') && (
      <>
      <section className="rounded-2xl border border-pink-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-pink-100 pb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#1A1026]">
                Tải bài hát mới lên MUSE
              </h2>
              <p className="mt-1 text-xs text-[#5B4B73]">
                Hỗ trợ nhúng SoundCloud, YouTube Audio hoặc link file MP3 hợp lệ. Tất cả bài hát được lưu trữ vĩnh viễn.
              </p>
            </div>
          </div>

          <form onSubmit={handleSongSubmit} className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="song-title" className="block text-xs font-medium text-[#3D2E54]">
                Tên bài hát *
              </label>
              <input
                id="song-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Đêm Ký Túc Xá (Demo)"
                className="mt-1.5 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="song-artist" className="block text-xs font-medium text-[#3D2E54]">
                Tên nghệ sĩ *
              </label>
              <input
                id="song-artist"
                type="text"
                required
                value={artistName}
                onChange={(e) => setArtistName(e.target.value)}
                placeholder="Ví dụ: Nhóm bạn MUSE hoặc nghệ danh"
                className="mt-1.5 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="block text-xs font-medium text-[#3D2E54]">
                  Nguồn phát bài hát *
                </span>
                <div className="inline-flex rounded-lg border border-purple-200 bg-[#FAF6FC] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSourceMode('link');
                      if (sourceUrl.startsWith('/api/uploads/audio/')) {
                        setSourceUrl('');
                        setEmbedUrl('');
                        setUploadedMp3Name(null);
                        setUploadedMp3Duration(undefined);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      sourceMode === 'link'
                        ? 'bg-white text-pink-700 shadow-sm'
                        : 'text-[#5B4B73] hover:text-[#1A1026]'
                    }`}
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Link SoundCloud / YouTube Audio
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSourceMode('mp3_file');
                      if (!sourceUrl.startsWith('/api/uploads/audio/') && !/\.mp3(\?.*)?$/i.test(sourceUrl)) {
                        setSourceUrl('');
                        setEmbedUrl('');
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      sourceMode === 'mp3_file'
                        ? 'bg-white text-pink-700 shadow-sm'
                        : 'text-[#5B4B73] hover:text-[#1A1026]'
                    }`}
                  >
                    <FileAudio className="h-3.5 w-3.5" />
                    Tải tệp MP3 từ thư viện cá nhân
                  </button>
                </div>
              </div>

              {sourceMode === 'link' ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label htmlFor="song-source" className="block text-xs font-medium text-[#3D2E54]">
                      Link bài hát (SoundCloud hoặc YouTube Audio) *
                    </label>
                    <input
                      id="song-source"
                      type="url"
                      required
                      value={sourceUrl}
                      onChange={(e) => handleSourceUrlChange(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=... hoặc https://soundcloud.com/..."
                      className="mt-1.5 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="song-embed" className="block text-xs font-medium text-[#3D2E54]">
                      Link nhúng embed (tự động tạo hoặc chỉnh sửa)
                    </label>
                    <input
                      id="song-embed"
                      type="text"
                      value={embedUrl}
                      onChange={(e) => setEmbedUrl(e.target.value)}
                      placeholder="Tự động điền từ link YouTube / SoundCloud"
                      className="mt-1.5 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
                    />
                    {sourceUrl && detectedPreview.embedUrl && (
                      <p className="mt-1 text-[11px] font-medium text-pink-700">
                        Định dạng nhúng nhận diện: {detectedPreview.sourceType.toUpperCase()}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-purple-200 bg-[#FAF6FC] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#1A1026]">
                        Chọn tệp âm thanh MP3 từ thiết bị của bạn
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6E5C85]">
                        Hỗ trợ định dạng .mp3 (tối đa 15 MB). Tệp được lưu trữ vĩnh viễn trên hệ thống MUSE.
                      </p>
                    </div>
                    <input
                      ref={mp3FileInputRef}
                      type="file"
                      accept=".mp3,audio/mpeg"
                      onChange={(e) => void handleMp3FileSelect(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingAudio}
                      onClick={() => mp3FileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-lg border border-pink-300 bg-white px-4 py-2 text-xs font-semibold text-pink-700 hover:bg-pink-50 disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      <FileAudio className="h-4 w-4" />
                      {uploadingAudio
                        ? 'Đang tải tệp MP3...'
                        : uploadedMp3Name
                          ? 'Đổi tệp MP3 khác'
                          : 'Chọn tệp MP3 từ thư viện'}
                    </button>
                  </div>

                  {sourceUrl && sourceUrl.startsWith('/api/uploads/audio/') && (
                    <div className="rounded-lg border border-pink-200 bg-white p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#1A1026] truncate">
                          {uploadedMp3Name || 'Tệp MP3 đã tải lên'}
                        </span>
                        <span className="font-mono text-[11px] text-pink-700 shrink-0">
                          Sẵn sàng phát MP3
                        </span>
                      </div>
                      <audio controls preload="metadata" src={sourceUrl} className="w-full h-9" />
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="song-cover" className="block text-xs font-medium text-[#3D2E54]">
                Ảnh bài hát (tải từ thư viện, dán link hoặc chọn mẫu)
              </label>
              <div className="mt-1.5 flex items-start gap-3">
                <CoverArt
                  src={coverUrl}
                  alt="Xem trước ảnh bìa bài hát"
                  title={title || 'MUSE'}
                  size="sm"
                  className="h-16 w-16 shrink-0 rounded-xl border border-pink-100"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex gap-2">
                    <input
                      id="song-cover"
                      type="text"
                      value={coverUrl}
                      onChange={(e) => setCoverUrl(e.target.value)}
                      placeholder="https://... hoặc tải ảnh từ thiết bị"
                      className="h-10 min-w-0 flex-1 rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
                    />
                    <input
                      ref={songFileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => void handleCoverFileSelect(e, 'song')}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingCover}
                      onClick={() => songFileInputRef.current?.click()}
                      className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-pink-300 bg-pink-50 px-3 text-xs font-semibold text-pink-700 hover:bg-pink-100 disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      <ImagePlus className="h-4 w-4" />
                      {uploadingCover ? 'Đang tải...' : 'Chọn ảnh'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_COVERS.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setCoverUrl(preset.value)}
                        className={`rounded-md border px-2 py-1 text-[11px] transition-colors ${
                          coverUrl === preset.value
                            ? 'border-pink-400 bg-pink-50 font-medium text-pink-700'
                            : 'border-purple-200 bg-[#FAF6FC] text-[#5B4B73] hover:text-[#1A1026]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="song-genre" className="block text-xs font-medium text-[#3D2E54]">
                  Thể loại
                </label>
                <select
                  id="song-genre"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value as Genre)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-2.5 text-xs text-[#1A1026] focus:border-pink-500 focus:bg-white focus:outline-none"
                >
                  {GENRES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="song-mood" className="block text-xs font-medium text-[#3D2E54]">
                  Tâm trạng
                </label>
                <select
                  id="song-mood"
                  value={mood}
                  onChange={(e) => setMood(e.target.value as Mood)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-2.5 text-xs text-[#1A1026] focus:border-pink-500 focus:bg-white focus:outline-none"
                >
                  {MOODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="song-bpm" className="block text-xs font-medium text-[#3D2E54]">
                  Nhịp độ (BPM)
                </label>
                <input
                  id="song-bpm"
                  type="number"
                  min={45}
                  max={220}
                  value={bpm}
                  onChange={(e) => setBpm(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 font-mono text-sm text-[#1A1026] focus:border-pink-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs text-[#3D2E54]">
                <input
                  type="checkbox"
                  checked={isOriginalGroupWork}
                  onChange={(e) => setIsOriginalGroupWork(e.target.checked)}
                  className="h-4 w-4 rounded border-purple-300 accent-pink-600"
                />
                <span>
                  Đây là bài hát sáng tác gốc hoặc bản cover do thành viên nhóm / người quen thực hiện
                </span>
              </label>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="song-desc" className="block text-xs font-medium text-[#3D2E54]">
                Mô tả bài hát *
              </label>
              <textarea
                id="song-desc"
                required
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Câu chuyện phía sau ca khúc, nhạc cụ sử dụng hoặc hoàn cảnh thu âm..."
                className="mt-1.5 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] p-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="song-lyrics" className="block text-xs font-medium text-[#3D2E54]">
                Lời bài hát (nếu có)
              </label>
              <textarea
                id="song-lyrics"
                rows={4}
                value={lyrics}
                onChange={(e) => setLyrics(e.target.value)}
                placeholder="Nhập lời bài hát theo từng dòng để người nghe theo dõi..."
                className="mt-1.5 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] p-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 px-6 py-2.5 text-sm font-semibold text-white hover:from-pink-500 hover:to-purple-500 disabled:opacity-60 transition-colors"
              >
                <Upload className="h-4 w-4" />
                {submitting ? 'Đang tải và lưu...' : 'Đăng bài hát lên MUSE'}
              </button>
            </div>
          </form>
        </section>

      {/* Create Playlist Section */}
      <section className="rounded-2xl border border-pink-100 bg-white p-6 shadow-sm">
        <h2 className="font-display text-lg font-bold text-[#1A1026]">
          Tạo playlist mới theo tâm trạng hoặc thể loại
        </h2>
        <form onSubmit={handlePlaylistSubmit} className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="pl-title" className="block text-xs font-medium text-[#3D2E54]">
              Tên playlist *
            </label>
            <input
              id="pl-title"
              type="text"
              required
              value={plTitle}
              onChange={(e) => setPlTitle(e.target.value)}
              placeholder="Ví dụ: Chiều Đà Lạt nghe acoustic"
              className="mt-1.5 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="pl-mood" className="block text-xs font-medium text-[#3D2E54]">
              Chủ đề / Thể loại
            </label>
            <input
              id="pl-mood"
              type="text"
              value={plMoodOrGenre}
              onChange={(e) => setPlMoodOrGenre(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] focus:border-pink-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="pl-cover" className="block text-xs font-medium text-[#3D2E54]">
              Ảnh bìa playlist (tải từ thư viện hoặc dán link)
            </label>
            <div className="mt-1.5 flex items-center gap-3">
              <CoverArt
                src={plCover}
                alt="Xem trước ảnh bìa playlist"
                title={plTitle || 'Playlist'}
                size="sm"
                className="h-12 w-12 shrink-0 rounded-lg border border-pink-100"
              />
              <input
                id="pl-cover"
                type="text"
                value={plCover}
                onChange={(e) => setPlCover(e.target.value)}
                className="h-10 min-w-0 flex-1 rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] focus:border-pink-500 focus:bg-white focus:outline-none"
              />
              <input
                ref={playlistFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleCoverFileSelect(e, 'playlist')}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingPlCover}
                onClick={() => playlistFileInputRef.current?.click()}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-pink-300 bg-pink-50 px-3 text-xs font-semibold text-pink-700 hover:bg-pink-100 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <ImagePlus className="h-4 w-4" />
                {uploadingPlCover ? 'Đang tải...' : 'Chọn ảnh'}
              </button>
            </div>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="pl-desc" className="block text-xs font-medium text-[#3D2E54]">
              Mô tả playlist *
            </label>
            <textarea
              id="pl-desc"
              required
              rows={2}
              value={plDesc}
              onChange={(e) => setPlDesc(e.target.value)}
              placeholder="Mô tả không khí âm nhạc hoặc tâm trạng của danh sách phát này..."
              className="mt-1.5 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] p-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <p className="text-xs font-medium text-[#3D2E54]">
              Chọn bài hát đưa vào playlist ({plSongIds.length} bài đã chọn)
            </p>
            <div className="mt-2 grid max-h-44 gap-1.5 overflow-y-auto rounded-xl border border-purple-100 bg-[#FAF6FC] p-3 sm:grid-cols-2">
              {songs.map((s) => {
                const checked = plSongIds.includes(s.id);
                return (
                  <label
                    key={s.id}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-xs text-[#3D2E54] hover:bg-white"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setPlSongIds((prev) =>
                          checked ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                        )
                      }
                      className="h-3.5 w-3.5 accent-pink-600"
                    />
                    <span className="truncate">
                      {s.title} — {s.artistName}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={plLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-pink-300 bg-pink-50 px-5 py-2 text-xs font-semibold text-pink-700 hover:bg-pink-100 transition-colors"
            >
              <Plus className="h-4 w-4" />
              {plLoading ? 'Đang lưu playlist...' : 'Lưu playlist mới'}
            </button>
          </div>
        </form>
      </section>

      {/* Manage Uploaded Songs */}
      {manageableSongs.length > 0 && (
        <section className="rounded-2xl border border-pink-100 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-bold text-[#1A1026]">
            Quản lý kho nhạc ({manageableSongs.length} bài hát)
          </h2>
          <div className="mt-4 space-y-2 max-h-96 overflow-y-auto pr-1">
            {manageableSongs.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-purple-100 bg-[#FAF6FC] px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <CoverArt
                    src={s.coverUrl}
                    alt={s.title}
                    title={s.title}
                    size="sm"
                    className="h-10 w-10 shrink-0 rounded-md"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#1A1026]">{s.title}</p>
                    <p className="truncate text-xs text-[#6E5C85]">
                      {s.artistName} · {s.genre} · {s.sourceType.toUpperCase()}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSong(s.id)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6E5C85] hover:bg-rose-50 hover:text-rose-600 transition-colors"
                  title="Xóa bài hát"
                  aria-label={`Xóa ${s.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
      </>
      )}
    </div>
  );
};
