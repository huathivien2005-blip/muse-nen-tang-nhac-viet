import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  hashPassword,
  isSafeMediaUrl,
  loadDb,
  sanitizeUser,
  saveDb,
  verifyPassword,
  type StoredUser,
} from './server/store';
import { parseMusicSourceUrl } from './src/utils/embedParser';
import type { Artist, Genre, Mood, Playlist, Song } from './src/types';

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE = 'muse_session';

const ALLOWED_GENRES: Genre[] = [
  'Indie Pop',
  'Lo-fi / Acoustic',
  'Underground / Rap',
  'Rock / Alternative',
  'Nhạc Sinh Viên',
  'Sáng tác gốc',
];

const ALLOWED_MOODS: Mood[] = [
  'Chill đêm khuya',
  'Thanh xuân rực rỡ',
  'Sâu lắng suy tư',
  'Năng lượng đường phố',
  'Mộc mạc sinh viên',
];

interface SessionPayload {
  userId: string;
  role: 'listener' | 'artist' | 'admin';
  exp: number;
}

function signSession(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySession(token: string): SessionPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SessionPayload;
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) result[k] = decodeURIComponent(v);
  }
  return result;
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const maxAge = 60 * 60 * 24 * 7;
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'HttpOnly',
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'Max-Age=0', 'HttpOnly'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function getAuthenticatedUser(req: express.Request): StoredUser | null {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  let viaCookie = false;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[SESSION_COOKIE]) {
      token = cookies[SESSION_COOKIE];
      viaCookie = true;
    }
  }

  if (!token) return null;

  // Enforce CSRF protection on state-changing requests authenticated via cookies
  if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const customHeader = req.headers['x-requested-with'];
    const origin = req.headers.origin;
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const originMatches =
      typeof origin === 'string' && typeof host === 'string' && origin.includes(host);
    if (customHeader !== 'XMLHttpRequest' && !originMatches) {
      return null;
    }
  }

  const payload = verifySession(token);
  if (!payload) return null;

  const db = loadDb();
  return db.users.find((u) => u.id === payload.userId) || null;
}

