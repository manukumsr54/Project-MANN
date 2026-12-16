import {
  Disc3,
  Heart,
  ListMusic,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAudioPlayer } from '../../app/providers/AudioPlayerContext';
import { MannLink } from '../common/MannLink';

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Globally accessible persistent mini-player dock anchored at the bottom of AppShell.
 * Remains mounted across all MANN routes while an active track is loaded.
 */
export function AudioDockSlot() {
  const {
    isDockVisible,
    activeTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    playbackRate,
    playbackError,
    sleepTimerRemainingSec,
    togglePlayPause,
    playNext,
    playPrevious,
    seek,
    setVolume,
    toggleMute,
    toggleFavourite,
    dismissError,
  } = useAudioPlayer();

  if (!isDockVisible || !activeTrack) {
    return null;
  }

  const effectiveDuration =
    duration > 0 ? duration : activeTrack.durationSeconds || 0;
  const progressPercent =
    effectiveDuration > 0
      ? Math.min(100, (currentTime / effectiveDuration) * 100)
      : 0;
  const effectiveVolume = isMuted ? 0 : volume;

  return (
    <aside
      aria-label="Persistent audio player dock"
      className="mann-audio-dock sticky bottom-0 z-30 px-3 py-2.5 sm:px-5"
    >
      {playbackError && (
        <div className="mx-auto mb-2 flex max-w-[1200px] items-center justify-between gap-3 rounded-lg border border-error-border bg-error-bg px-3 py-1.5 text-xs text-error">
          <span className="truncate">{playbackError}</span>
          <button
            type="button"
            onClick={dismissError}
            aria-label="Dismiss playback error"
            className="shrink-0 text-text-secondary hover:text-text-primary"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.5fr)_minmax(0,1fr)]">
        {/* Track artwork, title, artist, and favourite toggle */}
        <div className="flex min-w-0 items-center justify-between gap-3 md:justify-start">
          <div className="flex min-w-0 items-center gap-3">
            <MannLink
              to="/music"
              title="Open MANN Music"
              className="mann-icon-well relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg text-accent"
            >
              {activeTrack.artworkUrl ? (
                <img
                  src={activeTrack.artworkUrl}
                  alt={activeTrack.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Disc3 className="h-5 w-5" aria-hidden="true" />
              )}
            </MannLink>

            <div className="min-w-0">
              <MannLink
                to="/music"
                className="block truncate text-sm font-medium text-text-primary transition-colors duration-150 hover:text-emphasis"
              >
                {activeTrack.title}
              </MannLink>
              <p className="truncate text-xs text-text-secondary">
                {activeTrack.artist || 'Personal Library'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void toggleFavourite(activeTrack)}
            aria-label={
              activeTrack.isFavourite
                ? 'Remove from favourites'
                : 'Add to favourites'
            }
            title={
              activeTrack.isFavourite
                ? 'Remove from favourites'
                : 'Add to favourites'
            }
            className={`mann-icon-btn inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
              activeTrack.isFavourite ? 'text-accent' : ''
            }`}
          >
            <Heart
              className={`h-4 w-4 ${activeTrack.isFavourite ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Transport & Interactive Seek Progress Bar */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={playPrevious}
              aria-label="Previous track"
              title="Previous (P)"
              className="mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-full"
            >
              <SkipBack className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              className="mann-btn-primary inline-flex h-9 w-9 items-center justify-center rounded-full"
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
              className="mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-full"
            >
              <SkipForward className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex w-full max-w-md items-center gap-2.5">
            <span className="w-9 text-right font-mono text-[11px] text-text-secondary tabular-nums">
              {formatAudioTime(currentTime)}
            </span>

            <div className="relative flex flex-1 items-center">
              <div className="mann-audio-progress-track pointer-events-none h-1.5 w-full">
                <div
                  className="mann-audio-progress-fill h-full"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <input
                type="range"
                aria-label="Seek playback position"
                min={0}
                max={effectiveDuration > 0 ? effectiveDuration : 100}
                step={0.1}
                value={Math.min(currentTime, effectiveDuration || 100)}
                onChange={(e) => seek(Number(e.target.value))}
                className="mann-range-overlay"
              />
            </div>

            <span className="w-9 font-mono text-[11px] text-text-secondary tabular-nums">
              {formatAudioTime(effectiveDuration)}
            </span>
          </div>
        </div>

        {/* Speed/Sleep badges, Volume slider & Queue route shortcut */}
        <div className="hidden items-center justify-end gap-2.5 md:flex">
          {playbackRate !== 1 && (
            <span className="rounded-md border border-accent/35 bg-active/40 px-1.5 py-0.5 font-mono text-[10px] text-emphasis">
              {playbackRate}x
            </span>
          )}

          {sleepTimerRemainingSec !== null && (
            <span
              title="Sleep timer active"
              className="inline-flex items-center gap-1 rounded-md border border-accent/35 bg-active/40 px-1.5 py-0.5 font-mono text-[10px] text-emphasis"
            >
              <Timer className="h-3 w-3" aria-hidden="true" />
              {formatAudioTime(sleepTimerRemainingSec)}
            </span>
          )}

          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted || effectiveVolume === 0 ? 'Unmute' : 'Mute'}
            title="Mute / Unmute (M)"
            className="mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg"
          >
            {isMuted || effectiveVolume === 0 ? (
              <VolumeX className="h-4 w-4 text-text-secondary" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-accent" aria-hidden="true" />
            )}
          </button>

          <div className="relative flex w-24 items-center">
            <div className="mann-audio-progress-track pointer-events-none h-1.5 w-full">
              <div
                className="mann-audio-progress-fill h-full"
                style={{ width: `${effectiveVolume * 100}%` }}
              />
            </div>
            <input
              type="range"
              aria-label="Volume"
              min={0}
              max={1}
              step={0.01}
              value={effectiveVolume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="mann-range-overlay"
            />
          </div>

          <MannLink
            to="/music"
            aria-label="Open MANN Music Queue"
            title="Open MANN Music"
            className="mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg"
          >
            <ListMusic className="h-4 w-4" aria-hidden="true" />
          </MannLink>
        </div>
      </div>
    </aside>
  );
}
