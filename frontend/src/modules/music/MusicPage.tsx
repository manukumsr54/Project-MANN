import {
  AlertTriangle,
  Clock,
  Disc3,
  FolderOpen,
  Headphones,
  Heart,
  History,
  ListMusic,
  ListPlus,
  Mic2,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAudioPlayer } from '../../app/providers/AudioPlayerContext';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { PageHeader } from '../../components/common/PageHeader';
import { formatAudioTime } from '../../components/layout/AudioDockSlot';
import { EditMetadataModal } from './EditMetadataModal';
import { ImportMusicPanel } from './ImportMusicPanel';
import {
  addSongsToPlaylist,
  deleteSong,
  fetchAlbums,
  fetchArtists,
  fetchHistory,
  fetchMusicScanStatus,
  fetchPlaylists,
  fetchSongs,
  rescanMusicDirectory,
  type AlbumDto,
  type ArtistDto,
  type LibraryScanSummaryDto,
  type ListeningHistoryEntryDto,
  type PlaylistDto,
  type SongDto,
  type SongFilterOption,
  type SongSortOption,
} from './musicApi';
import { NowPlayingAndQueuePanel } from './NowPlayingAndQueuePanel';
import { PlaylistsView } from './PlaylistsView';

type LibraryTab =
  | 'all'
  | 'recent_played'
  | 'recent_added'
  | 'favourites'
  | 'albums'
  | 'artists'
  | 'playlists'
  | 'history'
  | 'missing';

const LIBRARY_TABS: ReadonlyArray<{
  id: LibraryTab;
  label: string;
  icon: typeof Headphones;
}> = [
  { id: 'all', label: 'All Songs', icon: Headphones },
  { id: 'recent_played', label: 'Recently Played', icon: Clock },
  { id: 'recent_added', label: 'Recently Added', icon: Sparkles },
  { id: 'favourites', label: 'Favourites', icon: Heart },
  { id: 'albums', label: 'Albums', icon: Disc3 },
  { id: 'artists', label: 'Artists', icon: Mic2 },
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
  { id: 'history', label: 'History', icon: History },
];

