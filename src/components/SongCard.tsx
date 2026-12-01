import React from 'react';
import { FileText, Heart, ListPlus, Pause, Play } from 'lucide-react';
import type { Song } from '../types';
import { CoverArt } from './CoverArt';
import { formatDuration } from '../utils/embedParser';
import { usePlayer } from '../context/PlayerContext';

interface SongCardProps {
  song: Song;
  isFavorite: boolean;
  onToggleFavorite: (songId: string) => void;
  onSelectSong: (song: Song) => void;
  onSelectArtist?: (artistName: string) => void;
  queueContext?: Song[];
  layout?: 'grid' | 'row';
  index?: number;
}

export const SongCard: React.FC<SongCardProps> = ({
  song,
  isFavorite,
  onToggleFavorite,
  onSelectSong,
  onSelectArtist,
  queueContext,
  layout = 'grid',
  index,
}) => {
  const { currentSong, isPlaying, playSong, togglePlay, addToQueue } = usePlayer();
  const isCurrent = currentSong?.id === song.id;
  const isActivelyPlaying = isCurrent && isPlaying;

  const handlePlayClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isCurrent) {
      togglePlay();
    } else {
      playSong(song, queueContext);
    }
  };

  if (layout === 'row') {
    return (
      <div
        className={`group flex items-center gap-4 rounded-xl border px-3.5 py-2.5 transition-colors ${
          isCurrent
            ? 'border-pink-300 bg-pink-50/70'
            : 'border-purple-100 bg-white hover:border-pink-200 hover:bg-[#FDF9FC]'
        }`}
      >
        {typeof index === 'number' && (
          <span className="w-6 text-right font-mono text-xs text-[#6E5C85] tabular-nums shrink-0">
            {String(index + 1).padStart(2, '0')}
          </span>
        )}

        <button
          type="button"
          onClick={handlePlayClick}
          className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-pink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
          aria-label={isActivelyPlaying ? `Tạm dừng ${song.title}` : `Phát ${song.title}`}
        >
          <CoverArt
            src={song.coverUrl}
            alt={`Ảnh bìa ${song.title}`}
            title={song.title}
            size="sm"
            className="h-full w-full"
          />
          <div
            className={`absolute inset-0 flex items-center justify-center bg-[#1A1026]/45 transition-opacity ${
              isActivelyPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            {isActivelyPlaying ? (
              <Pause className="h-4 w-4 text-white" />
            ) : (
              <Play className="h-4 w-4 text-white fill-white" />
            )}
          </div>
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectSong(song)}
              className={`truncate text-left text-sm font-semibold hover:underline focus-visible:outline-none ${
                isCurrent ? 'text-pink-700' : 'text-[#1A1026]'
              }`}
            >
              {song.title}
            </button>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5B4B73]">
            <button
              type="button"
              onClick={() => onSelectArtist?.(song.artistName)}
              className="truncate hover:text-pink-700 transition-colors"
            >
              {song.artistName}
            </button>
            <span aria-hidden="true">·</span>
            <span>{song.genre}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{song.bpm} BPM</span>
            {song.isOriginalGroupWork && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-pink-700">Sáng tác gốc nhóm</span>
              </>
            )}
          </div>
        </div>

        <div className="hidden sm:block font-mono text-xs text-[#6E5C85] tabular-nums shrink-0">
          {formatDuration(song.durationSec)}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onSelectSong(song)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5B4B73] hover:bg-pink-50 hover:text-pink-700 transition-colors"
            title="Xem lời bài hát và thông tin"
            aria-label={`Xem chi tiết ${song.title}`}
          >
            <FileText className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => addToQueue(song)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5B4B73] hover:bg-pink-50 hover:text-pink-700 transition-colors"
            title="Thêm vào hàng đợi"
            aria-label={`Thêm ${song.title} vào hàng đợi`}
          >
            <ListPlus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onToggleFavorite(song.id)}
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
              isFavorite
                ? 'text-pink-600 hover:bg-pink-50'
                : 'text-[#5B4B73] hover:bg-pink-50 hover:text-pink-600'
            }`}
            title={isFavorite ? 'Bỏ khỏi yêu thích' : 'Lưu vào yêu thích'}
            aria-label={isFavorite ? `Bỏ thích ${song.title}` : `Yêu thích ${song.title}`}
          >
            <Heart className={`h-4 w-4 ${isFavorite ? 'fill-pink-600' : ''}`} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border transition-colors ${
        isCurrent
          ? 'border-pink-400 bg-pink-50/50 shadow-sm'
          : 'border-purple-100 bg-white hover:border-pink-300 hover:bg-[#FDF9FC]'
      }`}
    >
      <div className="relative aspect-square w-full overflow-hidden">
        <CoverArt
          src={song.coverUrl}
          alt={`Ảnh bìa ${song.title}`}
          title={song.title}
          artist={song.artistName}
          className="h-full w-full"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1A1026]/55 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        <button
          type="button"
          onClick={handlePlayClick}
          className={`absolute right-3 bottom-3 flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-r from-pink-600 to-purple-600 text-white shadow-lg transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 ${
            isActivelyPlaying
              ? 'opacity-100'
              : 'translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100'
          }`}
          aria-label={isActivelyPlaying ? `Tạm dừng ${song.title}` : `Phát ${song.title}`}
        >
          {isActivelyPlaying ? (
            <Pause className="h-5 w-5" />
          ) : (
            <Play className="h-5 w-5 fill-white ml-0.5" />
          )}
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          {song.isOriginalGroupWork && (
            <p className="mb-1 text-[11px] font-semibold text-pink-700">
              Sáng tác gốc · Nhóm MUSE
            </p>
          )}
          <button
            type="button"
            onClick={() => onSelectSong(song)}
            className="line-clamp-1 text-left font-display text-base font-semibold text-[#1A1026] hover:text-pink-700 transition-colors"
          >
            {song.title}
          </button>
          <button
            type="button"
            onClick={() => onSelectArtist?.(song.artistName)}
            className="mt-0.5 block truncate text-xs text-[#5B4B73] hover:text-pink-700 transition-colors"
          >
            {song.artistName}
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-pink-100 pt-3">
          <div className="min-w-0 truncate text-[11px] text-[#6E5C85]">
            <span>{song.genre}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{song.bpm} BPM</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => addToQueue(song)}
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#5B4B73] hover:bg-pink-50 hover:text-pink-700 transition-colors"
              title="Thêm vào hàng đợi"
              aria-label={`Thêm ${song.title} vào hàng đợi`}
            >
              <ListPlus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(song.id)}
              className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                isFavorite
                  ? 'text-pink-600 hover:bg-pink-50'
                  : 'text-[#5B4B73] hover:bg-pink-50 hover:text-pink-600'
              }`}
              title={isFavorite ? 'Bỏ yêu thích' : 'Yêu thích'}
              aria-label={isFavorite ? `Bỏ thích ${song.title}` : `Yêu thích ${song.title}`}
            >
              <Heart className={`h-4 w-4 ${isFavorite ? 'fill-pink-600' : ''}`} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
