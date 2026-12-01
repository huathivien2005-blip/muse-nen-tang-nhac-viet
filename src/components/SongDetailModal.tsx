import React from 'react';
import { ExternalLink, Heart, ListPlus, Play, X } from 'lucide-react';
import type { Song } from '../types';
import { CoverArt } from './CoverArt';
import { formatDuration } from '../utils/embedParser';
import { usePlayer } from '../context/PlayerContext';

interface SongDetailModalProps {
  song: Song | null;
  isFavorite: boolean;
  onClose: () => void;
  onToggleFavorite: (songId: string) => void;
  onSelectArtist: (artistName: string) => void;
}

export const SongDetailModal: React.FC<SongDetailModalProps> = ({
  song,
  isFavorite,
  onClose,
  onToggleFavorite,
  onSelectArtist,
}) => {
  const { playSong, addToQueue } = usePlayer();

  if (!song) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1026]/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Chi tiết bài hát ${song.title}`}
      onClick={onClose}
    >
      <div
        className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-pink-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-lg border border-purple-200 text-[#5B4B73] hover:bg-pink-50 hover:text-[#1A1026]"
          aria-label="Đóng chi tiết bài hát"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <CoverArt
            src={song.coverUrl}
            alt={`Ảnh bìa ${song.title}`}
            title={song.title}
            artist={song.artistName}
            className="h-40 w-40 shrink-0 rounded-xl border border-pink-100"
          />

          <div className="min-w-0 flex-1 pr-8">
            {song.isOriginalGroupWork && (
              <p className="mb-1 text-xs font-semibold text-pink-700">
                Nội dung âm nhạc gốc · Thành viên nhóm MUSE
              </p>
            )}
            <h2 className="font-display text-2xl font-bold text-[#1A1026]">
              {song.title}
            </h2>
            <button
              type="button"
              onClick={() => {
                onSelectArtist(song.artistName);
                onClose();
              }}
              className="mt-1 text-sm font-semibold text-pink-700 hover:underline"
            >
              {song.artistName}
            </button>

            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B4B73]">
              <span>{song.genre}</span>
              <span aria-hidden="true">·</span>
              <span>{song.mood}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{song.bpm} BPM</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatDuration(song.durationSec)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{song.plays.toLocaleString('vi-VN')} lượt nghe</span>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#4C3D63]">
              {song.description}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  playSong(song);
                  onClose();
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 px-4 py-2 text-xs font-semibold text-white hover:from-pink-500 hover:to-purple-500 transition-colors whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5 fill-white" />
                Phát trình nhúng
              </button>
              <button
                type="button"
                onClick={() => addToQueue(song)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-[#FAF6FC] px-3.5 py-2 text-xs font-medium text-[#1A1026] hover:bg-pink-50 transition-colors whitespace-nowrap"
              >
                <ListPlus className="h-3.5 w-3.5" />
                Thêm vào hàng đợi
              </button>
              <button
                type="button"
                onClick={() => onToggleFavorite(song.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  isFavorite
                    ? 'border-pink-300 bg-pink-50 text-pink-700'
                    : 'border-purple-200 bg-[#FAF6FC] text-[#1A1026] hover:bg-pink-50'
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-pink-600 text-pink-600' : ''}`} />
                {isFavorite ? 'Đã thích' : 'Yêu thích'}
              </button>
              {song.sourceUrl && song.sourceUrl.startsWith('http') && (
                <a
                  href={song.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 px-3 py-2 text-xs text-[#5B4B73] hover:text-[#1A1026] transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Nguồn gốc
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Embedded Preview directly in Song Detail */}
        {song.embedUrl && (song.sourceType === 'youtube' || song.sourceType === 'soundcloud') && (
          <div className="mt-6 border-t border-pink-100 pt-5">
            <h3 className="font-display text-sm font-semibold text-[#1A1026]">
              Trình phát nhúng trực tiếp
            </h3>
            <div
              className={`mt-3 overflow-hidden rounded-xl border border-pink-100 ${
                song.sourceType === 'soundcloud' ? 'h-[166px]' : 'aspect-video'
              }`}
            >
              <iframe
                src={song.embedUrl}
                title={`Trình phát ${song.title}`}
                className="h-full w-full border-0"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        )}

        {song.embedUrl && song.sourceType === 'mp3' && (
          <div className="mt-6 border-t border-pink-100 pt-5">
            <h3 className="font-display text-sm font-semibold text-[#1A1026]">
              Trình phát tệp MP3
            </h3>
            <div className="mt-3 rounded-xl border border-pink-100 bg-[#FAF6FC] p-3">
              <audio controls preload="metadata" src={song.embedUrl} className="w-full" />
            </div>
          </div>
        )}

        {/* Lyrics Section */}
        <div className="mt-6 border-t border-pink-100 pt-5">
          <h3 className="font-display text-base font-semibold text-[#1A1026]">
            Lời bài hát
          </h3>
          {song.lyrics ? (
            <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-7 text-[#4C3D63]">
              {song.lyrics}
            </pre>
          ) : (
            <p className="mt-2 text-sm text-[#6E5C85]">
              Bài hát này chưa có lời được cập nhật.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
