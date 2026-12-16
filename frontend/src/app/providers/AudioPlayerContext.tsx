import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  recordSongPlay,
  updateSongMetadata,
  type SongDto,
} from '../../modules/music/musicApi';

export type RepeatMode = 'off' | 'all' | 'one';

export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

interface PlayerPreferences {
  volume: number;
  isMuted: boolean;
  playbackRate: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
}

const PREFS_STORAGE_KEY = 'mann.music.prefs.v1';

function loadPlayerPreferences(): PlayerPreferences {
  const defaults: PlayerPreferences = {
    volume: 0.85,
    isMuted: false,
    playbackRate: 1,
    shuffle: false,
    repeatMode: 'off',
  };

  if (typeof window === 'undefined') return defaults;

  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PlayerPreferences>;
    return {
      volume:
        typeof parsed.volume === 'number' &&
        parsed.volume >= 0 &&
        parsed.volume <= 1
          ? parsed.volume
          : defaults.volume,
      isMuted: typeof parsed.isMuted === 'boolean' ? parsed.isMuted : false,
      playbackRate:
        typeof parsed.playbackRate === 'number' &&
        parsed.playbackRate >= 0.5 &&
        parsed.playbackRate <= 2
          ? parsed.playbackRate
          : defaults.playbackRate,
      shuffle: typeof parsed.shuffle === 'boolean' ? parsed.shuffle : false,
      repeatMode:
        parsed.repeatMode === 'all' ||
        parsed.repeatMode === 'one' ||
        parsed.repeatMode === 'off'
          ? parsed.repeatMode
          : 'off',
    };
  } catch {
    return defaults;
  }
}

