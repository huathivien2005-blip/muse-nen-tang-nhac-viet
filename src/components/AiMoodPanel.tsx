import React, { useState } from 'react';
import { Play, Sparkles } from 'lucide-react';
import type { AiRecommendationResult, Song } from '../types';
import { askAiMoodRecommendation } from '../services/api';
import { usePlayer } from '../context/PlayerContext';
import { CoverArt } from './CoverArt';

interface AiMoodPanelProps {
  songs: Song[];
  onSelectSong: (song: Song) => void;
}

const MOOD_PRESETS = [
  'Đêm mưa ngồi ôn bài một mình, muốn nghe nhạc chậm và nhẹ nhàng',
  'Chiều thứ sáu tan học, muốn nghe nhạc tươi vui cùng hội bạn',
  'Đang nhớ về một kỷ niệm cũ, cần giai điệu tự sự sâu lắng',
  'Cần năng lượng mạnh mẽ từ underground và indie rock để đi dạo đêm',
];

export const AiMoodPanel: React.FC<AiMoodPanelProps> = ({ songs, onSelectSong }) => {
  const { playSong } = usePlayer();
  const [moodPrompt, setMoodPrompt] = useState('');
  const [preferredGenre, setPreferredGenre] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiRecommendationResult | null>(null);

  const runRecommendation = async (customPrompt?: string) => {
    const query = (customPrompt ?? moodPrompt).trim();
    if (!query) return;
    if (customPrompt) setMoodPrompt(customPrompt);
    setError(null);
    setLoading(true);
    try {
      const res = await askAiMoodRecommendation({
        moodPrompt: query,
        preferredGenre: preferredGenre || undefined,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lấy gợi ý lúc này.');
    } finally {
      setLoading(false);
    }
  };

  const matchedItems = (result?.recommendedSongs || [])
    .map((rec) => ({
      rec,
      song: songs.find((s) => s.id === rec.songId),
    }))
    .filter((item): item is { rec: { songId: string; reason: string }; song: Song } =>
      Boolean(item.song)
    );

  return (
    <section
      id="ai-mood-dj"
      className="rounded-2xl border border-pink-200 bg-gradient-to-br from-[#FDF6FB] via-white to-[#F7F1FD] p-6 sm:p-8"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="lg:w-1/2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-pink-700">
            <Sparkles className="h-4 w-4" />
            <span>Trình gợi ý âm nhạc theo tâm trạng</span>
          </div>
          <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#1A1026]">
            Kể cho MUSE nghe cảm xúc của bạn lúc này
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#5B4B73]">
            Mô tả tâm trạng, thời tiết hoặc hoạt động hiện tại — hệ thống sẽ chọn ra danh sách bài hát Việt độc lập phù hợp nhất từ kho nhạc.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {MOOD_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => runRecommendation(preset)}
                className="rounded-lg border border-purple-200 bg-white px-3 py-1.5 text-left text-xs text-[#4C3D63] hover:border-pink-400 hover:bg-pink-50/50 hover:text-[#1A1026] transition-colors"
              >
                {preset}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runRecommendation();
            }}
            className="mt-4 space-y-3"
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={moodPrompt}
                onChange={(e) => setMoodPrompt(e.target.value)}
                placeholder="Ví dụ: Tối mưa ở ký túc xá, muốn nghe guitar mộc..."
                className="h-11 flex-1 rounded-lg border border-purple-200 bg-white px-3.5 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:outline-none"
              />
              <select
                value={preferredGenre}
                onChange={(e) => setPreferredGenre(e.target.value)}
                aria-label="Thể loại ưu tiên"
                className="h-11 rounded-lg border border-purple-200 bg-white px-3 text-xs text-[#3D2E54] focus:border-pink-500 focus:outline-none"
              >
                <option value="">Mọi thể loại</option>
                <option value="Indie Pop">Indie Pop</option>
                <option value="Lo-fi / Acoustic">Lo-fi / Acoustic</option>
                <option value="Underground / Rap">Underground / Rap</option>
                <option value="Rock / Alternative">Rock / Alternative</option>
                <option value="Nhạc Sinh Viên">Nhạc Sinh Viên</option>
                <option value="Sáng tác gốc">Sáng tác gốc</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={loading || !moodPrompt.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white hover:from-pink-500 hover:to-purple-500 disabled:opacity-50 transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              {loading ? 'Đang chọn nhạc hợp tâm trạng...' : 'Gợi ý nhạc ngay'}
            </button>
          </form>

          {error && (
            <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </p>
          )}
        </div>

        {/* Right: Recommendation output */}
        <div className="lg:w-1/2">
          {!result && !loading && (
            <div className="flex h-full min-h-[240px] flex-col justify-center rounded-xl border border-purple-100 bg-white p-6 text-center">
              <p className="font-display text-base font-semibold text-[#1A1026]">
                Danh sách gợi ý sẽ xuất hiện tại đây
              </p>
              <p className="mt-1.5 text-xs text-[#6E5C85]">
                Chọn nhanh một gợi ý bên trái hoặc nhập cảm xúc của riêng bạn để bắt đầu.
              </p>
            </div>
          )}

          {loading && (
            <div className="space-y-3 rounded-xl border border-purple-100 bg-white p-5">
              <div className="h-4 w-2/3 animate-pulse rounded bg-purple-100" />
              <div className="h-3 w-full animate-pulse rounded bg-pink-50" />
              <div className="h-14 w-full animate-pulse rounded-lg bg-[#FAF6FC]" />
              <div className="h-14 w-full animate-pulse rounded-lg bg-[#FAF6FC]" />
            </div>
          )}

          {result && !loading && (
            <div className="rounded-xl border border-pink-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3 border-b border-pink-100 pb-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-pink-700">
                    {result.moodSummary}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#5B4B73]">
                    {result.curatorNote}
                  </p>
                </div>
                {matchedItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      playSong(
                        matchedItems[0].song,
                        matchedItems.map((m) => m.song)
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:from-pink-500 hover:to-purple-500 transition-colors whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5 fill-white" />
                    Phát tất cả
                  </button>
                )}
              </div>

              <div className="mt-3 space-y-2.5">
                {matchedItems.map(({ song, rec }) => (
                  <div
                    key={song.id}
                    className="flex items-center gap-3 rounded-lg border border-purple-100 bg-[#FAF6FC] p-2.5 hover:border-pink-300 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        playSong(
                          song,
                          matchedItems.map((m) => m.song)
                        )
                      }
                      className="h-11 w-11 shrink-0 overflow-hidden rounded-md border border-pink-100"
                      aria-label={`Phát ${song.title}`}
                    >
                      <CoverArt
                        src={song.coverUrl}
                        alt={song.title}
                        title={song.title}
                        size="sm"
                        className="h-full w-full"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onSelectSong(song)}
                        className="truncate text-left text-sm font-semibold text-[#1A1026] hover:text-pink-700"
                      >
                        {song.title}
                      </button>
                      <p className="truncate text-xs text-[#5B4B73]">
                        {song.artistName} · {song.bpm} BPM
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-purple-800">
                        {rec.reason}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
