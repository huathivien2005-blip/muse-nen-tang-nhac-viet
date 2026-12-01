import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, ShieldCheck, X } from 'lucide-react';
import type { User } from '../types';
import {
  claimAdminAccess,
  loginAccount,
  loginAdminAccess,
  registerAccount,
} from '../services/api';

interface AuthModalProps {
  isOpen: boolean;
  adminClaimed: boolean;
  hasEnvAdminPasscode: boolean;
  onClose: () => void;
  onSuccess: (user: User) => void;
}

type AuthTab = 'login' | 'register' | 'admin';

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  adminClaimed,
  hasEnvAdminPasscode,
  onClose,
  onSuccess,
}) => {
  const [tab, setTab] = useState<AuthTab>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [role, setRole] = useState<'listener' | 'artist'>('listener');
  const [artistBio, setArtistBio] = useState('');

  const [adminEmail, setAdminEmail] = useState('huathivien2005@gmail.com');
  const [adminDisplayName, setAdminDisplayName] = useState('Quản trị viên MUSE');
  const [adminPasscode, setAdminPasscode] = useState('');

  const [showLoginPw, setShowLoginPw] = useState(false);
  const [showRegPw, setShowRegPw] = useState(false);
  const [showAdminPw, setShowAdminPw] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { user } = await loginAccount({ identifier, password: loginPassword });
      onSuccess(user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { user } = await registerAccount({
        username,
        email,
        password: regPassword,
        displayName,
        role,
        artistBio: role === 'artist' ? artistBio : undefined,
      });
      onSuccess(user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng ký thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (!adminClaimed && !hasEnvAdminPasscode) {
        const { user } = await claimAdminAccess({
          email: adminEmail,
          displayName: adminDisplayName,
          passcode: adminPasscode,
        });
        onSuccess(user);
        onClose();
      } else {
        const { user } = await loginAdminAccess({ passcode: adminPasscode });
        onSuccess(user);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xác thực quản trị viên thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1026]/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Tài khoản MUSE"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-pink-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-lg border border-purple-200 text-[#5B4B73] hover:bg-pink-50 hover:text-[#1A1026]"
          aria-label="Đóng cửa sổ tài khoản"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="font-display text-xl font-bold text-[#1A1026]">
          Tài khoản MUSE
        </h2>
        <p className="mt-1 text-xs text-[#5B4B73]">
          Lưu bài hát yêu thích, tạo playlist và tải nhạc độc lập lên nền tảng.
        </p>

        {/* Segmented Tab Switcher */}
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-lg bg-[#FAF6FC] p-1 border border-purple-100">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError(null);
            }}
            className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'login'
                ? 'bg-white text-[#1A1026] shadow-sm'
                : 'text-[#6E5C85] hover:text-[#1A1026]'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setError(null);
            }}
            className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'register'
                ? 'bg-white text-[#1A1026] shadow-sm'
                : 'text-[#6E5C85] hover:text-[#1A1026]'
            }`}
          >
            Đăng ký
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('admin');
              setError(null);
            }}
            className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'admin'
                ? 'bg-white text-pink-700 shadow-sm'
                : 'text-[#6E5C85] hover:text-[#1A1026]'
            }`}
          >
            Quản trị viên
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        {tab === 'login' && (
          <form onSubmit={handleLoginSubmit} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="login-id" className="block text-xs font-medium text-[#3D2E54]">
                Email, tên đăng nhập hoặc tên hiển thị
              </label>
              <input
                id="login-id"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="email@domain.com hoặc tên đăng nhập"
                className="mt-1.5 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="login-pw" className="block text-xs font-medium text-[#3D2E54]">
                Mật khẩu
              </label>
              <div className="relative mt-1.5">
                <input
                  id="login-pw"
                  name="password"
                  type={showLoginPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Nhập mật khẩu của bạn"
                  className="h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] pr-10 pl-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPw((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#6E5C85] hover:text-[#1A1026]"
                  aria-label={showLoginPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showLoginPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 py-2.5 text-sm font-semibold text-white hover:from-pink-500 hover:to-purple-500 disabled:opacity-60 transition-colors"
            >
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>

            <p className="text-center text-[11px] text-[#6E5C85]">
              Chưa có tài khoản? Chuyển sang mục <button type="button" onClick={() => { setTab('register'); setError(null); }} className="font-semibold text-pink-700 hover:underline">Đăng ký</button> hoặc <button type="button" onClick={() => { setTab('admin'); setError(null); }} className="font-semibold text-purple-700 hover:underline">Quản trị viên</button>.
            </p>
          </form>
        )}

        {tab === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('listener')}
                className={`rounded-lg border p-2.5 text-left transition-colors ${
                  role === 'listener'
                    ? 'border-pink-400 bg-pink-50 text-[#1A1026]'
                    : 'border-purple-200 bg-[#FAF6FC] text-[#5B4B73]'
                }`}
              >
                <p className="text-xs font-semibold">Thành viên</p>
                <p className="mt-0.5 text-[11px] text-[#6E5C85]">Nghe, đăng nhạc & playlist</p>
              </button>
              <button
                type="button"
                onClick={() => setRole('artist')}
                className={`rounded-lg border p-2.5 text-left transition-colors ${
                  role === 'artist'
                    ? 'border-pink-400 bg-pink-50 text-[#1A1026]'
                    : 'border-purple-200 bg-[#FAF6FC] text-[#5B4B73]'
                }`}
              >
                <p className="text-xs font-semibold">Nghệ sĩ độc lập</p>
                <p className="mt-0.5 text-[11px] text-[#6E5C85]">Tạo hồ sơ nghệ sĩ & đăng nhạc</p>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-username" className="block text-xs font-medium text-[#3D2E54]">
                  Tên đăng nhập
                </label>
                <input
                  id="reg-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="vd: minhkhoi"
                  className="mt-1 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-display" className="block text-xs font-medium text-[#3D2E54]">
                  {role === 'artist' ? 'Nghệ danh' : 'Tên hiển thị'}
                </label>
                <input
                  id="reg-display"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={role === 'artist' ? 'vd: Ban nhạc Mây' : 'vd: Minh Khôi'}
                  className="mt-1 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-[#3D2E54]">
                Email
              </label>
              <input
                id="reg-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@example.com"
                className="mt-1 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-pw" className="block text-xs font-medium text-[#3D2E54]">
                Mật khẩu (tối thiểu 6 ký tự)
              </label>
              <div className="relative mt-1">
                <input
                  id="reg-pw"
                  name="password"
                  type={showRegPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Tạo mật khẩu an toàn"
                  className="h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] pr-10 pl-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPw((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#6E5C85] hover:text-[#1A1026]"
                  aria-label={showRegPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showRegPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {role === 'artist' && (
              <div>
                <label htmlFor="reg-bio" className="block text-xs font-medium text-[#3D2E54]">
                  Giới thiệu ngắn về âm nhạc của bạn
                </label>
                <textarea
                  id="reg-bio"
                  rows={2}
                  value={artistBio}
                  onChange={(e) => setArtistBio(e.target.value)}
                  placeholder="Phong cách âm nhạc, thành phố hoặc nhóm sinh viên của bạn..."
                  className="mt-1 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] p-2.5 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 py-2.5 text-sm font-semibold text-white hover:from-pink-500 hover:to-purple-500 disabled:opacity-60 transition-colors"
            >
              {loading ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}
            </button>
          </form>
        )}

        {tab === 'admin' && (
          <form onSubmit={handleAdminSubmit} className="mt-4 space-y-3.5">
            <div className="rounded-lg border border-pink-200 bg-pink-50 p-3 text-xs text-pink-950">
              <div className="flex items-center gap-2 font-semibold text-pink-800">
                <ShieldCheck className="h-4 w-4 text-pink-600" />
                {!adminClaimed && !hasEnvAdminPasscode
                  ? 'Thiết lập quyền Quản trị viên lần đầu'
                  : 'Đăng nhập Quản trị viên nền tảng'}
              </div>
              <p className="mt-1 text-[11px] text-pink-900/80">
                {!adminClaimed && !hasEnvAdminPasscode
                  ? 'Tạo mật khẩu quản trị riêng để đăng bài hát mới, quản lý kho nhạc và sáng tác gốc.'
                  : 'Nhập mật khẩu quản trị viên để truy cập trình quản lý và đăng nhạc.'}
              </p>
            </div>

            {!adminClaimed && !hasEnvAdminPasscode && (
              <>
                <div>
                  <label htmlFor="admin-email" className="block text-xs font-medium text-[#3D2E54]">
                    Email quản trị viên
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] focus:border-pink-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="admin-name" className="block text-xs font-medium text-[#3D2E54]">
                    Tên hiển thị
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    required
                    value={adminDisplayName}
                    onChange={(e) => setAdminDisplayName(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] px-3 text-sm text-[#1A1026] focus:border-pink-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="admin-passcode" className="block text-xs font-medium text-[#3D2E54]">
                {!adminClaimed && !hasEnvAdminPasscode
                  ? 'Tạo mật khẩu quản trị (tối thiểu 6 ký tự)'
                  : 'Mật khẩu quản trị viên'}
              </label>
              <div className="relative mt-1">
                <input
                  id="admin-passcode"
                  type={showAdminPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  minLength={6}
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  placeholder="Nhập mật khẩu quản trị"
                  className="h-10 w-full rounded-lg border border-purple-200 bg-[#FAF6FC] pr-10 pl-3 text-sm text-[#1A1026] placeholder-[#8E7EA8] focus:border-pink-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPw((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#6E5C85] hover:text-[#1A1026]"
                  aria-label={showAdminPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showAdminPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 py-2.5 text-sm font-semibold text-white hover:from-pink-500 hover:to-purple-500 disabled:opacity-60 transition-colors"
            >
              {loading
                ? 'Đang xác thực...'
                : !adminClaimed && !hasEnvAdminPasscode
                  ? 'Kích hoạt tài khoản Quản trị viên'
                  : 'Đăng nhập Quản trị viên'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