export function MusicPage() {
  const {
    activeTrack,
    isPlaying,
    libraryRevision,
    playTrack,
    togglePlayPause,
    addToQueue,
    toggleFavourite,
    syncSongInPlayer,
    handleSongDeleted,
    notifyLibraryChanged,
  } = useAudioPlayer();

  const [activeTab, setActiveTab] = useState<LibraryTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<SongSortOption>('recent');

  const [allSongsCache, setAllSongsCache] = useState<SongDto[]>([]);
  const [songs, setSongs] = useState<SongDto[]>([]);
  const [albums, setAlbums] = useState<AlbumDto[]>([]);
  const [artists, setArtists] = useState<ArtistDto[]>([]);
  const [history, setHistory] = useState<ListeningHistoryEntryDto[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistDto[]>([]);

  const [selectedAlbumName, setSelectedAlbumName] = useState<string | null>(null);
  const [selectedArtistName, setSelectedArtistName] = useState<string | null>(
    null,
  );

  const [isLoading, setIsLoading] = useState(true);
  const [isRescanning, setIsRescanning] = useState(false);
  const [scanStatus, setScanStatus] = useState<LibraryScanSummaryDto | null>(
    null,
  );
  const lastScanSnapshotRef = useRef<{
    lastScannedAt: string | null;
    totalSongs: number;
    missingSongs: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [editingSong, setEditingSong] = useState<SongDto | null>(null);
  const [playlistPickerSongId, setPlaylistPickerSongId] = useState<string | null>(
    null,
  );
  const [confirmDeleteSongId, setConfirmDeleteSongId] = useState<string | null>(
    null,
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadLibrary = useCallback(async () => {
    setError(null);
    try {
      const filterMap: Partial<Record<LibraryTab, SongFilterOption>> = {
        all: 'all',
        recent_played: 'recent_played',
        recent_added: 'recent_added',
        favourites: 'favourites',
        missing: 'missing',
      };

      const filter = filterMap[activeTab] ?? 'all';
      const effectiveSort =
        activeTab === 'recent_added'
          ? 'recent'
          : activeTab === 'recent_played'
            ? 'recent'
            : sortOption;

      const [
        songsRes,
        allRes,
        albumsRes,
        artistsRes,
        playlistsRes,
        historyRes,
        statusRes,
      ] = await Promise.all([
        fetchSongs({
          search: searchQuery.trim() || undefined,
          sort: effectiveSort,
          filter,
          album:
            activeTab === 'albums' && selectedAlbumName
              ? selectedAlbumName
              : undefined,
          artist:
            activeTab === 'artists' && selectedArtistName
              ? selectedArtistName
              : undefined,
        }),
        fetchSongs({ sort: 'title' }),
        fetchAlbums(),
        fetchArtists(),
        fetchPlaylists(),
        fetchHistory(50),
        fetchMusicScanStatus(),
      ]);

      setSongs(songsRes.songs);
      setAllSongsCache(allRes.songs);
      setAlbums(albumsRes.albums);
      setArtists(artistsRes.artists);
      setPlaylists(playlistsRes.playlists);
      setHistory(historyRes.history);
      setScanStatus(statusRes);
      lastScanSnapshotRef.current = {
        lastScannedAt: statusRes.lastScannedAt,
        totalSongs: statusRes.totalSongs,
        missingSongs: statusRes.missingSongs,
      };
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load music library.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [
    activeTab,
    searchQuery,
    selectedAlbumName,
    selectedArtistName,
    sortOption,
  ]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary, libraryRevision]);

  // Poll scan status periodically while MANN Music is open so newly dropped files appear automatically.
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      void fetchMusicScanStatus()
        .then((latest) => {
          const prev = lastScanSnapshotRef.current;
          const changed =
            prev !== null &&
            (prev.lastScannedAt !== latest.lastScannedAt ||
              prev.totalSongs !== latest.totalSongs ||
              prev.missingSongs !== latest.missingSongs);
          lastScanSnapshotRef.current = {
            lastScannedAt: latest.lastScannedAt,
            totalSongs: latest.totalSongs,
            missingSongs: latest.missingSongs,
          };
          setScanStatus(latest);
          if (changed) {
            notifyLibraryChanged();
          }
        })
        .catch(() => {});
    }, 5_000);

    return () => window.clearInterval(interval);
  }, [notifyLibraryChanged]);

  async function handleRefreshLibrary() {
    setError(null);
    setIsRescanning(true);
    try {
      const summary = await rescanMusicDirectory();
      setScanStatus(summary);
      lastScanSnapshotRef.current = {
        lastScannedAt: summary.lastScannedAt,
        totalSongs: summary.totalSongs,
        missingSongs: summary.missingSongs,
      };

      const parts: string[] = [];
      if (summary.addedCount > 0) parts.push(`+${summary.addedCount} added`);
      if (summary.renamedCount > 0) parts.push(`${summary.renamedCount} relocated`);
      if (summary.restoredCount > 0) parts.push(`${summary.restoredCount} restored`);
      if (summary.newlyMissingCount > 0) {
        parts.push(`${summary.newlyMissingCount} missing`);
      }

      setToastMessage(
        parts.length > 0
          ? `Library refreshed: ${parts.join(', ')} (${summary.totalSongs} total).`
          : `Library scan complete — ${summary.totalSongs} song(s) up to date.`,
      );
      notifyLibraryChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to scan local music folder.',
      );
    } finally {
      setIsRescanning(false);
    }
  }

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  async function handleRemoveSong(songId: string) {
    try {
      await deleteSong(songId);
      handleSongDeleted(songId);
      setConfirmDeleteSongId(null);
      setToastMessage('Removed track from library.');
      notifyLibraryChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete track.');
    }
  }

  async function handleQuickAddToPlaylist(playlist: PlaylistDto, songId: string) {
    try {
      await addSongsToPlaylist(playlist.id, [songId]);
      setPlaylistPickerSongId(null);
      setToastMessage(`Added to "${playlist.name}".`);
      notifyLibraryChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to add track to playlist.',
      );
    }
  }

  function renderSongList(list: SongDto[], emptyMessage: string) {
    if (isLoading) {
      return (
        <p className="py-10 text-center text-sm text-text-secondary">
          Loading library...
        </p>
      );
    }

    if (list.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="mann-icon-well flex h-12 w-12 items-center justify-center rounded-xl text-accent">
            <Headphones className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-medium text-text-primary">
            {emptyMessage}
          </p>
          {allSongsCache.length === 0 && (
            <div className="mt-2 max-w-md space-y-4">
              <p className="text-xs leading-relaxed text-text-secondary">
                Copy MP3, WAV, FLAC, M4A, or OGG files into{' '}
                <code className="font-mono text-emphasis">
                  backend/data/uploads/music/
                </code>{' '}
                and click Refresh Library, or import tracks directly from your computer.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void handleRefreshLibrary()}
                  disabled={isRescanning}
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isRescanning ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Refresh Library</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowImportPanel(true)}
                >
                  <Upload className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>Import Songs</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      );
    }

    return (
      <ul className="divide-y divide-border/45">
        {list.map((song, idx) => {
          const isCurrent = activeTrack?.id === song.id;
          const isPickerOpen = playlistPickerSongId === song.id;
          const isConfirmingDelete = confirmDeleteSongId === song.id;

          return (
            <li
              key={song.id}
              className={`group relative flex flex-col gap-2 rounded-lg px-2.5 py-2.5 transition-colors duration-150 sm:flex-row sm:items-center sm:justify-between sm:gap-3 ${
                isCurrent ? 'bg-active/35' : 'hover:bg-surface/55'
              }`}
            >
              <div className="flex min-w-0 w-full items-center gap-3 sm:w-auto sm:flex-1">
                <button
                  type="button"
                  onClick={() => {
                    if (isCurrent) {
                      togglePlayPause();
                    } else {
                      playTrack(song, list);
                    }
                  }}
                  aria-label={
                    isCurrent && isPlaying
                      ? `Pause ${song.title}`
                      : `Play ${song.title}`
                  }
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150 ${
                    isCurrent
                      ? 'border-accent bg-primary text-background'
                      : 'border-border/70 bg-background-deep text-text-primary hover:border-accent hover:bg-active'
                  }`}
                >
                  {isCurrent && isPlaying ? (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4 translate-x-0.5" aria-hidden="true" />
                  )}
                </button>

                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/65 bg-background-alt text-accent">
                  {song.artworkUrl ? (
                    <img
                      src={song.artworkUrl}
                      alt={song.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Disc3 className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => playTrack(song, list)}
                      className={`truncate text-left text-sm font-medium transition-colors duration-150 ${
                        song.isMissing
                          ? 'text-text-secondary line-through decoration-border'
                          : isCurrent
                            ? 'text-emphasis'
                            : 'text-text-primary hover:text-emphasis'
                      }`}
                    >
                      {song.title}
                    </button>
                    {song.isMissing && (
                      <span className="rounded border border-error-border bg-error-bg px-1.5 py-0.2 text-[10px] font-medium text-error">
                        File missing
                      </span>
                    )}
                    <span className="hidden rounded border border-border/60 bg-background/60 px-1.5 py-0.2 font-mono text-[10px] uppercase text-text-muted sm:inline-block">
                      {song.format}
                    </span>
                  </div>
                  <p className="truncate text-xs text-text-secondary">
                    <span className="text-text-muted mr-1.5 font-mono">
                      #{(idx + 1).toString().padStart(2, '0')}
                    </span>
                    {[song.artist, song.album].filter(Boolean).join(' · ') ||
                      `${song.format.toUpperCase()} Audio`}
                  </p>
                </div>
              </div>

              <div className="flex w-full items-center justify-between gap-1 pl-12 sm:w-auto sm:shrink-0 sm:justify-end sm:pl-0">
                <span className="font-mono text-xs text-text-muted tabular-nums sm:mr-2">
                  {formatAudioTime(song.durationSeconds)}
                </span>

                <div className="flex items-center gap-1">

                <button
                  type="button"
                  onClick={() => void toggleFavourite(song)}
                  aria-label={
                    song.isFavourite
                      ? `Unfavourite ${song.title}`
                      : `Favourite ${song.title}`
                  }
                  title="Favourite"
                  className={`mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                    song.isFavourite ? 'text-accent' : ''
                  }`}
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${song.isFavourite ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    addToQueue(song);
                    setToastMessage(`Added "${song.title}" to queue.`);
                  }}
                  aria-label={`Add ${song.title} to queue`}
                  title="Add to queue"
                  className="mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg"
                >
                  <ListPlus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setPlaylistPickerSongId(isPickerOpen ? null : song.id)
                    }
                    aria-label={`Add ${song.title} to playlist`}
                    title="Add to playlist"
                    className="mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  {isPickerOpen && (
                    <div className="mann-surface-midnight absolute right-0 top-9 z-30 w-48 rounded-xl p-2 shadow-xl">
                      <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-emphasis">
                        Add to Playlist
                      </p>
                      {playlists.length === 0 ? (
                        <p className="px-2 py-1.5 text-xs text-text-secondary">
                          Create a playlist in the Playlists tab first.
                        </p>
                      ) : (
                        <ul className="max-h-40 space-y-0.5 overflow-y-auto">
                          {playlists.map((pl) => (
                            <li key={pl.id}>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleQuickAddToPlaylist(pl, song.id)
                                }
                                className="w-full truncate rounded-lg px-2 py-1.5 text-left text-xs text-text-primary hover:bg-active/55"
                              >
                                {pl.name}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setEditingSong(song)}
                  aria-label={`Edit metadata for ${song.title}`}
                  title="Edit metadata & cover"
                  className="mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                {isConfirmingDelete ? (
                  <div className="flex items-center gap-1 rounded-lg border border-error-border bg-error-bg px-2 py-1 text-[11px]">
                    <button
                      type="button"
                      onClick={() => void handleRemoveSong(song.id)}
                      className="font-medium text-error hover:underline"
                    >
                      Remove
                    </button>
                    <span className="text-text-muted">/</span>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSongId(null)}
                      className="text-text-secondary hover:text-text-primary"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteSongId(song.id)}
                    aria-label={`Delete ${song.title}`}
                    title="Remove from library"
                    className="mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg hover:text-error"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <section aria-label="MANN Music Workspace" className="space-y-6">
      <PageHeader
        title="MANN Music"
        description="Local-first personal audio library with automatic folder detection, persistent playback, and playlists."
        icon={Headphones}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">
              <span className="font-mono">
                {scanStatus?.totalSongs ?? allSongsCache.length}
              </span>{' '}
              {(scanStatus?.totalSongs ?? allSongsCache.length) === 1
                ? 'song'
                : 'songs'}
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleRefreshLibrary()}
              disabled={isRescanning}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-accent ${isRescanning || scanStatus?.isScanning ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isRescanning ? 'Scanning...' : 'Refresh Library'}</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowImportPanel((prev) => !prev)}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showImportPanel ? 'Hide Import' : 'Import Music'}</span>
            </Button>
          </div>
        }
      />

      {/* Folder Auto-Detection Notice & Scan Status */}
      <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-surface/40 px-4 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-text-secondary sm:items-center">
          <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-accent sm:mt-0" aria-hidden="true" />
          <span>
            To add music, place your audio files inside{' '}
            <code className="font-mono text-emphasis">backend/data/uploads/music/</code>.
            MANN will automatically detect them.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 pl-6 text-[11px] sm:shrink-0 sm:pl-0">
          {scanStatus && scanStatus.missingSongs > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('missing')}
              className="inline-flex items-center gap-1 rounded-md border border-error-border bg-error-bg px-2 py-0.5 font-medium text-error transition-opacity hover:opacity-90"
            >
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              <span>{scanStatus.missingSongs} missing</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 font-mono text-text-muted">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isRescanning || scanStatus?.isScanning
                  ? 'animate-pulse bg-accent'
                  : 'bg-accent/80'
              }`}
            />
            {isRescanning || scanStatus?.isScanning
              ? 'Scanning folder...'
              : scanStatus?.lastScannedAt
                ? `Auto-scan active · ${new Date(scanStatus.lastScannedAt).toLocaleTimeString()}`
                : 'Auto-scan ready'}
          </span>
        </div>
      </div>

      {toastMessage && (
        <div
          role="status"
          className="rounded-xl border border-accent/40 bg-active/45 px-4 py-2 text-xs font-medium text-text-primary"
        >
          {toastMessage}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-error-border bg-error-bg px-4 py-2.5 text-xs text-error">
          {error}
        </div>
      )}

      {showImportPanel && (
        <ImportMusicPanel
          onImportComplete={() => notifyLibraryChanged()}
          onClose={() => setShowImportPanel(false)}
        />
      )}

      {/* Search, Sort & Section Tabs */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search local music library"
              placeholder="Search songs, artists, or albums..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="mann-input w-full pl-9 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-text-secondary">
            <span>Sort by</span>
            <select
              aria-label="Sort songs"
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value as SongSortOption)}
              className="mann-input text-xs"
            >
              <option value="recent">Recently Added</option>
              <option value="title">Title (A–Z)</option>
              <option value="artist">Artist (A–Z)</option>
              <option value="album">Album (A–Z)</option>
              <option value="plays">Most Played</option>
            </select>
          </label>
        </div>

        <nav
          aria-label="Music library sections"
          className="flex flex-wrap gap-1.5"
        >
          {LIBRARY_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id !== 'albums') setSelectedAlbumName(null);
                  if (tab.id !== 'artists') setSelectedArtistName(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? 'border-accent/45 bg-active/65 text-text-primary'
                    : 'border-border/60 bg-surface/45 text-text-secondary hover:border-accent/35 hover:text-text-primary'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${active ? 'text-accent' : ''}`}
                  aria-hidden="true"
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
          {scanStatus && scanStatus.missingSongs > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('missing')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                activeTab === 'missing'
                  ? 'border-error-border bg-error-bg text-error'
                  : 'border-error-border/60 bg-surface/45 text-error hover:bg-error-bg/60'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Missing ({scanStatus.missingSongs})</span>
            </button>
          )}
        </nav>
      </div>

      {/* Main Split Workspace: Library on Left, Now Playing & Queue on Right */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          {(activeTab === 'all' ||
            activeTab === 'recent_played' ||
            activeTab === 'recent_added' ||
            activeTab === 'favourites' ||
            activeTab === 'missing') && (
            <Card variant="primary" className="p-4 sm:p-5">
              {activeTab === 'missing' && (
                <p className="mb-3 rounded-lg border border-border/65 bg-background-alt/70 px-3 py-2 text-xs text-text-secondary">
                  These tracks are no longer present in{' '}
                  <code className="font-mono text-emphasis">backend/data/uploads/music/</code>.
                  Their favourites and playlist entries remain safely preserved; restore the files to re-enable playback, or remove stale entries manually.
                </p>
              )}
              {renderSongList(
                songs,
                activeTab === 'missing'
                  ? 'No missing audio files.'
                  : activeTab === 'favourites'
                    ? 'No favourite songs marked yet.'
                    : activeTab === 'recent_played'
                      ? 'No playback history recorded yet.'
                      : searchQuery.trim()
                        ? `No songs matched "${searchQuery.trim()}".`
                        : 'Your local music library is empty.',
              )}
            </Card>
          )}

          {activeTab === 'albums' && (
            <div className="space-y-4">
              {selectedAlbumName ? (
                <Card variant="primary" className="space-y-4 p-5">
                  <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
                    <div>
                      <h2 className="text-base font-semibold text-text-primary">
                        {selectedAlbumName}
                      </h2>
                      <p className="text-xs text-text-secondary">
                        {songs.length} track(s)
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {songs.length > 0 && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => playTrack(songs[0]!, songs)}
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Play Album</span>
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedAlbumName(null)}
                      >
                        All Albums
                      </Button>
                    </div>
                  </div>
                  {renderSongList(songs, 'No songs in this album.')}
                </Card>
              ) : albums.length === 0 ? (
                <Card variant="primary" className="p-8 text-center text-sm text-text-secondary">
                  No albums available yet.
                </Card>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {albums.map((album) => (
                    <button
                      key={album.name}
                      type="button"
                      onClick={() => setSelectedAlbumName(album.name)}
                      className="group text-left"
                    >
                      <Card variant="midnight" interactive className="p-4">
                        <div className="mann-icon-well mb-3 flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl text-accent">
                          {album.artworkUrl ? (
                            <img
                              src={album.artworkUrl}
                              alt={album.name}
                              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                          ) : (
                            <Disc3 className="h-10 w-10" aria-hidden="true" />
                          )}
                        </div>
                        <h3 className="truncate text-sm font-semibold text-text-primary group-hover:text-emphasis">
                          {album.name}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-text-secondary">
                          {album.artist}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-text-muted">
                          {album.songCount} track(s) ·{' '}
                          {formatAudioTime(album.totalDurationSeconds)}
                        </p>
                      </Card>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'artists' && (
            <div className="space-y-4">
              {selectedArtistName ? (
                <Card variant="primary" className="space-y-4 p-5">
                  <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
                    <div>
                      <h2 className="text-base font-semibold text-text-primary">
                        {selectedArtistName}
                      </h2>
                      <p className="text-xs text-text-secondary">
                        {songs.length} track(s)
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {songs.length > 0 && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => playTrack(songs[0]!, songs)}
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Play All</span>
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedArtistName(null)}
                      >
                        All Artists
                      </Button>
                    </div>
                  </div>
                  {renderSongList(songs, 'No songs for this artist.')}
                </Card>
              ) : artists.length === 0 ? (
                <Card variant="primary" className="p-8 text-center text-sm text-text-secondary">
                  No artists available yet.
                </Card>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {artists.map((artist) => (
                    <button
                      key={artist.name}
                      type="button"
                      onClick={() => setSelectedArtistName(artist.name)}
                      className="group text-left"
                    >
                      <Card variant="deep" interactive className="flex items-center gap-3.5 p-4">
                        <div className="mann-icon-well flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full text-accent">
                          {artist.artworkUrl ? (
                            <img
                              src={artist.artworkUrl}
                              alt={artist.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Mic2 className="h-5 w-5" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-text-primary group-hover:text-emphasis">
                            {artist.name}
                          </h3>
                          <p className="text-xs text-text-secondary">
                            {artist.songCount} track(s) · {artist.albumCount}{' '}
                            album(s)
                          </p>
                        </div>
                      </Card>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'playlists' && (
            <PlaylistsView
              allSongs={allSongsCache}
              onPlaylistsChanged={() => notifyLibraryChanged()}
            />
          )}

          {activeTab === 'history' && (
            <Card variant="primary" className="p-4 sm:p-5">
              {history.length === 0 ? (
                <p className="py-10 text-center text-sm text-text-secondary">
                  No listening history recorded yet. Play a track to start logging history.
                </p>
              ) : (
                <ul className="divide-y divide-border/45">
                  {history.map((entry) => (
                    <li
                      key={entry.historyId}
                      className="flex items-center justify-between gap-3 py-2.5 px-2 hover:bg-surface/45 rounded-lg"
                    >
                      <button
                        type="button"
                        onClick={() => playTrack(entry.song, allSongsCache)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/60 bg-background-deep text-accent">
                          {entry.song.artworkUrl ? (
                            <img
                              src={entry.song.artworkUrl}
                              alt={entry.song.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Disc3 className="h-4 w-4" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-text-primary hover:text-emphasis">
                            {entry.song.title}
                          </p>
                          <p className="truncate text-xs text-text-secondary">
                            {entry.song.artist || entry.song.format.toUpperCase()}
                          </p>
                        </div>
                      </button>

                      <span className="shrink-0 font-mono text-[11px] text-text-muted">
                        {new Date(entry.playedAt).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        {/* Right Integrated Now Playing + Queue Rail */}
        <div className="min-w-0">
          <NowPlayingAndQueuePanel onEditMetadata={(s) => setEditingSong(s)} />
        </div>
      </div>

      {editingSong && (
        <EditMetadataModal
          song={editingSong}
          onClose={() => setEditingSong(null)}
          onSaved={(updated) => {
            syncSongInPlayer(updated);
            notifyLibraryChanged();
            setToastMessage(`Updated metadata for "${updated.title}".`);
          }}
        />
      )}
    </section>
  );
}
