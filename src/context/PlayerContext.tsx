import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Song } from '../types';
import { recordSongPlay } from '../services/api';

interface PlayerContextValue {
  currentSong: Song | null;
  isPlaying: boolean;
  queue: Song[];
  autoRadio: boolean;
  currentTime: number;
  duration: number;
  isQueueOpen: boolean;
  isEmbedStageOpen: boolean;
  setAutoRadio: (val: boolean) => void;
  setIsQueueOpen: (open: boolean) => void;
  setIsEmbedStageOpen: (open: boolean) => void;
  playSong: (song: Song, queueOverride?: Song[]) => void;
  togglePlay: () => void;
  skipNext: () => void;
  skipPrev: () => void;
  addToQueue: (song: Song) => void;
  removeFromQueue: (songId: string) => void;
  clearQueue: () => void;
  seekTo: (seconds: number) => void;
  startAutoRadio: (seedSong?: Song) => void;
  setAllSongsRef: (songs: Song[]) => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export const PlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [allSongs, setAllSongs] = useState<Song[]>([]);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [queue, setQueue] = useState<Song[]>([]);
  const [history, setHistory] = useState<Song[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoRadio, setAutoRadio] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isEmbedStageOpen, setIsEmbedStageOpen] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const setAllSongsRef = useCallback((songs: Song[]) => {
    setAllSongs(songs);
  }, []);

  const pickNextRadioSong = useCallback(
    (referenceSong: Song | null, excludeIds: Set<string>): Song | null => {
      if (allSongs.length === 0) return null;
      const candidates = allSongs.filter((s) => !excludeIds.has(s.id));
      const pool = candidates.length > 0 ? candidates : allSongs;
      if (!referenceSong) {
        return pool[Math.floor(Math.random() * pool.length)];
      }
      const scored = pool
        .map((candidate) => {
          let score = 0;
          if (candidate.mood === referenceSong.mood) score += 3;
          if (candidate.genre === referenceSong.genre) score += 2;
          if (Math.abs(candidate.bpm - referenceSong.bpm) <= 15) score += 1;
          return { candidate, score: score + Math.random() * 0.5 };
        })
        .sort((a, b) => b.score - a.score);
      return scored[0]?.candidate || null;
    },
    [allSongs]
  );

  const playSong = useCallback((song: Song, queueOverride?: Song[]) => {
    setCurrentSong((prev) => {
      if (prev && prev.id !== song.id) {
        setHistory((h) => [prev, ...h].slice(0, 20));
      }
      return song;
    });
    if (queueOverride) {
      setQueue(queueOverride.filter((item) => item.id !== song.id));
    }
    setCurrentTime(0);
    setDuration(song.durationSec || 180);
    setIsPlaying(true);

    if (song.sourceType === 'youtube' || song.sourceType === 'soundcloud') {
      setIsEmbedStageOpen(true);
    }

    void recordSongPlay(song.id);
  }, []);

  const skipNext = useCallback(() => {
    if (queue.length > 0) {
      const [next, ...rest] = queue;
      setQueue(rest);
      playSong(next);
      return;
    }

    if (autoRadio) {
      const exclude = new Set<string>(history.slice(0, 5).map((s) => s.id));
      if (currentSong) exclude.add(currentSong.id);
      const radioTrack = pickNextRadioSong(currentSong, exclude);
      if (radioTrack) {
        playSong(radioTrack);
        return;
      }
    }

    setIsPlaying(false);
  }, [autoRadio, currentSong, history, pickNextRadioSong, playSong, queue]);

  const skipPrev = useCallback(() => {
    if (currentTime > 4 && audioRef.current && currentSong?.sourceType === 'mp3') {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (history.length > 0) {
      const [prevSong, ...rest] = history;
      setHistory(rest);
      if (currentSong) {
        setQueue((q) => [currentSong, ...q]);
      }
      setCurrentSong(prevSong);
      setCurrentTime(0);
      setDuration(prevSong.durationSec || 180);
      setIsPlaying(true);
      if (prevSong.sourceType === 'youtube' || prevSong.sourceType === 'soundcloud') {
        setIsEmbedStageOpen(true);
      }
    }
  }, [currentSong, currentTime, history]);

  const sendYouTubeCommand = useCallback((command: 'playVideo' | 'pauseVideo') => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: command, args: [] }),
        '*'
      );
    } catch {
      // Ignore cross-origin postMessage failures
    }
  }, []);

  const togglePlay = useCallback(() => {
    if (!currentSong) {
      if (allSongs.length > 0) {
        playSong(allSongs[0], allSongs.slice(1, 6));
      }
      return;
    }
    setIsPlaying((prev) => {
      const next = !prev;
      if (currentSong.sourceType === 'mp3' && audioRef.current) {
        if (next) {
          void audioRef.current.play().catch(() => {});
        } else {
          audioRef.current.pause();
        }
      } else if (currentSong.sourceType === 'youtube') {
        sendYouTubeCommand(next ? 'playVideo' : 'pauseVideo');
      }
      return next;
    });
  }, [allSongs, currentSong, playSong, sendYouTubeCommand]);

  const addToQueue = useCallback((song: Song) => {
    setQueue((prev) => {
      if (prev.some((item) => item.id === song.id)) return prev;
      return [...prev, song];
    });
  }, []);

  const removeFromQueue = useCallback((songId: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== songId));
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
  }, []);

  const seekTo = useCallback(
    (seconds: number) => {
      setCurrentTime(seconds);
      if (currentSong?.sourceType === 'mp3' && audioRef.current) {
        audioRef.current.currentTime = seconds;
      } else if (currentSong?.sourceType === 'youtube') {
        try {
          iframeRef.current?.contentWindow?.postMessage(
            JSON.stringify({ event: 'command', func: 'seekTo', args: [seconds, true] }),
            '*'
          );
        } catch {
          // Ignore cross-origin seek errors
        }
      }
    },
    [currentSong]
  );

  const startAutoRadio = useCallback(
    (seedSong?: Song) => {
      setAutoRadio(true);
      const base = seedSong || currentSong || allSongs[0];
      if (!base) return;
      const related = allSongs
        .filter((s) => s.id !== base.id)
        .sort((a, b) => {
          const scoreA = (a.mood === base.mood ? 2 : 0) + (a.genre === base.genre ? 1 : 0);
          const scoreB = (b.mood === base.mood ? 2 : 0) + (b.genre === base.genre ? 1 : 0);
          return scoreB - scoreA;
        })
        .slice(0, 6);
      playSong(base, related);
    },
    [allSongs, currentSong, playSong]
  );

  // Sync HTML5 <audio> strictly for uploaded direct MP3 links
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;

    if (currentSong.sourceType !== 'mp3' || !currentSong.embedUrl) {
      audio.pause();
      return;
    }

    const resolvedAudioUrl = new URL(currentSong.embedUrl, window.location.href).href;
    if (audio.src !== resolvedAudioUrl) {
      audio.src = resolvedAudioUrl;
      audio.load();
    }

    if (isPlaying) {
      void audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [currentSong, isPlaying]);

  // Progress timer for embedded YouTube/SoundCloud tracks
  useEffect(() => {
    if (!currentSong || !isPlaying || currentSong.sourceType === 'mp3') return;
    const timer = window.setInterval(() => {
      setCurrentTime((prev) => {
        const limit = currentSong.durationSec || 180;
        if (prev + 1 >= limit) {
          return prev;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [currentSong, isPlaying]);

  const resolvedEmbedSrc = (() => {
    if (!currentSong) return '';
    if (currentSong.sourceType === 'youtube' && currentSong.embedUrl) {
      const sep = currentSong.embedUrl.includes('?') ? '&' : '?';
      return `${currentSong.embedUrl}${sep}autoplay=1&enablejsapi=1`;
    }
    if (currentSong.sourceType === 'soundcloud' && currentSong.embedUrl) {
      return currentSong.embedUrl.replace('auto_play=false', 'auto_play=true');
    }
    return currentSong.embedUrl;
  })();

  const isIframeSource =
    currentSong?.sourceType === 'youtube' || currentSong?.sourceType === 'soundcloud';

  return (
    <PlayerContext.Provider
      value={{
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
        addToQueue,
        removeFromQueue,
        clearQueue,
        seekTo,
        startAutoRadio,
        setAllSongsRef,
      }}
    >
      {children}

      {/* Direct MP3 HTML5 Audio element (only used when song source is an MP3 URL) */}
      <audio
        ref={audioRef}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
        }}
        onEnded={() => skipNext()}
      />

      {/* Persistent Embedded Player Stage (YouTube / SoundCloud) - kept mounted so playback continues when collapsed */}
      {currentSong && isIframeSource && resolvedEmbedSrc && (
        <div
          className={`fixed right-4 bottom-24 z-40 w-[340px] sm:w-[390px] overflow-hidden rounded-2xl border border-pink-200 bg-white shadow-2xl transition-all ${
            isEmbedStageOpen
              ? 'opacity-100 pointer-events-auto translate-y-0'
              : 'opacity-0 pointer-events-none translate-y-4 h-0 border-0 shadow-none'
          }`}
          aria-hidden={!isEmbedStageOpen}
        >
          <div className="flex items-center justify-between border-b border-pink-100 bg-[#FAF6FC] px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#1A1026]">
                {currentSong.title}
              </p>
              <p className="truncate text-[11px] text-[#6E5C85]">
                {currentSong.artistName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsEmbedStageOpen(false)}
              className="rounded-md px-2.5 py-1 text-[11px] font-medium text-pink-700 hover:bg-pink-100 transition-colors shrink-0"
              aria-label="Thu gọn trình phát nhúng"
            >
              Thu gọn
            </button>
          </div>
          <div
            className={
              currentSong.sourceType === 'soundcloud'
                ? 'h-[166px] w-full bg-[#FAF6FC]'
                : 'aspect-video w-full bg-black'
            }
          >
            <iframe
              ref={iframeRef}
              key={currentSong.id}
              src={resolvedEmbedSrc}
              title={`Trình phát nhúng ${currentSong.title}`}
              className="h-full w-full border-0"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </PlayerContext.Provider>
  );
};

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}
