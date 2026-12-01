import React from 'react';
import { Menu, Search, X } from 'lucide-react';
import type { User } from '../types';

export type PageTab = 'home' | 'discover' | 'playlists' | 'artists' | 'favorites' | 'studio';

interface NavbarProps {
  activeTab: PageTab;
  onNavigate: (tab: PageTab) => void;
  user: User | null;
  onOpenAuth: () => void;
  onOpenSearch: () => void;
}

const NAV_ITEMS: Array<{ id: PageTab; label: string }> = [
  { id: 'home', label: 'Trang chủ' },
  { id: 'discover', label: 'Khám phá' },
  { id: 'playlists', label: 'Playlist' },
  { id: 'artists', label: 'Nghệ sĩ' },
  { id: 'favorites', label: 'Yêu thích' },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onNavigate,
  user,
  onOpenAuth,
  onOpenSearch,
}) => {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const handleNavClick = (tab: PageTab) => {
    onNavigate(tab);
    setMobileOpen(false);
  };

  const primaryCtaLabel = user ? 'Tải nhạc & Tài khoản' : 'Đăng nhập';

  const handlePrimaryClick = () => {
    if (user) {
      onNavigate('studio');
    } else {
      onOpenAuth();
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-pink-100 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="font-display text-2xl font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 rounded"
        >
          <span className="bg-gradient-to-r from-pink-600 via-fuchsia-600 to-purple-600 bg-clip-text text-transparent">
            MUSE
          </span>
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 rounded ${
                  isActive
                    ? 'text-pink-700'
                    : 'text-[#5B4B73] hover:text-[#1A1026]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-gradient-to-r from-pink-600 to-purple-600" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Search + primary action + mobile drawer button */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-xs font-medium text-[#3D2E54] hover:border-pink-300 hover:bg-pink-50 hover:text-pink-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
            aria-label="Tìm kiếm bài hát và nghệ sĩ"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Tìm kiếm</span>
          </button>

          <button
            type="button"
            onClick={handlePrimaryClick}
            className="max-w-[180px] truncate rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:from-pink-500 hover:to-purple-500 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
          >
            {primaryCtaLabel}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-purple-200 text-[#1A1026] md:hidden"
            aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <nav className="border-t border-pink-100 bg-[#FAF6FC] px-4 py-3 md:hidden" aria-label="Menu di động">
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex h-11 items-center rounded-lg px-3 text-left text-sm font-medium ${
                  activeTab === item.id
                    ? 'bg-pink-100 text-pink-800'
                    : 'text-[#4C3D63] hover:bg-white hover:text-[#1A1026]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenSearch();
              }}
              className="flex h-11 items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-[#4C3D63] hover:bg-white hover:text-[#1A1026]"
            >
              <Search className="h-4 w-4" />
              Tìm kiếm bài hát & nghệ sĩ
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                if (user) {
                  onNavigate('studio');
                } else {
                  onOpenAuth();
                }
              }}
              className="flex h-11 items-center rounded-lg px-3 text-left text-sm font-semibold text-pink-700 hover:bg-white"
            >
              {user ? 'Tải nhạc & Tài khoản' : 'Đăng nhập / Đăng ký'}
            </button>
          </div>
        </nav>
      )}
    </header>
  );
};
