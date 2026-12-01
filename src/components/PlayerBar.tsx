import React from 'react';
import {
  Heart,
  ListMusic,
  MonitorPlay,
  Pause,
  Play,
  Radio,
  SkipBack,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { CoverArt } from './CoverArt';
import { formatDuration } from '../utils/embedParser';
import type { Song } from '../types';

interface PlayerBarProps {
  favoriteSongIds: string[];
  onToggleFavorite: (songId: string) => void;
  onOpenSongDetail: (song: Song) => void;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  favoriteSongIds,
  onToggleFavorite,
  onOpenSongDetail,
}) => {
  const {
    currentSong,
    isPlaying,
    queue,
    autoRadio,
    currentTime,
    duration,
    isQueueOpen,
    isEmbedStageOpen,
    setAutoRadio,
    setIsQueueOpen,
    setIsEmbedStageOpen,
    playSong,
    togglePlay,
    skipNext,
    skipPrev,
    removeFromQueue,
    clearQueue,
    seekTo,
  } = usePlayer();

  if (!currentSong) return null;

  const isFavorite = favoriteSongIds.includes(currentSong.id);
  const safeDuration = Math.max(duration || currentSong.durationSec || 180, 1);
  const progressPct = Math.min(100, (currentTime / safeDuration) * 100);
  const hasExternalEmbed =
    currentSong.sourceType === 'youtube' || currentSong.sourceType === 'soundcloud';

  return (
    <>
      {/* Queue Drawer */}
      {isQueueOpen && (
        <aside
          className="fixed right-4 bottom-20 z-40 w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl border border-pink-200 bg-white/95 p-4 shadow-2xl backdrop-blur-md"
          aria-label="Hàng đợi phát nhạc"
        >
          <div className="flex items-center justify-between border-b border-pink-100 pb-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#1A1026]">
                Hàng đợi phát
              </h3>
              <p className="text-[11px] text-[#6E5C85]">
                {autoRadio ? 'Radio tự động đang bật' : 'Phát hết hàng đợi sẽ dừng'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {queue.length > 0 && (
                <button
                  type="button"
                  onClick={clearQueue}
                  className="text-[11px] font-medium text-pink-600 hover:underline"
                >
                  Xóa hết
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsQueueOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-md text-[#6E5C85] hover:bg-pink-50 hover:text-[#1A1026]"
                aria-label="Đóng hàng đợi"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
            <div className="rounded-lg border border-pink-100 bg-pink-50/70 px-2.5 py-2">
              <p className="text-[10px] font-semibold text-pink-700">Đang phát</p>
              <p className="truncate text-xs font-semibold text-[#1A1026]">{currentSong.title}</p>
              <p className="truncate text-[11px] text-[#5B4B73]">{currentSong.artistName}</p>
            </div>

            {queue.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#6E5C85]">
                {autoRadio
                  ? 'Hàng đợi trống — Radio MUSE sẽ tự chọn bài hợp gu tiếp theo.'
                  : 'Chưa có bài hát tiếp theo trong hàng đợi.'}
              </p>
            ) : (
              queue.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-pink-50/60"
                >
                  <button
                    type="button"
                    onClick={() => playSong(item)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-xs font-medium text-[#1A1026] hover:text-pink-600">
                      {item.title}
                    </p>
                    <p className="truncate text-[11px] text-[#6E5C85]">
                      {item.artistName} · {item.bpm} BPM
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFromQueue(item.id)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#6E5C85] hover:text-rose-600"
                    aria-label={`Xóa ${item.title} khỏi hàng đợi`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>
      )}

      {/* Persistent Bottom Player Bar */}
      <div className="fixed right-0 bottom-0 left-0 z-40 border-t border-pink-100 bg-white/95 shadow-[0_-4px_24px_rgba(147,51,234,0.06)] backdrop-blur-md">
        <div className="mx-auto flex h-16 sm:h-[74px] max-w-7xl items-center justify-between gap-3 px-3 sm:px-6">
          {/* Left: Track Info */}
          <div className="flex min-w-0 flex-1 items-center gap-3 sm:max-w-[290px]">
            <button
              type="button"
              onClick={() => onOpenSongDetail(currentSong)}
              className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-pink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
              aria-label={`Xem lời bài hát ${currentSong.title}`}
            >
              <CoverArt
                src={currentSong.coverUrl}
                alt={`Ảnh bìa ${currentSong.title}`}
                title={currentSong.title}
                size="sm"
                className="h-full w-full"
              />
            </button>
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => onOpenSongDetail(currentSong)}
                className="block w-full truncate text-left text-xs sm:text-sm font-semibold text-[#1A1026] hover:text-pink-600"
              >
                {currentSong.title}
              </button>
              <p className="truncate text-[11px] text-[#6E5C85]">
                {currentSong.artistName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleFavorite(currentSong.id)}
              className={`hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors ${
                isFavorite ? 'text-pink-600' : 'text-[#6E5C85] hover:text-pink-600'
              }`}
              aria-label={isFavorite ? 'Bỏ khỏi yêu thích' : 'Lưu vào yêu thích'}
            >
              <Heart className={`h-4 w-4 ${isFavorite ? 'fill-pink-600' : ''}`} />
            </button>
          </div>

          {/* Center: Controls & Progress */}
          <div className="flex flex-col items-center gap-1 sm:flex-1 sm:max-w-lg">
            <div className="flex items-center gap-2 sm:gap-4">
              <button
                type="button"
                onClick={skipPrev}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#4C3D63] hover:bg-pink-50 hover:text-pink-700 transition-colors"
                aria-label="Bài trước"
              >
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-gradient-to-r from-pink-600 to-purple-600 text-white shadow hover:from-pink-500 hover:to-purple-500 transition-colors"
                aria-label={isPlaying ? 'Tạm dừng' : 'Phát nhạc'}
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 fill-white ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={skipNext}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#4C3D63] hover:bg-pink-50 hover:text-pink-700 transition-colors"
                aria-label="Bài tiếp theo"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            </div>

            <div className="hidden sm:flex w-full items-center gap-2.5">
              <span className="w-9 text-right font-mono text-[11px] text-[#6E5C85] tabular-nums">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={safeDuration}
                value={Math.min(currentTime, safeDuration)}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="Tiến độ phát bài hát"
                className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-purple-100 accent-pink-600"
                style={{
                  background: `linear-gradient(to right, #db2777 ${progressPct}%, #f3e8ff ${progressPct}%)`,
                }}
              />
              <span className="w-9 font-mono text-[11px] text-[#6E5C85] tabular-nums">
                {formatDuration(safeDuration)}
              </span>
            </div>
          </div>

          {/* Right: Radio, Queue & Embed Stage Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {hasExternalEmbed && (
              <button
                type="button"
                onClick={() => setIsEmbedStageOpen(!isEmbedStageOpen)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  isEmbedStageOpen
                    ? 'border-pink-300 bg-pink-50 text-pink-700'
                    : 'border-purple-200 bg-white text-[#4C3D63] hover:bg-pink-50 hover:text-pink-700'
                }`}
                title="Mở hoặc thu gọn trình phát nhúng"
              >
                <MonitorPlay className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Trình phát nhúng</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setAutoRadio(!autoRadio)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                autoRadio
                  ? 'border-purple-300 bg-purple-50 text-purple-700'
                  : 'border-purple-200 bg-white text-[#6E5C85] hover:bg-purple-50'
              }`}
              title="Bật hoặc tắt Radio tự động phát bài tiếp theo hợp gu"
            >
              <Radio className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Radio</span>
            </button>

            <button
              type="button"
              onClick={() => setIsQueueOpen(!isQueueOpen)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                isQueueOpen
                  ? 'border-pink-300 bg-pink-50 text-pink-700'
                  : 'border-purple-200 bg-white text-[#4C3D63] hover:bg-pink-50'
              }`}
              aria-label="Mở hàng đợi phát nhạc"
            >
              <ListMusic className="h-3.5 w-3.5" />
              <span className="font-mono tabular-nums">{queue.length}</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
