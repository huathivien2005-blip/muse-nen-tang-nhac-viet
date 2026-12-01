import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Disc3, Eye, Headphones, Heart, RefreshCw, Users } from 'lucide-react';
import type { AdminStats } from '../types';
import { fetchAdminStats } from '../services/api';

interface AdminStatsPanelProps {
  refreshTrigger?: number;
}

function formatRoleLabel(role: 'listener' | 'artist' | 'admin'): string {
  if (role === 'admin') return 'Quản trị viên';
  if (role === 'artist') return 'Nghệ sĩ độc lập';
  return 'Thành viên';
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const AdminStatsPanel: React.FC<AdminStatsPanelProps> = ({ refreshTrigger = 0 }) => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminStats();
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải thống kê nền tảng.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats, refreshTrigger]);

  if (loading && !stats) {
    return (
      <section className="rounded-2xl border border-pink-100 bg-white p-6 shadow-sm">
        <div className="h-6 w-56 animate-pulse rounded bg-[#FAF6FC]" />
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-[#FAF6FC]" />
          ))}
        </div>
      </section>
    );
  }

  if (error && !stats) {
    return (
      <section className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
        {error}
      </section>
    );
  }

  if (!stats) return null;

  const maxDailyVisitsOrPlays = Math.max(
    1,
    ...stats.visits.last7Days.map((d) => Math.max(d.visits, d.plays))
  );
  const maxGenrePlays = Math.max(
    1,
    ...stats.content.genreBreakdown.map((g) => g.plays)
  );

  return (
    <section className="space-y-6 rounded-2xl border border-pink-100 bg-white p-6 shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-pink-100 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-pink-700">
            <BarChart3 className="h-4 w-4" />
            <span>Bảng điều khiển Quản trị viên</span>
          </div>
          <h2 className="mt-1 font-display text-xl font-bold text-[#1A1026]">
            Thống kê tích hợp nền tảng MUSE
          </h2>
          <p className="mt-0.5 text-xs text-[#6E5C85]">
            Cập nhật lúc {formatDateTime(stats.generatedAt)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadStats()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-purple-200 bg-[#FAF6FC] px-3.5 py-2 text-xs font-semibold text-[#1A1026] hover:border-pink-300 hover:bg-pink-50 disabled:opacity-60 transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới số liệu
        </button>
      </div>

      {/* 4 Primary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-pink-100 bg-[#FAF6FC] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5B4B73]">
            <span>Lượt truy cập</span>
            <Eye className="h-4 w-4 text-pink-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#1A1026] tabular-nums">
            {stats.visits.totalVisits.toLocaleString('vi-VN')}
          </p>
          <p className="mt-1 text-[11px] text-[#6E5C85]">
            Hôm nay:{' '}
            <span className="font-mono font-semibold text-pink-700 tabular-nums">
              +{stats.visits.todayVisits.toLocaleString('vi-VN')}
            </span>{' '}
            lượt truy cập
          </p>
        </div>

        <div className="rounded-xl border border-pink-100 bg-[#FAF6FC] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5B4B73]">
            <span>Người đăng ký</span>
            <Users className="h-4 w-4 text-purple-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#1A1026] tabular-nums">
            {stats.registrations.totalUsers.toLocaleString('vi-VN')}
          </p>
          <p className="mt-1 text-[11px] text-[#6E5C85]">
            {stats.registrations.listenerCount} thành viên · {stats.registrations.artistCount} nghệ sĩ ·{' '}
            {stats.registrations.adminCount} quản trị
          </p>
        </div>

        <div className="rounded-xl border border-pink-100 bg-[#FAF6FC] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5B4B73]">
            <span>Lượt nghe nội dung</span>
            <Headphones className="h-4 w-4 text-pink-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#1A1026] tabular-nums">
            {stats.content.totalPlays.toLocaleString('vi-VN')}
          </p>
          <p className="mt-1 text-[11px] text-[#6E5C85]">
            Hôm nay:{' '}
            <span className="font-mono font-semibold text-pink-700 tabular-nums">
              +{stats.content.todayPlays.toLocaleString('vi-VN')}
            </span>{' '}
            lượt · {stats.content.totalLikes.toLocaleString('vi-VN')} lượt thích
          </p>
        </div>

        <div className="rounded-xl border border-pink-100 bg-[#FAF6FC] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5B4B73]">
            <span>Kho nội dung MUSE</span>
            <Disc3 className="h-4 w-4 text-purple-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#1A1026] tabular-nums">
            {stats.content.totalSongs.toLocaleString('vi-VN')} bài hát
          </p>
          <p className="mt-1 text-[11px] text-[#6E5C85]">
            {stats.content.totalPlaylists} playlist · {stats.content.totalArtists} nghệ sĩ ·{' '}
            {stats.content.originalGroupSongs} sáng tác gốc
          </p>
        </div>
      </div>

      {/* 7-Day Activity Chart */}
      <div className="rounded-xl border border-purple-100 bg-[#FAF6FC] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[#1A1026]">
              Hoạt động 7 ngày gần nhất
            </h3>
            <p className="text-xs text-[#6E5C85]">
              Theo dõi biến động lượt truy cập, lượt nghe phát mới và tài khoản đăng ký theo ngày.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-[#5B4B73]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-pink-600" />
              Lượt truy cập
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-purple-600" />
              Lượt nghe mới
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-2 sm:gap-3">
          {stats.visits.last7Days.map((day) => {
            const visitHeight = Math.max(
              day.visits > 0 ? 12 : 4,
              Math.round((day.visits / maxDailyVisitsOrPlays) * 100)
            );
            const playHeight = Math.max(
              day.plays > 0 ? 12 : 4,
              Math.round((day.plays / maxDailyVisitsOrPlays) * 100)
            );
            return (
              <div key={day.date} className="flex flex-col items-center">
                <div className="flex h-28 w-full items-end justify-center gap-1 rounded-lg bg-white/80 px-1.5 pt-2 pb-1 border border-purple-100">
                  <div
                    className="w-3 rounded-t bg-pink-600 transition-all"
                    style={{ height: `${visitHeight}%` }}
                    title={`${day.label}: ${day.visits} lượt truy cập`}
                  />
                  <div
                    className="w-3 rounded-t bg-purple-600 transition-all"
                    style={{ height: `${playHeight}%` }}
                    title={`${day.label}: ${day.plays} lượt nghe mới`}
                  />
                </div>
                <p className="mt-2 text-[11px] font-medium text-[#1A1026]">{day.label}</p>
                <p className="font-mono text-[10px] text-[#6E5C85] tabular-nums">
                  {day.visits} / {day.plays}
                </p>
                {day.registrations > 0 && (
                  <p className="font-mono text-[10px] font-semibold text-pink-700 tabular-nums">
                    +{day.registrations} đk
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Genre Breakdown & Top Content */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Genre Breakdown */}
        <div className="rounded-xl border border-purple-100 bg-white p-5">
          <h3 className="font-display text-base font-bold text-[#1A1026]">
            Lượt nghe theo thể loại
          </h3>
          <p className="mt-0.5 text-xs text-[#6E5C85]">
            Tổng hợp lượt nghe và số bài hát trên từng dòng nhạc
          </p>
          <div className="mt-4 space-y-3.5">
            {stats.content.genreBreakdown.map((item) => {
              const pct = Math.max(4, Math.round((item.plays / maxGenrePlays) * 100));
              return (
                <div key={item.genre}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#1A1026]">
                      {item.genre}{' '}
                      <span className="text-[#6E5C85]">({item.songCount} bài)</span>
                    </span>
                    <span className="font-mono font-semibold text-[#1A1026] tabular-nums">
                      {item.plays.toLocaleString('vi-VN')} lượt
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#FAF6FC]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-pink-600 to-purple-600"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Played Content */}
        <div className="rounded-xl border border-purple-100 bg-white p-5">
          <h3 className="font-display text-base font-bold text-[#1A1026]">
            Nội dung được nghe nhiều nhất
          </h3>
          <p className="mt-0.5 text-xs text-[#6E5C85]">
            Xếp hạng theo tổng lượt nghe tích lũy trên nền tảng
          </p>
          <div className="mt-4 divide-y divide-pink-100">
            {stats.content.topSongs.map((song, idx) => (
              <div
                key={song.id}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-5 font-mono text-xs font-semibold text-pink-700 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#1A1026]">{song.title}</p>
                    <p className="truncate text-[11px] text-[#6E5C85]">
                      {song.artistName} · {song.genre}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3 text-right font-mono text-xs tabular-nums">
                  <span className="font-semibold text-[#1A1026]">
                    {song.plays.toLocaleString('vi-VN')}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#6E5C85]">
                    <Heart className="h-3 w-3 text-pink-600" />
                    {song.likes.toLocaleString('vi-VN')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Registrations */}
      <div className="rounded-xl border border-purple-100 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#1A1026]">
              Người dùng đăng ký gần đây
            </h3>
            <p className="text-xs text-[#6E5C85]">
              Hôm nay có thêm{' '}
              <span className="font-mono font-semibold text-pink-700 tabular-nums">
                {stats.registrations.todayRegistrations}
              </span>{' '}
              tài khoản mới
            </p>
          </div>
          <span className="font-mono text-xs text-[#6E5C85] tabular-nums">
            Tổng: {stats.registrations.totalUsers} tài khoản
          </span>
        </div>

        {stats.registrations.recentUsers.length === 0 ? (
          <p className="mt-4 rounded-lg bg-[#FAF6FC] p-4 text-xs text-[#6E5C85]">
            Chưa có người dùng mới nào đăng ký trên hệ thống.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-pink-100 text-[#6E5C85]">
                  <th className="pb-2 font-medium">Tên hiển thị</th>
                  <th className="pb-2 font-medium">Vai trò</th>
                  <th className="pb-2 text-right font-medium">Thời gian đăng ký</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-50">
                {stats.registrations.recentUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 font-medium text-[#1A1026]">{u.displayName}</td>
                    <td className="py-2.5 text-[#5B4B73]">{formatRoleLabel(u.role)}</td>
                    <td className="py-2.5 text-right font-mono text-[11px] text-[#6E5C85] tabular-nums">
                      {formatDateTime(u.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
