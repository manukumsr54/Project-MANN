import {
  ArrowDown,
  ArrowUp,
  Disc3,
  Heart,
  ListMusic,
  Pause,
  Pencil,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  PLAYBACK_RATES,
  useAudioPlayer,
} from '../../app/providers/AudioPlayerContext';
import { Card } from '../../components/common/Card';
import { formatAudioTime } from '../../components/layout/AudioDockSlot';
import { AudioVisualizer } from './AudioVisualizer';
import type { SongDto } from './musicApi';

interface NowPlayingAndQueuePanelProps {
  onEditMetadata: (song: SongDto) => void;
}

const SLEEP_OPTIONS = [
  { label: 'Off', value: 0 },
  { label: '15m', value: 15 },
  { label: '30m', value: 30 },
  { label: '45m', value: 45 },
  { label: '60m', value: 60 },
] as const;

export function NowPlayingAndQueuePanel({
  onEditMetadata,
}: NowPlayingAndQueuePanelProps) {
  const {
    activeTrack,
    queue,
    currentIndex,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    playbackRate,
    shuffle,
    repeatMode,
    sleepTimerMinutes,
    sleepTimerRemainingSec,
    togglePlayPause,
    playNext,
    playPrevious,
    seek,
    setVolume,
    toggleMute,
    setPlaybackRate,
    toggleShuffle,
    cycleRepeatMode,
    toggleFavourite,
    setSleepTimer,
    playQueueAtIndex,
    removeFromQueue,
    reorderQueue,
    clearQueue,
  } = useAudioPlayer();

  const effectiveDuration =
    activeTrack && duration > 0
      ? duration
      : (activeTrack?.durationSeconds ?? 0);
  const progressPct =
    effectiveDuration > 0
      ? Math.min(100, (currentTime / effectiveDuration) * 100)
      : 0;
  const effectiveVolume = isMuted ? 0 : volume;

  return (
    <div className="space-y-4">
      {/* Now Playing Deck */}
      <Card variant="deep" className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emphasis">
            Now Playing
          </span>
          {activeTrack && (
            <button
              type="button"
              onClick={() => onEditMetadata(activeTrack)}
              className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-surface/65 px-2 py-0.5 text-[11px] text-text-secondary transition-colors duration-150 hover:border-accent/55 hover:text-text-primary"
            >
              <Pencil className="h-3 w-3 text-accent" aria-hidden="true" />
              <span>Edit Info</span>
            </button>
          )}
        </div>

        {!activeTrack ? (
          <div className="flex flex-col items-center py-6 text-center">
            <div className="mann-icon-well flex h-20 w-20 items-center justify-center rounded-2xl text-accent">
              <Disc3 className="h-9 w-9" aria-hidden="true" />
            </div>
            <p className="mt-4 text-sm font-medium text-text-primary">
              Select a track to play
            </p>
            <p className="mt-1 text-xs text-text-secondary">
              Playback persists across all MANN modules.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Artwork & Metadata */}
            <div className="flex items-center gap-3.5">
              <div className="mann-icon-well relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl text-accent">
                {activeTrack.artworkUrl ? (
                  <img
                    src={activeTrack.artworkUrl}
                    alt={activeTrack.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Disc3 className="h-8 w-8" aria-hidden="true" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="truncate text-base font-semibold text-text-primary">
                    {activeTrack.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => void toggleFavourite(activeTrack)}
                    aria-label="Toggle favourite"
                    className={`shrink-0 transition-colors duration-150 ${
                      activeTrack.isFavourite
                        ? 'text-accent'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 ${activeTrack.isFavourite ? 'fill-current' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
                <p className="truncate text-xs font-medium text-text-secondary">
                  {activeTrack.artist || 'Personal Library'}
                </p>
                <p className="truncate text-[11px] text-text-muted">
                  {[activeTrack.album, activeTrack.format.toUpperCase()]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            </div>

            {/* Audio Visualizer */}
            <AudioVisualizer />

            {/* Interactive Seek Scrubber */}
            <div className="space-y-1">
              <div className="relative flex items-center">
                <div className="mann-audio-progress-track pointer-events-none h-1.5 w-full">
                  <div
                    className="mann-audio-progress-fill h-full"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  aria-label="Seek track time"
                  min={0}
                  max={effectiveDuration > 0 ? effectiveDuration : 100}
                  step={0.1}
                  value={Math.min(currentTime, effectiveDuration || 100)}
                  onChange={(e) => seek(Number(e.target.value))}
                  className="mann-range-overlay"
                />
              </div>
              <div className="flex justify-between font-mono text-[11px] text-text-muted tabular-nums">
                <span>{formatAudioTime(currentTime)}</span>
                <span>{formatAudioTime(effectiveDuration)}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={toggleShuffle}
                aria-label="Toggle shuffle"
                title="Shuffle (S)"
                className={`mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                  shuffle ? 'mann-icon-btn-active text-accent' : ''
                }`}
              >
                <Shuffle className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={playPrevious}
                  aria-label="Previous track"
                  title="Previous (P)"
                  className="mann-icon-btn inline-flex h-9 w-9 items-center justify-center rounded-full"
                >
                  <SkipBack className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                  className="mann-btn-primary inline-flex h-10 w-10 items-center justify-center rounded-full"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4 translate-x-0.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => playNext(false)}
                  aria-label="Next track"
                  title="Next (N)"
                  className="mann-icon-btn inline-flex h-9 w-9 items-center justify-center rounded-full"
                >
                  <SkipForward className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={cycleRepeatMode}
                aria-label={`Repeat mode: ${repeatMode}`}
                title={`Repeat: ${repeatMode} (R)`}
                className={`mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                  repeatMode !== 'off' ? 'mann-icon-btn-active text-accent' : ''
                }`}
              >
                {repeatMode === 'one' ? (
                  <Repeat1 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Repeat className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Volume + Playback Speed + Sleep Timer */}
            <div className="space-y-3 border-t border-border/50 pt-3">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="mann-icon-btn inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
                >
                  {isMuted || effectiveVolume === 0 ? (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  )}
                </button>

                <div className="relative flex flex-1 items-center">
                  <div className="mann-audio-progress-track pointer-events-none h-1.5 w-full">
                    <div
                      className="mann-audio-progress-fill h-full"
                      style={{ width: `${effectiveVolume * 100}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    aria-label="Playback volume"
                    min={0}
                    max={1}
                    step={0.01}
                    value={effectiveVolume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="mann-range-overlay"
                  />
                </div>

                <span className="w-8 text-right font-mono text-[11px] text-text-muted tabular-nums">
                  {Math.round(effectiveVolume * 100)}%
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background-alt/70 px-2.5 py-1.5 text-xs">
                  <span className="text-text-secondary">Speed</span>
                  <select
                    aria-label="Playback speed"
                    value={playbackRate}
                    onChange={(e) => setPlaybackRate(Number(e.target.value))}
                    className="bg-transparent font-mono text-xs text-emphasis focus:outline-none"
                  >
                    {PLAYBACK_RATES.map((rate) => (
                      <option key={rate} value={rate} className="bg-background-alt">
                        {rate}x
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background-alt/70 px-2.5 py-1.5 text-xs">
                  <span className="inline-flex items-center gap-1 text-text-secondary">
                    <Timer className="h-3 w-3 text-accent" aria-hidden="true" />
                    {sleepTimerRemainingSec !== null
                      ? formatAudioTime(sleepTimerRemainingSec)
                      : 'Sleep'}
                  </span>
                  <select
                    aria-label="Sleep timer"
                    value={sleepTimerMinutes ?? 0}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setSleepTimer(val > 0 ? val : null);
                    }}
                    className="bg-transparent font-mono text-xs text-emphasis focus:outline-none"
                  >
                    {SLEEP_OPTIONS.map((opt) => (
                      <option
                        key={opt.value}
                        value={opt.value}
                        className="bg-background-alt"
                      >
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-text-muted">
              Shortcuts: <span className="text-text-secondary">Space</span> play/pause ·{' '}
              <span className="text-text-secondary">N/P</span> next/prev ·{' '}
              <span className="text-text-secondary">←/→</span> seek ·{' '}
              <span className="text-text-secondary">S/R/M</span> shuffle/repeat/mute
            </p>
          </div>
        )}
      </Card>

      {/* Queue Panel */}
      <Card variant="midnight" className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ListMusic className="h-4 w-4 text-accent" aria-hidden="true" />
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-text-primary">
              Queue ({queue.length})
            </h3>
          </div>

          {queue.length > 0 && (
            <button
              type="button"
              onClick={clearQueue}
              className="inline-flex items-center gap-1 text-[11px] text-text-secondary hover:text-error"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {queue.length === 0 ? (
          <p className="py-4 text-center text-xs text-text-secondary">
            Queue is empty. Play or enqueue any track.
          </p>
        ) : (
          <ul className="max-h-72 space-y-1 overflow-y-auto pr-1">
            {queue.map((item, idx) => {
              const isCurrent = idx === currentIndex;
              return (
                <li
                  key={`${item.id}-${idx}`}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors duration-150 ${
                    isCurrent
                      ? 'border-accent/45 bg-active/45 text-text-primary'
                      : 'border-transparent hover:bg-surface/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => playQueueAtIndex(idx)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p
                      className={`truncate font-medium ${
                        isCurrent ? 'text-emphasis' : 'text-text-primary'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="truncate text-[11px] text-text-secondary">
                      {item.artist}
                    </p>
                  </button>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => reorderQueue(idx, idx - 1)}
                      disabled={idx === 0}
                      aria-label="Move up in queue"
                      className="mann-icon-btn inline-flex h-6 w-6 items-center justify-center rounded disabled:opacity-30"
                    >
                      <ArrowUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => reorderQueue(idx, idx + 1)}
                      disabled={idx === queue.length - 1}
                      aria-label="Move down in queue"
                      className="mann-icon-btn inline-flex h-6 w-6 items-center justify-center rounded disabled:opacity-30"
                    >
                      <ArrowDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromQueue(idx)}
                      aria-label="Remove from queue"
                      className="mann-icon-btn inline-flex h-6 w-6 items-center justify-center rounded hover:text-error"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