function slugifyId(prefix: string, name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${prefix}-${clean || 'item'}-${crypto.randomBytes(3).toString('hex')}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Ensure DB and upload directories exist on startup
  loadDb();
  const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads', 'covers');
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  const AUDIO_UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads', 'audio');
  if (!fs.existsSync(AUDIO_UPLOADS_DIR)) {
    fs.mkdirSync(AUDIO_UPLOADS_DIR, { recursive: true });
  }

  // Upload cover image from user's local library (authenticated users)
  // Registered before global 1mb JSON parser so payloads up to 6mb (4MB binary) succeed.
  app.post('/api/uploads/cover', express.json({ limit: '6mb' }), (req, res) => {
    const currentUser = getAuthenticatedUser(req);
    if (!currentUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để tải ảnh bìa lên.' });
      return;
    }

    const { dataUrl } = req.body || {};
    if (typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Dữ liệu ảnh không hợp lệ.' });
      return;
    }

    const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.' });
      return;
    }

    const declaredFormat = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Kích thước ảnh tối đa là 4 MB.' });
      return;
    }

    // Verify image magic bytes
    const isJpeg =
      declaredFormat === 'jpeg' &&
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;
    const isPng =
      declaredFormat === 'png' &&
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47;
    const isWebp =
      declaredFormat === 'webp' &&
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP';

    if (!isJpeg && !isPng && !isWebp) {
      res.status(400).json({ error: 'Tệp ảnh không đúng định dạng hợp lệ.' });
      return;
    }

    const ext = declaredFormat === 'jpeg' ? 'jpg' : declaredFormat;
    const safeFilename = `cover-${crypto.randomBytes(8).toString('hex')}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, safeFilename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Đường dẫn tệp không hợp lệ.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ url: `/api/uploads/covers/${safeFilename}` });
  });

  // Serve uploaded cover images securely
  app.get('/api/uploads/covers/:filename', (req, res) => {
    const filename = req.params.filename || '';
    const match = /^cover-[a-f0-9]{16}\.(jpg|png|webp)$/.exec(filename);
    if (!match) {
      res.status(404).end();
      return;
    }

    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).end();
      return;
    }

    const mimeMap: Record<string, string> = {
      jpg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
    };
    res.setHeader('Content-Type', mimeMap[match[1]] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(targetPath);
  });

  // Upload MP3 audio file from user's personal library (authenticated users)
  app.post(
    '/api/uploads/audio',
    express.raw({
      type: ['audio/mpeg', 'audio/mp3', 'application/octet-stream'],
      limit: '16mb',
    }),
    (req, res) => {
      const currentUser = getAuthenticatedUser(req);
      if (!currentUser) {
        res.status(401).json({ error: 'Vui lòng đăng nhập để tải tệp MP3 lên.' });
        return;
      }

      const buffer = req.body;
      if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length > 15 * 1024 * 1024) {
        res.status(400).json({ error: 'Tệp MP3 không hợp lệ hoặc vượt quá 15 MB.' });
        return;
      }

      // Verify MP3 magic bytes: ID3v2 tag ('ID3') or MPEG audio frame sync (0xFF + 0xE0 mask)
      const isId3 =
        buffer.length >= 3 &&
        buffer[0] === 0x49 &&
        buffer[1] === 0x44 &&
        buffer[2] === 0x33;
      const isMpegFrame =
        buffer.length >= 2 &&
        buffer[0] === 0xff &&
        (buffer[1] & 0xe0) === 0xe0;

      if (!isId3 && !isMpegFrame) {
        res.status(400).json({ error: 'Tệp tải lên không đúng định dạng MP3 hợp lệ.' });
        return;
      }

      const safeFilename = `track-${crypto.randomBytes(8).toString('hex')}.mp3`;
      const targetPath = path.resolve(AUDIO_UPLOADS_DIR, safeFilename);
      if (!targetPath.startsWith(AUDIO_UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Đường dẫn tệp không hợp lệ.' });
        return;
      }

      fs.writeFileSync(targetPath, buffer);
      res.status(201).json({ url: `/api/uploads/audio/${safeFilename}` });
    }
  );

  // Serve uploaded MP3 audio files securely
  app.get('/api/uploads/audio/:filename', (req, res) => {
    const filename = req.params.filename || '';
    if (!/^track-[a-f0-9]{16}\.mp3$/.test(filename)) {
      res.status(404).end();
      return;
    }

    const targetPath = path.resolve(AUDIO_UPLOADS_DIR, filename);
    if (!targetPath.startsWith(AUDIO_UPLOADS_DIR + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).end();
      return;
    }

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(targetPath);
  });

  app.use(express.json({ limit: '1mb' }));

  // Fetch complete catalog + current session user
  app.get('/api/catalog', (req, res) => {
    const db = loadDb();
    const currentUser = getAuthenticatedUser(req);
    res.json({
      songs: db.songs,
      playlists: db.playlists,
      artists: db.artists,
      adminClaimed: Boolean(db.adminPasscodeHash),
      hasEnvAdminPasscode: Boolean(process.env.ADMIN_PASSCODE?.trim()),
      user: currentUser ? sanitizeUser(currentUser) : null,
    });
  });

  // Register listener or independent artist account
  app.post('/api/auth/register', (req, res) => {
    const { username, email, password, displayName, role, artistBio } = req.body || {};
    if (
      typeof username !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      typeof displayName !== 'string'
    ) {
      res.status(400).json({ error: 'Vui lòng điền đầy đủ thông tin đăng ký.' });
      return;
    }

    const cleanUsername = username.normalize('NFC').trim().toLowerCase();
    const cleanEmail = email.normalize('NFC').trim().toLowerCase();
    const cleanDisplay = displayName.normalize('NFC').trim();
    const cleanPassword = password.normalize('NFC');

    if (cleanUsername.length < 3 || cleanUsername.length > 30) {
      res.status(400).json({ error: 'Tên đăng nhập cần từ 3 đến 30 ký tự.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Email không đúng định dạng.' });
      return;
    }
    if (cleanPassword.length < 6 || cleanPassword.length > 100) {
      res.status(400).json({ error: 'Mật khẩu cần ít nhất 6 ký tự.' });
      return;
    }
    if (!cleanDisplay || cleanDisplay.length > 60) {
      res.status(400).json({ error: 'Tên hiển thị không hợp lệ.' });
      return;
    }

    const db = loadDb();
    if (
      db.users.some(
        (u) =>
          u.username.normalize('NFC').toLowerCase() === cleanUsername ||
          u.email.normalize('NFC').toLowerCase() === cleanEmail
      )
    ) {
      res.status(409).json({ error: 'Tên đăng nhập hoặc email đã được sử dụng.' });
      return;
    }

    const safeRole: 'listener' | 'artist' = role === 'artist' ? 'artist' : 'listener';
    const { hash, salt } = hashPassword(cleanPassword);
    const newUser: StoredUser = {
      id: slugifyId('user', cleanUsername),
      username: cleanUsername,
      email: cleanEmail,
      displayName: cleanDisplay,
      role: safeRole,
      artistBio: typeof artistBio === 'string' ? artistBio.normalize('NFC').trim().slice(0, 400) : undefined,
      favoriteSongIds: [],
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);

    // If registering as an independent artist, create their artist profile if not present
    if (
      safeRole === 'artist' &&
      !db.artists.some((a) => a.name.toLowerCase() === cleanDisplay.toLowerCase())
    ) {
      db.artists.unshift({
        id: slugifyId('artist', cleanDisplay),
        name: cleanDisplay,
        roleLabel: 'Nghệ sĩ độc lập · Thành viên MUSE',
        city: 'Việt Nam',
        bio:
          newUser.artistBio ||
          `${cleanDisplay} là nghệ sĩ độc lập hoạt động trên nền tảng MUSE.`,
        avatarUrl: 'svg-preset:rose',
        followers: 1,
        verifiedIndie: false,
      });
    }

    saveDb(db);

    const token = signSession({
      userId: newUser.id,
      role: newUser.role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    setSessionCookie(req, res, token);
    res.status(201).json({ user: sanitizeUser(newUser), token });
  });

  // Login with username, email, or displayName + password
  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body || {};
    if (typeof identifier !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Vui lòng nhập tài khoản và mật khẩu.' });
      return;
    }

    const lookup = identifier.normalize('NFC').trim().toLowerCase();
    if (!lookup || !password) {
      res.status(400).json({ error: 'Vui lòng nhập tài khoản và mật khẩu.' });
      return;
    }

    const db = loadDb();
    const candidates = db.users.filter(
      (u) =>
        u.username.normalize('NFC').trim().toLowerCase() === lookup ||
        u.email.normalize('NFC').trim().toLowerCase() === lookup ||
        u.displayName.normalize('NFC').trim().toLowerCase() === lookup
    );

    const passwordMatchesUser = (u: StoredUser): boolean => {
      if (
        verifyPassword(password, u.passwordHash, u.passwordSalt) ||
        verifyPassword(password.normalize('NFC'), u.passwordHash, u.passwordSalt)
      ) {
        return true;
      }
      if (u.role === 'admin') {
        const envPasscode = process.env.ADMIN_PASSCODE?.trim();
        if (envPasscode) {
          const a = Buffer.from(password);
          const b = Buffer.from(envPasscode);
          if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true;
        }
        if (
          db.adminPasscodeHash &&
          db.adminPasscodeSalt &&
          (verifyPassword(password, db.adminPasscodeHash, db.adminPasscodeSalt) ||
            verifyPassword(password.normalize('NFC'), db.adminPasscodeHash, db.adminPasscodeSalt))
        ) {
          return true;
        }
      }
      return false;
    };

    const user = candidates.find(passwordMatchesUser);

    if (!user) {
      res.status(401).json({ error: 'Tài khoản hoặc mật khẩu chưa chính xác.' });
      return;
    }

    const token = signSession({
      userId: user.id,
      role: user.role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    setSessionCookie(req, res, token);
    res.json({ user: sanitizeUser(user), token });
  });

  // First-run admin claim when ADMIN_PASSCODE env var is not configured
  app.post('/api/auth/claim-admin', (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      res.status(403).json({
        error: 'Hệ thống đã cấu hình mã quản trị viên từ biến môi trường.',
      });
      return;
    }

    const db = loadDb();
    if (db.adminPasscodeHash) {
      res.status(409).json({
        error: 'Tài khoản quản trị viên đã được kích hoạt trước đó. Vui lòng đăng nhập.',
      });
      return;
    }

    const { email, displayName, passcode } = req.body || {};
    if (
      typeof email !== 'string' ||
      typeof displayName !== 'string' ||
      typeof passcode !== 'string' ||
      passcode.length < 6
    ) {
      res.status(400).json({
        error: 'Vui lòng nhập email, tên hiển thị và mật khẩu quản trị từ 6 ký tự trở lên.',
      });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanDisplay = displayName.trim().slice(0, 60);
    const { hash, salt } = hashPassword(passcode);

    db.adminPasscodeHash = hash;
    db.adminPasscodeSalt = salt;
    db.adminEmail = cleanEmail;

    let adminUser = db.users.find((u) => u.role === 'admin' || u.email === cleanEmail);
    if (!adminUser) {
      adminUser = {
        id: 'user-admin-muse',
        username: 'admin',
        email: cleanEmail,
        displayName: cleanDisplay || 'Quản trị viên MUSE',
        role: 'admin',
        favoriteSongIds: [],
        passwordHash: hash,
        passwordSalt: salt,
        createdAt: new Date().toISOString(),
      };
      db.users.push(adminUser);
    } else {
      adminUser.role = 'admin';
      adminUser.passwordHash = hash;
      adminUser.passwordSalt = salt;
    }

    saveDb(db);

    const token = signSession({
      userId: adminUser.id,
      role: 'admin',
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    setSessionCookie(req, res, token);
    res.status(201).json({ user: sanitizeUser(adminUser), token });
  });

  // Admin login via passcode (env override takes precedence over claimed fallback hash)
  app.post('/api/auth/login-admin', (req, res) => {
    const { passcode } = req.body || {};
    if (typeof passcode !== 'string' || !passcode) {
      res.status(400).json({ error: 'Vui lòng nhập mật khẩu quản trị viên.' });
      return;
    }

    const db = loadDb();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    let valid = false;

    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (db.adminPasscodeHash && db.adminPasscodeSalt) {
      valid = verifyPassword(passcode, db.adminPasscodeHash, db.adminPasscodeSalt);
    }

    if (!valid) {
      res.status(401).json({ error: 'Mật khẩu quản trị viên không đúng.' });
      return;
    }

    let adminUser = db.users.find((u) => u.role === 'admin');
    if (!adminUser) {
      const { hash, salt } = hashPassword(passcode);
      adminUser = {
        id: 'user-admin-muse',
        username: 'admin',
        email: db.adminEmail || 'admin@muse.vn',
        displayName: 'Quản trị viên MUSE',
        role: 'admin',
        favoriteSongIds: [],
        passwordHash: hash,
        passwordSalt: salt,
        createdAt: new Date().toISOString(),
      };
      db.users.push(adminUser);
      saveDb(db);
    }

    const token = signSession({
      userId: adminUser.id,
      role: 'admin',
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    setSessionCookie(req, res, token);
    res.json({ user: sanitizeUser(adminUser), token });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Upload new song (any authenticated user: listener, artist, or admin) - permanently persisted in data/muse-db.json
  app.post('/api/songs', (req, res) => {
    const currentUser = getAuthenticatedUser(req);
    if (!currentUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để đăng bài hát lên MUSE.' });
      return;
    }

    const {
      title,
      artistName,
      sourceUrl,
      embedUrl,
      coverUrl,
      genre,
      mood,
      bpm,
      durationSec,
      description,
      lyrics,
      isOriginalGroupWork,
    } = req.body || {};

    if (
      typeof title !== 'string' ||
      typeof artistName !== 'string' ||
      typeof sourceUrl !== 'string' ||
      typeof description !== 'string'
    ) {
      res.status(400).json({ error: 'Thiếu thông tin bài hát bắt buộc.' });
      return;
    }

    const cleanTitle = title.trim().slice(0, 120);
    const cleanArtist = artistName.trim().slice(0, 80);
    const cleanSource = sourceUrl.trim().slice(0, 500);
    const cleanEmbedInput = typeof embedUrl === 'string' ? embedUrl.trim().slice(0, 600) : '';
    const cleanCover = typeof coverUrl === 'string' && coverUrl.trim() ? coverUrl.trim().slice(0, 500) : 'svg-preset:rose';
    const cleanDesc = description.trim().slice(0, 800);
    const cleanLyrics = typeof lyrics === 'string' ? lyrics.trim().slice(0, 5000) : '';

    if (!cleanTitle || !cleanArtist || !cleanSource) {
      res.status(400).json({ error: 'Tên bài hát, tên nghệ sĩ và link bài hát không được để trống.' });
      return;
    }

    if (!isSafeMediaUrl(cleanSource)) {
      res.status(400).json({ error: 'Link bài hát phải là URL http/https hợp lệ (SoundCloud, YouTube hoặc MP3).' });
      return;
    }
    if (cleanEmbedInput && !isSafeMediaUrl(cleanEmbedInput)) {
      res.status(400).json({ error: 'Link nhúng embed không hợp lệ.' });
      return;
    }
    if (!isSafeMediaUrl(cleanCover)) {
      res.status(400).json({ error: 'Link ảnh bìa không hợp lệ.' });
      return;
    }

    const parsed = parseMusicSourceUrl(cleanSource, cleanEmbedInput);
    if (!parsed.embedUrl) {
      res.status(400).json({
        error: 'Vui lòng cung cấp link YouTube, SoundCloud, file MP3 hoặc link nhúng embed hợp lệ.',
      });
      return;
    }
    const safeGenre: Genre = ALLOWED_GENRES.includes(genre) ? genre : 'Indie Pop';
    const safeMood: Mood = ALLOWED_MOODS.includes(mood) ? mood : 'Chill đêm khuya';
    const numericBpm = Number(bpm);
    const safeBpm =
      Number.isFinite(numericBpm) && numericBpm >= 45 && numericBpm <= 220
        ? Math.round(numericBpm)
        : 92;

    const db = loadDb();
    let artist = db.artists.find(
      (a) => a.name.toLowerCase() === cleanArtist.toLowerCase()
    );
    let createdArtist: Artist | undefined;
    if (!artist) {
      createdArtist = {
        id: slugifyId('artist', cleanArtist),
        name: cleanArtist,
        roleLabel: isOriginalGroupWork
          ? 'Tác giả / Cover Nhóm MUSE'
          : 'Nghệ sĩ độc lập · Việt Nam',
        city: 'Việt Nam',
        bio: `${cleanArtist} — nghệ sĩ góp mặt trên nền tảng nhạc Việt độc lập MUSE.`,
        avatarUrl: cleanCover,
        followers: 1,
        verifiedIndie: currentUser.role === 'admin',
      };
      db.artists.unshift(createdArtist);
      artist = createdArtist;
    }

    const numericDuration = Number(durationSec);
    const safeDuration =
      Number.isFinite(numericDuration) && numericDuration >= 10 && numericDuration <= 1800
        ? Math.round(numericDuration)
        : 215;

    const songId = slugifyId('song', cleanTitle);
    const newSong: Song = {
      id: songId,
      title: cleanTitle,
      artistId: artist.id,
      artistName: cleanArtist,
      sourceUrl: cleanSource,
      embedUrl: parsed.embedUrl,
      sourceType: parsed.sourceType,
      coverUrl: cleanCover,
      genre: safeGenre,
      mood: safeMood,
      bpm: safeBpm,
      durationSec: safeDuration,
      description: cleanDesc || 'Bản thu độc lập vừa được chia sẻ trên MUSE.',
      lyrics: cleanLyrics || undefined,
      isOriginalGroupWork: Boolean(isOriginalGroupWork),
      plays: 1,
      likes: 0,
      releaseDate: new Date().toISOString().slice(0, 10),
      isNewRelease: true,
      isTrending: false,
      uploadedByUserId: currentUser.id,
      uploadedByRole: currentUser.role,
      createdAt: new Date().toISOString(),
    };

    db.songs.unshift(newSong);

    // If marked as original group work, automatically add it to the "Góc Sáng Tác & Demo Thành Viên" playlist
    if (newSong.isOriginalGroupWork) {
      const origPlaylist = db.playlists.find((p) => p.id === 'pl-goc-sang-tac');
      if (origPlaylist && !origPlaylist.songIds.includes(newSong.id)) {
        origPlaylist.songIds.unshift(newSong.id);
      }
    }

    saveDb(db);
    res.status(201).json({ song: newSong, artist: createdArtist });
  });

  // Delete song (Admin or original uploader)
  app.delete('/api/songs/:id', (req, res) => {
    const currentUser = getAuthenticatedUser(req);
    if (!currentUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const db = loadDb();
    const target = db.songs.find((s) => s.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy bài hát.' });
      return;
    }

    const canDelete =
      currentUser.role === 'admin' ||
      target.uploadedByUserId === currentUser.id;
    if (!canDelete) {
      res.status(403).json({ error: 'Bạn không có quyền xóa bài hát này.' });
      return;
    }

    db.songs = db.songs.filter((s) => s.id !== target.id);
    for (const pl of db.playlists) {
      pl.songIds = pl.songIds.filter((id) => id !== target.id);
    }
    for (const u of db.users) {
      u.favoriteSongIds = u.favoriteSongIds.filter((id) => id !== target.id);
    }

    saveDb(db);
    res.json({ ok: true });
  });

  // Toggle favorite song for authenticated user
  app.post('/api/favorites/:songId', (req, res) => {
    const currentUser = getAuthenticatedUser(req);
    if (!currentUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để lưu bài hát yêu thích vào tài khoản.' });
      return;
    }
    const db = loadDb();
    const song = db.songs.find((s) => s.id === req.params.songId);
    if (!song) {
      res.status(404).json({ error: 'Không tìm thấy bài hát.' });
      return;
    }

    const exists = currentUser.favoriteSongIds.includes(song.id);
    if (exists) {
      currentUser.favoriteSongIds = currentUser.favoriteSongIds.filter((id) => id !== song.id);
      song.likes = Math.max(0, song.likes - 1);
    } else {
      currentUser.favoriteSongIds.unshift(song.id);
      song.likes += 1;
    }

    saveDb(db);
    res.json({ favoriteSongIds: currentUser.favoriteSongIds, likes: song.likes });
  });

  // Increment play count + daily play analytics
  app.post('/api/songs/:id/play', (req, res) => {
    const db = loadDb();
    const song = db.songs.find((s) => s.id === req.params.id);
    if (song) {
      song.plays += 1;
      const todayKey = new Date().toISOString().slice(0, 10);
      db.analytics.dailyPlays[todayKey] = (db.analytics.dailyPlays[todayKey] || 0) + 1;
      saveDb(db);
    }
    res.json({ ok: true });
  });

  // Record a platform visit
  app.post('/api/analytics/visit', (_req, res) => {
    const db = loadDb();
    const todayKey = new Date().toISOString().slice(0, 10);
    db.analytics.totalVisits += 1;
    db.analytics.dailyVisits[todayKey] = (db.analytics.dailyVisits[todayKey] || 0) + 1;
    saveDb(db);
    res.json({ ok: true });
  });

  // Admin-only integrated platform statistics
  app.get('/api/admin/stats', (req, res) => {
    const currentUser = getAuthenticatedUser(req);
    if (!currentUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập bằng tài khoản Quản trị viên.' });
      return;
    }
    if (currentUser.role !== 'admin') {
      res.status(403).json({ error: 'Chỉ Quản trị viên mới có quyền xem thống kê hệ thống.' });
      return;
    }

    const db = loadDb();
    const todayKey = new Date().toISOString().slice(0, 10);

    const last7Days: Array<{
      date: string;
      label: string;
      visits: number;
      plays: number;
      registrations: number;
    }> = [];

    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - i);
      const key = d.toISOString().slice(0, 10);
      const dayLabel = `${key.slice(8, 10)}/${key.slice(5, 7)}`;
      const regCount = db.users.filter((u) => u.createdAt?.slice(0, 10) === key).length;
      last7Days.push({
        date: key,
        label: i === 0 ? 'Hôm nay' : dayLabel,
        visits: db.analytics.dailyVisits[key] || 0,
        plays: db.analytics.dailyPlays[key] || 0,
        registrations: regCount,
      });
    }

    const listenerCount = db.users.filter((u) => u.role === 'listener').length;
    const artistCount = db.users.filter((u) => u.role === 'artist').length;
    const adminCount = db.users.filter((u) => u.role === 'admin').length;
    const todayRegistrations = db.users.filter(
      (u) => u.createdAt?.slice(0, 10) === todayKey
    ).length;

    const recentUsers = [...db.users]
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .slice(0, 8)
      .map((u) => ({
        id: u.id,
        displayName: u.displayName,
        role: u.role,
        createdAt: u.createdAt,
      }));

    const totalPlays = db.songs.reduce((sum, s) => sum + (s.plays || 0), 0);
    const totalLikes = db.songs.reduce((sum, s) => sum + (s.likes || 0), 0);
    const communityUploadedSongs = db.songs.filter(
      (s) => s.uploadedByRole && s.uploadedByRole !== 'seed'
    ).length;
    const originalGroupSongs = db.songs.filter((s) => s.isOriginalGroupWork).length;

    const topSongs = [...db.songs]
      .sort((a, b) => b.plays - a.plays)
      .slice(0, 6)
      .map((s) => ({
        id: s.id,
        title: s.title,
        artistName: s.artistName,
        genre: s.genre,
        plays: s.plays,
        likes: s.likes,
        sourceType: s.sourceType,
      }));

    const genreMap = new Map<Genre, { songCount: number; plays: number }>();
    for (const g of ALLOWED_GENRES) {
      genreMap.set(g, { songCount: 0, plays: 0 });
    }
    for (const s of db.songs) {
      const current = genreMap.get(s.genre) || { songCount: 0, plays: 0 };
      current.songCount += 1;
      current.plays += s.plays || 0;
      genreMap.set(s.genre, current);
    }
    const genreBreakdown = Array.from(genreMap.entries())
      .map(([genre, val]) => ({
        genre,
        songCount: val.songCount,
        plays: val.plays,
      }))
      .sort((a, b) => b.plays - a.plays);

    res.json({
      generatedAt: new Date().toISOString(),
      visits: {
        totalVisits: db.analytics.totalVisits,
        todayVisits: db.analytics.dailyVisits[todayKey] || 0,
        last7Days,
      },
      registrations: {
        totalUsers: db.users.length,
        listenerCount,
        artistCount,
        adminCount,
        todayRegistrations,
        recentUsers,
      },
      content: {
        totalPlays,
        todayPlays: db.analytics.dailyPlays[todayKey] || 0,
        totalLikes,
        totalSongs: db.songs.length,
        communityUploadedSongs,
        originalGroupSongs,
        totalPlaylists: db.playlists.length,
        totalArtists: db.artists.length,
        topSongs,
        genreBreakdown,
      },
    });
  });

  // Create custom playlist (Authenticated users)
  app.post('/api/playlists', (req, res) => {
    const currentUser = getAuthenticatedUser(req);
    if (!currentUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để tạo playlist mới.' });
      return;
    }

    const { title, moodOrGenre, description, coverUrl, songIds } = req.body || {};
    if (typeof title !== 'string' || typeof description !== 'string' || !title.trim()) {
      res.status(400).json({ error: 'Vui lòng nhập tên và mô tả playlist.' });
      return;
    }

    const cleanCover =
      typeof coverUrl === 'string' && isSafeMediaUrl(coverUrl.trim())
        ? coverUrl.trim()
        : '/src/assets/images/playlist_dem_mua_1796132620238.jpg';

    const db = loadDb();
    const validIds = Array.isArray(songIds)
      ? songIds.filter((id): id is string => typeof id === 'string' && db.songs.some((s) => s.id === id))
      : [];

    const newPlaylist: Playlist = {
      id: slugifyId('pl', title.trim()),
      title: title.trim().slice(0, 100),
      moodOrGenre:
        typeof moodOrGenre === 'string' && moodOrGenre.trim()
          ? moodOrGenre.trim().slice(0, 80)
          : 'Tâm trạng tự chọn',
      description: description.trim().slice(0, 500),
      coverUrl: cleanCover,
      songIds: validIds,
      curatorName: currentUser.displayName,
      createdAt: new Date().toISOString(),
    };

    db.playlists.unshift(newPlaylist);
    saveDb(db);
    res.status(201).json({ playlist: newPlaylist });
  });

  // AI Mood Music Recommendation (Server-side Gemini API using gemini-4-hydrogen)
  app.post('/api/ai/recommend', async (req, res) => {
    const { moodPrompt, preferredGenre } = req.body || {};
    if (typeof moodPrompt !== 'string' || !moodPrompt.trim()) {
      res.status(400).json({ error: 'Hãy mô tả tâm trạng hoặc khung cảnh hiện tại của bạn.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thêm khóa trong Settings > Secrets.',
      });
      return;
    }

    const db = loadDb();
    const catalogSummary = db.songs.slice(0, 40).map((s) => ({
      id: s.id,
      title: s.title,
      artistName: s.artistName,
      genre: s.genre,
      mood: s.mood,
      bpm: s.bpm,
      description: s.description,
    }));

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const promptText = `Tâm trạng người nghe mô tả: "${moodPrompt.trim().slice(0, 300)}".
Thể loại ưu tiên (nếu có): "${typeof preferredGenre === 'string' ? preferredGenre : 'Không giới hạn'}".
Danh sách bài hát hiện có trên nền tảng MUSE:
${JSON.stringify(catalogSummary)}

Hãy chọn từ 3 đến 5 bài hát phù hợp nhất từ danh sách trên (chỉ sử dụng đúng các giá trị "id" có trong danh sách) và giải thích ngắn gọn, tinh tế bằng tiếng Việt tự nhiên, không viết hoa tùy tiện.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptText,
        config: {
          systemInstruction:
            'Bạn là biên tập viên âm nhạc của MUSE - Nền tảng nhạc Việt độc lập. Luôn viết tiếng Việt chuẩn xác, câu văn tự nhiên, không viết hoa linh tinh, tôn trọng âm nhạc indie và sinh viên Việt Nam.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              moodSummary: {
                type: Type.STRING,
                description: 'Tóm tắt ngắn 1 câu về không khí âm nhạc phù hợp với tâm trạng người nghe.',
              },
              curatorNote: {
                type: Type.STRING,
                description: 'Lời nhắn gợi mở từ biên tập viên MUSE (2 câu ngắn).',
              },
              recommendedSongs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    songId: {
                      type: Type.STRING,
                      description: 'ID chính xác của bài hát trong danh sách được cung cấp.',
                    },
                    reason: {
                      type: Type.STRING,
                      description: 'Lý do ngắn gọn vì sao bài hát hợp với tâm trạng này.',
                    },
                  },
                },
              },
            },
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      const validIds = new Set(db.songs.map((s) => s.id));
      const filteredRecs = Array.isArray(parsed.recommendedSongs)
        ? parsed.recommendedSongs.filter(
            (item: { songId?: string; reason?: string }) =>
              typeof item?.songId === 'string' && validIds.has(item.songId)
          )
        : [];

      res.json({
        moodSummary: parsed.moodSummary || 'Gợi ý nhạc Việt độc lập theo cảm xúc của bạn',
        curatorNote: parsed.curatorNote || 'Thả mình theo những giai điệu phù hợp nhất lúc này.',
        recommendedSongs: filteredRecs,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể kết nối AI gợi ý lúc này.';
      res.status(502).json({ error: `Lỗi AI gợi ý nhạc: ${msg}` });
    }
  });

  // Frontend serving: Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MUSE server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