function savePlayerPreferences(prefs: PlayerPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

export interface AudioPlayerContextValue {
  readonly isEnabled: boolean;
  readonly isDockVisible: boolean;
  readonly activeTrack: SongDto | null;
  readonly queue: readonly SongDto[];
  readonly currentIndex: number;
  readonly isPlaying: boolean;
  readonly isBuffering: boolean;
  readonly currentTime: number;
  readonly duration: number;
  readonly volume: number;
  readonly isMuted: boolean;
  readonly playbackRate: number;
  readonly shuffle: boolean;
  readonly repeatMode: RepeatMode;
  readonly playbackError: string | null;
  readonly sleepTimerMinutes: number | null;
  readonly sleepTimerRemainingSec: number | null;
  readonly libraryRevision: number;
  readonly analyserNode: AnalyserNode | null;
  playTrack: (song: SongDto, contextQueue?: SongDto[]) => void;
  playQueueAtIndex: (index: number, newQueue?: SongDto[]) => void;
  togglePlayPause: () => void;
  playNext: (fromEndedEvent?: boolean) => void;
  playPrevious: () => void;
  seek: (timeSeconds: number) => void;
  setVolume: (nextVolume: number) => void;
  toggleMute: () => void;
  setPlaybackRate: (rate: number) => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  addToQueue: (song: SongDto) => void;
  playNextInQueue: (song: SongDto) => void;
  removeFromQueue: (index: number) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  toggleFavourite: (song: SongDto) => Promise<SongDto | null>;
  setSleepTimer: (minutes: number | null) => void;
  syncSongInPlayer: (updated: SongDto) => void;
  handleSongDeleted: (songId: string) => void;
  notifyLibraryChanged: () => void;
  dismissError: () => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export function AudioPlayerProvider({ children }: { children: ReactNode }) {
  const initialPrefs = useMemo(() => loadPlayerPreferences(), []);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);

  const [queue, setQueue] = useState<SongDto[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const [volume, setVolumeState] = useState(initialPrefs.volume);
  const [isMuted, setIsMuted] = useState(initialPrefs.isMuted);
  const [playbackRate, setPlaybackRateState] = useState(initialPrefs.playbackRate);
  const [shuffle, setShuffle] = useState(initialPrefs.shuffle);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>(initialPrefs.repeatMode);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);
  const [sleepTimerEndsAt, setSleepTimerEndsAt] = useState<number | null>(null);
  const [sleepTimerRemainingSec, setSleepTimerRemainingSec] = useState<number | null>(
    null,
  );
  const [libraryRevision, setLibraryRevision] = useState(0);

  // Refs synced for event listeners so audio element listeners never hold stale closures.
  const queueRef = useRef<SongDto[]>(queue);
  const currentIndexRef = useRef<number>(currentIndex);
  const shuffleRef = useRef<boolean>(shuffle);
  const repeatModeRef = useRef<RepeatMode>(repeatMode);
  const shuffleVisitedRef = useRef<Set<number>>(new Set());
  const loadedTrackIdRef = useRef<string | null>(null);
  const recordedPlayTrackKeyRef = useRef<string | null>(null);

  queueRef.current = queue;
  currentIndexRef.current = currentIndex;
  shuffleRef.current = shuffle;
  repeatModeRef.current = repeatMode;

  const activeTrack =
    currentIndex >= 0 && currentIndex < queue.length
      ? (queue[currentIndex] ?? null)
      : null;

  const notifyLibraryChanged = useCallback(() => {
    setLibraryRevision((prev) => prev + 1);
  }, []);

  // Persist user player preferences
  useEffect(() => {
    savePlayerPreferences({
      volume,
      isMuted,
      playbackRate,
      shuffle,
      repeatMode,
    });
  }, [volume, isMuted, playbackRate, shuffle, repeatMode]);

  const ensureAudioElement = useCallback((): HTMLAudioElement | null => {
    if (typeof window === 'undefined') return null;

    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = 'metadata';
      audio.crossOrigin = 'anonymous';
      audioRef.current = audio;
    }
    return audioRef.current;
  }, []);

  const ensureVisualizerConnected = useCallback((audio: HTMLAudioElement) => {
    if (typeof window === 'undefined') return;
    if (sourceNodeRef.current) {
      if (audioCtxRef.current?.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => {});
      }
      return;
    }

    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return;

      const ctx = new Ctx();
      const source = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      analyser.connect(ctx.destination);

      audioCtxRef.current = ctx;
      sourceNodeRef.current = source;
      setAnalyserNode(analyser);

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Visualizer falls back cleanly if Web Audio fails or is restricted.
    }
  }, []);

  const loadAndPlayIndex = useCallback(
    (targetIndex: number, targetQueue: SongDto[], forceReload = false) => {
      const song = targetQueue[targetIndex];
      const audio = ensureAudioElement();
      if (!song || !audio) return;

      if (song.isMissing) {
        setIsPlaying(false);
        setPlaybackError(
          `Audio file for "${song.title}" is missing from ${song.storageLocation}. Place it back in storage or remove the entry.`,
        );
        return;
      }

      setPlaybackError(null);
      const streamSrc = song.streamUrl;
      const playInstanceKey = `${song.id}:${Date.now()}`;

      if (loadedTrackIdRef.current !== song.id || forceReload) {
        loadedTrackIdRef.current = song.id;
        audio.src = streamSrc;
        audio.load();
        setCurrentTime(0);
        setDuration(song.durationSeconds || 0);
      }

      audio.volume = isMuted ? 0 : volume;
      audio.playbackRate = playbackRate;
      ensureVisualizerConnected(audio);

      recordedPlayTrackKeyRef.current = playInstanceKey;
      void audio
        .play()
        .then(() => {
          setIsPlaying(true);
          if (recordedPlayTrackKeyRef.current === playInstanceKey) {
            recordedPlayTrackKeyRef.current = null;
            void recordSongPlay(song.id)
              .then(({ song: updatedSong }) => {
                setQueue((prev) =>
                  prev.map((s) => (s.id === updatedSong.id ? updatedSong : s)),
                );
                notifyLibraryChanged();
              })
              .catch(() => {});
          }
        })
        .catch((err: unknown) => {
          setIsPlaying(false);
          if (err instanceof DOMException && err.name === 'NotAllowedError') {
            setPlaybackError(
              'Click Play to start browser audio playback.',
            );
          } else {
            setPlaybackError(
              `Unable to play "${song.title}". Check that the audio file exists and its codec (${song.format.toUpperCase()}) is supported by your browser.`,
            );
          }
        });
    },
    [
      ensureAudioElement,
      ensureVisualizerConnected,
      isMuted,
      notifyLibraryChanged,
      playbackRate,
      volume,
    ],
  );

  const playNext = useCallback(
    (fromEndedEvent = false) => {
      const currentQueue = queueRef.current;
      const idx = currentIndexRef.current;
      if (currentQueue.length === 0) return;

      if (fromEndedEvent && repeatModeRef.current === 'one') {
        const audio = audioRef.current;
        if (audio) {
          audio.currentTime = 0;
          void audio.play().catch(() => {});
          const currentSong = currentQueue[idx];
          if (currentSong) {
            void recordSongPlay(currentSong.id)
              .then(({ song: updatedSong }) => {
                setQueue((prev) =>
                  prev.map((s) => (s.id === updatedSong.id ? updatedSong : s)),
                );
                notifyLibraryChanged();
              })
              .catch(() => {});
          }
        }
        return;
      }

      let nextIndex = -1;

      if (shuffleRef.current) {
        if (currentQueue.length === 1) {
          nextIndex = repeatModeRef.current === 'all' || !fromEndedEvent ? 0 : -1;
        } else {
          shuffleVisitedRef.current.add(idx);
          const unvisited = currentQueue
            .map((_, i) => i)
            .filter((i) => !shuffleVisitedRef.current.has(i));

          if (unvisited.length > 0) {
            nextIndex =
              unvisited[Math.floor(Math.random() * unvisited.length)] ?? 0;
          } else if (repeatModeRef.current === 'all' || !fromEndedEvent) {
            shuffleVisitedRef.current.clear();
            const candidates = currentQueue
              .map((_, i) => i)
              .filter((i) => i !== idx);
            nextIndex =
              candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
          }
        }
      } else {
        if (idx + 1 < currentQueue.length) {
          nextIndex = idx + 1;
        } else if (repeatModeRef.current === 'all' || !fromEndedEvent) {
          nextIndex = 0;
        }
      }

      if (nextIndex === -1) {
        setIsPlaying(false);
        return;
      }

      setCurrentIndex(nextIndex);
      loadAndPlayIndex(nextIndex, currentQueue, true);
    },
    [loadAndPlayIndex, notifyLibraryChanged],
  );

  const playPrevious = useCallback(() => {
    const currentQueue = queueRef.current;
    const idx = currentIndexRef.current;
    const audio = audioRef.current;
    if (currentQueue.length === 0) return;

    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    let prevIndex = idx - 1;
    if (prevIndex < 0) {
      prevIndex = repeatModeRef.current === 'all' ? currentQueue.length - 1 : 0;
    }

    setCurrentIndex(prevIndex);
    loadAndPlayIndex(prevIndex, currentQueue, true);
  }, [loadAndPlayIndex]);

  const playTrack = useCallback(
    (song: SongDto, contextQueue?: SongDto[]) => {
      const nextQueue =
        contextQueue && contextQueue.length > 0 ? contextQueue : [song];
      const foundIndex = nextQueue.findIndex((item) => item.id === song.id);
      const targetIndex = foundIndex >= 0 ? foundIndex : 0;

      shuffleVisitedRef.current.clear();
      shuffleVisitedRef.current.add(targetIndex);
      setQueue(nextQueue);
      setCurrentIndex(targetIndex);
      loadAndPlayIndex(targetIndex, nextQueue, true);
    },
    [loadAndPlayIndex],
  );

  const playQueueAtIndex = useCallback(
    (index: number, newQueue?: SongDto[]) => {
      const targetQueue = newQueue ?? queueRef.current;
      if (index < 0 || index >= targetQueue.length) return;
      if (newQueue) {
        shuffleVisitedRef.current.clear();
        setQueue(newQueue);
      }
      shuffleVisitedRef.current.add(index);
      setCurrentIndex(index);
      loadAndPlayIndex(index, targetQueue, true);
    },
    [loadAndPlayIndex],
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    const current =
      currentIndexRef.current >= 0
        ? queueRef.current[currentIndexRef.current]
        : null;
    if (!current) return;

    if (!audio || loadedTrackIdRef.current !== current.id) {
      loadAndPlayIndex(currentIndexRef.current, queueRef.current, true);
      return;
    }

    if (audio.paused) {
      ensureVisualizerConnected(audio);
      setPlaybackError(null);
      void audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
          setPlaybackError(`Unable to resume "${current.title}".`);
        });
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [ensureVisualizerConnected, loadAndPlayIndex]);

  const seek = useCallback((timeSeconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const maxTime = Number.isFinite(audio.duration) ? audio.duration : duration;
    const clamped = Math.max(0, Math.min(timeSeconds, maxTime || timeSeconds));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, [duration]);

  const setVolume = useCallback((nextVolume: number) => {
    const clamped = Math.max(0, Math.min(1, nextVolume));
    setVolumeState(clamped);
    if (clamped > 0) setIsMuted(false);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.volume = next ? 0 : volume;
      }
      return next;
    });
  }, [volume]);

  const setPlaybackRate = useCallback((rate: number) => {
    const clamped = Math.max(0.5, Math.min(2, rate));
    setPlaybackRateState(clamped);
    if (audioRef.current) {
      audioRef.current.playbackRate = clamped;
    }
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const next = !prev;
      shuffleVisitedRef.current.clear();
      if (next && currentIndexRef.current >= 0) {
        shuffleVisitedRef.current.add(currentIndexRef.current);
      }
      return next;
    });
  }, []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  }, []);

  const addToQueue = useCallback(
    (song: SongDto) => {
      setQueue((prev) => {
        const next = [...prev, song];
        if (currentIndexRef.current === -1 && next.length === 1) {
          setCurrentIndex(0);
          queueRef.current = next;
          currentIndexRef.current = 0;
          loadAndPlayIndex(0, next, true);
        }
        return next;
      });
    },
    [loadAndPlayIndex],
  );

  const playNextInQueue = useCallback(
    (song: SongDto) => {
      setQueue((prev) => {
        const idx = currentIndexRef.current;
        if (idx === -1 || prev.length === 0) {
          const next = [song];
          setCurrentIndex(0);
          queueRef.current = next;
          currentIndexRef.current = 0;
          loadAndPlayIndex(0, next, true);
          return next;
        }
        const next = [...prev];
        next.splice(idx + 1, 0, song);
        return next;
      });
    },
    [loadAndPlayIndex],
  );

  const removeFromQueue = useCallback(
    (removeIndex: number) => {
      const prev = queueRef.current;
      if (removeIndex < 0 || removeIndex >= prev.length) return;

      const next = prev.filter((_, idx) => idx !== removeIndex);
      const activeIdx = currentIndexRef.current;

      if (next.length === 0) {
        audioRef.current?.pause();
        loadedTrackIdRef.current = null;
        setQueue([]);
        setCurrentIndex(-1);
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
        return;
      }

      if (removeIndex < activeIdx) {
        setQueue(next);
        setCurrentIndex(activeIdx - 1);
      } else if (removeIndex === activeIdx) {
        const nextActive = Math.min(activeIdx, next.length - 1);
        setQueue(next);
        setCurrentIndex(nextActive);
        loadAndPlayIndex(nextActive, next, true);
      } else {
        setQueue(next);
      }
    },
    [loadAndPlayIndex],
  );

  const reorderQueue = useCallback((fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    setQueue((prev) => {
      if (
        fromIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex < 0 ||
        toIndex >= prev.length
      ) {
        return prev;
      }

      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return prev;
      next.splice(toIndex, 0, moved);

      setCurrentIndex((curr) => {
        if (curr === fromIndex) return toIndex;
        if (fromIndex < curr && toIndex >= curr) return curr - 1;
        if (fromIndex > curr && toIndex <= curr) return curr + 1;
        return curr;
      });

      return next;
    });
  }, []);

  const clearQueue = useCallback(() => {
    audioRef.current?.pause();
    loadedTrackIdRef.current = null;
    setQueue([]);
    setCurrentIndex(-1);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackError(null);
  }, []);

  const syncSongInPlayer = useCallback((updated: SongDto) => {
    setQueue((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  }, []);

  const handleSongDeleted = useCallback(
    (songId: string) => {
      const prev = queueRef.current;
      const activeId = prev[currentIndexRef.current]?.id;
      const filtered = prev.filter((s) => s.id !== songId);
      if (filtered.length === prev.length) return;

      if (filtered.length === 0) {
        clearQueue();
        return;
      }

      if (activeId === songId) {
        const nextIdx = Math.min(currentIndexRef.current, filtered.length - 1);
        setQueue(filtered);
        setCurrentIndex(nextIdx);
        loadAndPlayIndex(nextIdx, filtered, true);
      } else if (activeId) {
        const newIdx = filtered.findIndex((s) => s.id === activeId);
        setQueue(filtered);
        setCurrentIndex(newIdx);
      }
    },
    [clearQueue, loadAndPlayIndex],
  );

  const toggleFavourite = useCallback(
    async (song: SongDto): Promise<SongDto | null> => {
      try {
        const { song: updated } = await updateSongMetadata(song.id, {
          isFavourite: !song.isFavourite,
        });
        syncSongInPlayer(updated);
        notifyLibraryChanged();
        return updated;
      } catch {
        return null;
      }
    },
    [notifyLibraryChanged, syncSongInPlayer],
  );

  const setSleepTimer = useCallback((minutes: number | null) => {
    if (minutes === null || minutes <= 0) {
      setSleepTimerMinutes(null);
      setSleepTimerEndsAt(null);
      setSleepTimerRemainingSec(null);
      return;
    }
    const endsAt = Date.now() + minutes * 60_000;
    setSleepTimerMinutes(minutes);
    setSleepTimerEndsAt(endsAt);
    setSleepTimerRemainingSec(minutes * 60);
  }, []);

  const dismissError = useCallback(() => setPlaybackError(null), []);

  // Wire singleton HTMLAudioElement DOM events once
  useEffect(() => {
    const audio = ensureAudioElement();
    if (!audio) return;

    audio.volume = isMuted ? 0 : volume;
    audio.playbackRate = playbackRate;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onDurationChange = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onPlay = () => {
      setIsPlaying(true);
      setIsBuffering(false);
    };
    const onPause = () => {
      setIsPlaying(false);
      setIsBuffering(false);
    };
    const onWaiting = () => setIsBuffering(true);
    const onCanPlay = () => setIsBuffering(false);
    const onEnded = () => playNext(true);
    const onError = () => {
      setIsPlaying(false);
      setIsBuffering(false);
      const track = queueRef.current[currentIndexRef.current];
      setPlaybackError(
        track
          ? `Audio file unavailable or unsupported format for "${track.title}".`
          : 'Audio playback error encountered.',
      );
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('loadedmetadata', onDurationChange);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('loadedmetadata', onDurationChange);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
    // Run only once on mount so playback never tears down across route navigation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sleep timer countdown
  useEffect(() => {
    if (!sleepTimerEndsAt) return;

    const interval = window.setInterval(() => {
      const remainingMs = sleepTimerEndsAt - Date.now();
      if (remainingMs <= 0) {
        audioRef.current?.pause();
        setIsPlaying(false);
        setSleepTimerMinutes(null);
        setSleepTimerEndsAt(null);
        setSleepTimerRemainingSec(null);
        window.clearInterval(interval);
        return;
      }
      setSleepTimerRemainingSec(Math.ceil(remainingMs / 1000));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [sleepTimerEndsAt]);

  // Media Session API integration for OS media keys and lock screen metadata
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return;
    }

    const mediaSession = navigator.mediaSession;
    if (!activeTrack) {
      mediaSession.metadata = null;
      mediaSession.playbackState = 'none';
      return;
    }

    const artwork = activeTrack.artworkUrl
      ? [
          {
            src: `${window.location.origin}${activeTrack.artworkUrl}`,
            sizes: '512x512',
          },
        ]
      : [];

    try {
      mediaSession.metadata = new MediaMetadata({
        title: activeTrack.title,
        artist: activeTrack.artist,
        album: activeTrack.album,
        artwork,
      });
      mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    } catch {
      // Ignore MediaMetadata errors on partial browser implementations.
    }

    mediaSession.setActionHandler('play', () => togglePlayPause());
    mediaSession.setActionHandler('pause', () => togglePlayPause());
    mediaSession.setActionHandler('previoustrack', () => playPrevious());
    mediaSession.setActionHandler('nexttrack', () => playNext(false));
    mediaSession.setActionHandler('seekbackward', (details) => {
      const offset = details.seekOffset ?? 10;
      seek((audioRef.current?.currentTime ?? 0) - offset);
    });
    mediaSession.setActionHandler('seekforward', (details) => {
      const offset = details.seekOffset ?? 10;
      seek((audioRef.current?.currentTime ?? 0) + offset);
    });
    mediaSession.setActionHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        seek(details.seekTime);
      }
    });
  }, [activeTrack, isPlaying, playNext, playPrevious, seek, togglePlayPause]);

  // Global keyboard shortcuts when an active track is loaded
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!activeTrack) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;

      const key = event.key.toLowerCase();
      if (event.code === 'Space') {
        event.preventDefault();
        togglePlayPause();
      } else if (key === 'm') {
        toggleMute();
      } else if (key === 'n') {
        playNext(false);
      } else if (key === 'p') {
        playPrevious();
      } else if (key === 's') {
        toggleShuffle();
      } else if (key === 'r') {
        cycleRepeatMode();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        seek((audioRef.current?.currentTime ?? 0) + 5);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        seek((audioRef.current?.currentTime ?? 0) - 5);
      } else if (event.shiftKey && event.key === 'ArrowUp') {
        event.preventDefault();
        setVolume(volume + 0.05);
      } else if (event.shiftKey && event.key === 'ArrowDown') {
        event.preventDefault();
        setVolume(volume - 0.05);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeTrack,
    cycleRepeatMode,
    playNext,
    playPrevious,
    seek,
    setVolume,
    toggleMute,
    togglePlayPause,
    toggleShuffle,
    volume,
  ]);

  const value = useMemo<AudioPlayerContextValue>(
    () => ({
      isEnabled: true,
      isDockVisible: activeTrack !== null,
      activeTrack,
      queue,
      currentIndex,
      isPlaying,
      isBuffering,
      currentTime,
      duration,
      volume,
      isMuted,
      playbackRate,
      shuffle,
      repeatMode,
      playbackError,
      sleepTimerMinutes,
      sleepTimerRemainingSec,
      libraryRevision,
      analyserNode,
      playTrack,
      playQueueAtIndex,
      togglePlayPause,
      playNext,
      playPrevious,
      seek,
      setVolume,
      toggleMute,
      setPlaybackRate,
      toggleShuffle,
      cycleRepeatMode,
      addToQueue,
      playNextInQueue,
      removeFromQueue,
      reorderQueue,
      clearQueue,
      toggleFavourite,
      setSleepTimer,
      syncSongInPlayer,
      handleSongDeleted,
      notifyLibraryChanged,
      dismissError,
    }),
    [
      activeTrack,
      addToQueue,
      analyserNode,
      clearQueue,
      currentIndex,
      currentTime,
      cycleRepeatMode,
      dismissError,
      duration,
      handleSongDeleted,
      isBuffering,
      isMuted,
      isPlaying,
      libraryRevision,
      notifyLibraryChanged,
      playNext,
      playNextInQueue,
      playPrevious,
      playQueueAtIndex,
      playTrack,
      playbackError,
      playbackRate,
      queue,
      removeFromQueue,
      reorderQueue,
      repeatMode,
      seek,
      setPlaybackRate,
      setSleepTimer,
      setVolume,
      shuffle,
      sleepTimerMinutes,
      sleepTimerRemainingSec,
      syncSongInPlayer,
      toggleFavourite,
      toggleMute,
      togglePlayPause,
      toggleShuffle,
      volume,
    ],
  );

  return (
    <AudioPlayerContext.Provider value={value}>
      {children}
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer(): AudioPlayerContextValue {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) {
    throw new Error('useAudioPlayer must be used inside AudioPlayerProvider.');
  }
  return ctx;
}
