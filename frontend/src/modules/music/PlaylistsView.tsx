import {
  ArrowDown,
  ArrowUp,
  Check,
  Disc3,
  ListMusic,
  Pencil,
  Play,
  Plus,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAudioPlayer } from '../../app/providers/AudioPlayerContext';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { formatAudioTime } from '../../components/layout/AudioDockSlot';
import {
  addSongsToPlaylist,
  createPlaylist,
  deletePlaylist,
  fetchPlaylistDetail,
  fetchPlaylists,
  removePlaylistItem,
  reorderPlaylistItems,
  updatePlaylist,
  type PlaylistDetailDto,
  type PlaylistDto,
  type SongDto,
} from './musicApi';

interface PlaylistsViewProps {
  allSongs: SongDto[];
  onPlaylistsChanged: () => void;
}

export function PlaylistsView({
  allSongs,
  onPlaylistsChanged,
}: PlaylistsViewProps) {
  const { playTrack, playQueueAtIndex, toggleShuffle, shuffle, activeTrack } =
    useAudioPlayer();

  const [playlists, setPlaylists] = useState<PlaylistDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<PlaylistDetailDto | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create form
  const [newName, setNewName] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Rename form
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');

  // Add songs picker
  const [showAddSongs, setShowAddSongs] = useState(false);

  const loadPlaylists = useCallback(async () => {
    try {
      const { playlists: list } = await fetchPlaylists();
      setPlaylists(list);
      setSelectedId((prev) => {
        if (prev && list.some((p) => p.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load playlists.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async (playlistId: string) => {
    try {
      const { playlist } = await fetchPlaylistDetail(playlistId);
      setSelectedDetail(playlist);
    } catch {
      setSelectedDetail(null);
    }
  }, []);

  useEffect(() => {
    void loadPlaylists();
  }, [loadPlaylists]);

  useEffect(() => {
    if (selectedId) {
      void loadDetail(selectedId);
    } else {
      setSelectedDetail(null);
    }
  }, [selectedId, loadDetail]);

  async function handleCreatePlaylist(event: FormEvent) {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;

    setIsCreating(true);
    setError(null);
    try {
      const { playlist } = await createPlaylist({ name: trimmed });
      setNewName('');
      await loadPlaylists();
      setSelectedId(playlist.id);
      setSelectedDetail(playlist);
      onPlaylistsChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not create playlist.',
      );
    } finally {
      setIsCreating(false);
    }
  }

  async function handleRenameSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selectedDetail || !renameValue.trim()) return;
    try {
      const { playlist } = await updatePlaylist(selectedDetail.id, {
        name: renameValue.trim(),
      });
      setSelectedDetail(playlist);
      setIsRenaming(false);
      await loadPlaylists();
      onPlaylistsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rename failed.');
    }
  }

  async function handleDeletePlaylist(playlistId: string) {
    try {
      await deletePlaylist(playlistId);
      setSelectedId(null);
      setSelectedDetail(null);
      await loadPlaylists();
      onPlaylistsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  async function handleAddSong(songId: string) {
    if (!selectedDetail) return;
    try {
      const { playlist } = await addSongsToPlaylist(selectedDetail.id, [
        songId,
      ]);
      setSelectedDetail(playlist);
      await loadPlaylists();
      onPlaylistsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add track.');
    }
  }

  async function handleRemoveItem(itemId: string) {
    if (!selectedDetail) return;
    try {
      const { playlist } = await removePlaylistItem(selectedDetail.id, itemId);
      setSelectedDetail(playlist);
      await loadPlaylists();
      onPlaylistsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove track.');
    }
  }

  async function handleMoveItem(index: number, delta: -1 | 1) {
    if (!selectedDetail) return;
    const targetIndex = index + delta;
    const items = [...selectedDetail.items];
    if (targetIndex < 0 || targetIndex >= items.length) return;
    const [moved] = items.splice(index, 1);
    if (!moved) return;
    items.splice(targetIndex, 0, moved);

    // Optimistic update
    setSelectedDetail({
      ...selectedDetail,
      items: items.map((item, idx) => ({ ...item, position: idx })),
    });

    try {
      const { playlist } = await reorderPlaylistItems(
        selectedDetail.id,
        items.map((item) => item.itemId),
      );
      setSelectedDetail(playlist);
    } catch {
      await loadDetail(selectedDetail.id);
    }
  }

  function handlePlayPlaylist(shuffled = false) {
    if (!selectedDetail || selectedDetail.items.length === 0) return;
    const songs = selectedDetail.items.map((i) => i.song);
    if (shuffled && !shuffle) {
      toggleShuffle();
    } else if (!shuffled && shuffle) {
      toggleShuffle();
    }
    const startIdx = shuffled ? Math.floor(Math.random() * songs.length) : 0;
    playQueueAtIndex(startIdx, songs);
  }

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[260px_minmax(0,1fr)]">
      {/* Playlist List & Creator */}
      <Card variant="midnight" className="space-y-4 p-4">
        <form onSubmit={(e) => void handleCreatePlaylist(e)} className="space-y-2">
          <label
            htmlFor="new-playlist-name"
            className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-emphasis"
          >
            Playlists
          </label>
          <div className="flex gap-2">
            <input
              id="new-playlist-name"
              type="text"
              placeholder="New playlist name..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="mann-input min-w-0 flex-1 text-xs"
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              aria-label="Create playlist"
              disabled={isCreating || !newName.trim()}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </form>

        {error && (
          <p className="rounded-lg border border-error-border bg-error-bg px-2.5 py-1.5 text-xs text-error">
            {error}
          </p>
        )}

        {isLoading ? (
          <p className="text-xs text-text-secondary">Loading playlists...</p>
        ) : playlists.length === 0 ? (
          <p className="text-xs text-text-secondary">
            No playlists yet. Create one above to organize tracks.
          </p>
        ) : (
          <ul className="space-y-1">
            {playlists.map((pl) => {
              const active = pl.id === selectedId;
              return (
                <li key={pl.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(pl.id);
                      setIsRenaming(false);
                      setShowAddSongs(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors duration-150 ${
                      active
                        ? 'border-accent/45 bg-active/55 text-text-primary'
                        : 'border-transparent text-text-secondary hover:bg-surface/65 hover:text-text-primary'
                    }`}
                  >
                    <span className="truncate font-medium">{pl.name}</span>
                    <span className="shrink-0 font-mono text-[11px] text-text-muted">
                      {pl.songCount}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Selected Playlist Details */}
      <Card variant="primary" className="space-y-4 p-5">
        {!selectedDetail ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mann-icon-well flex h-12 w-12 items-center justify-center rounded-xl text-accent">
              <ListMusic className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-medium text-text-primary">
              Select or create a playlist
            </p>
            <p className="mt-1 text-xs text-text-secondary">
              Playlists persist locally in SQLite and support track reordering.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 pb-4">
              <div className="min-w-0 space-y-1">
                {isRenaming ? (
                  <form
                    onSubmit={(e) => void handleRenameSubmit(e)}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="mann-input text-sm"
                      autoFocus
                    />
                    <Button type="submit" variant="primary" size="sm">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsRenaming(false)}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </form>
                ) : (
                  <h3 className="text-lg font-semibold text-text-primary">
                    {selectedDetail.name}
                  </h3>
                )}
                <p className="text-xs text-text-secondary">
                  {selectedDetail.songCount} track(s) ·{' '}
                  {formatAudioTime(selectedDetail.totalDurationSeconds)} total
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={selectedDetail.items.length === 0}
                  onClick={() => handlePlayPlaylist(false)}
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Play</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={selectedDetail.items.length === 0}
                  onClick={() => handlePlayPlaylist(true)}
                >
                  <Shuffle className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>Shuffle</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAddSongs((prev) => !prev)}
                >
                  <Plus className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>Add Songs</span>
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setRenameValue(selectedDetail.name);
                    setIsRenaming(true);
                  }}
                  aria-label="Rename playlist"
                  title="Rename playlist"
                  className="mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeletePlaylist(selectedDetail.id)}
                  aria-label="Delete playlist"
                  title="Delete playlist"
                  className="mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg hover:text-error"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Inline Quick-Add Picker */}
            {showAddSongs && (
              <div className="rounded-xl border border-border/65 bg-background-alt/70 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-emphasis">
                    Add tracks from your library
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAddSongs(false)}
                    className="text-xs text-text-secondary hover:text-text-primary"
                  >
                    Done
                  </button>
                </div>
                {allSongs.length === 0 ? (
                  <p className="text-xs text-text-secondary">
                    Import music first to add songs to playlists.
                  </p>
                ) : (
                  <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
                    {allSongs.map((song) => (
                      <div
                        key={song.id}
                        className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-xs hover:bg-surface/65"
                      >
                        <div className="min-w-0">
                          <span className="block truncate font-medium text-text-primary">
                            {song.title}
                          </span>
                          <span className="block truncate text-text-secondary">
                            {song.artist || song.format.toUpperCase()}
                          </span>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void handleAddSong(song.id)}
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                          <span>Add</span>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Playlist Tracklist */}
            {selectedDetail.items.length === 0 ? (
              <p className="py-8 text-center text-xs text-text-secondary">
                This playlist is empty. Use &ldquo;Add Songs&rdquo; or the + menu on any song row.
              </p>
            ) : (
              <ul className="divide-y divide-border/45">
                {selectedDetail.items.map((item, idx) => {
                  const isActive = activeTrack?.id === item.song.id;
                  return (
                    <li
                      key={item.itemId}
                      className={`flex items-center justify-between gap-3 py-2.5 px-2 rounded-lg transition-colors duration-150 ${
                        isActive ? 'bg-active/35' : 'hover:bg-surface/45'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          playTrack(
                            item.song,
                            selectedDetail.items.map((x) => x.song),
                          )
                        }
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span className="w-5 text-center font-mono text-xs text-text-muted">
                          {idx + 1}
                        </span>
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/60 bg-background-deep text-accent">
                          {item.song.artworkUrl ? (
                            <img
                              src={item.song.artworkUrl}
                              alt={item.song.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Disc3 className="h-4 w-4" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p
                              className={`truncate text-sm font-medium ${
                                item.song.isMissing
                                  ? 'text-text-secondary line-through decoration-border'
                                  : isActive
                                    ? 'text-emphasis'
                                    : 'text-text-primary'
                              }`}
                            >
                              {item.song.title}
                            </p>
                            {item.song.isMissing && (
                              <span className="rounded border border-error-border bg-error-bg px-1.5 py-0.5 text-[10px] font-medium text-error">
                                File missing
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-text-secondary">
                            {[
                              item.song.artist || null,
                              formatAudioTime(item.song.durationSeconds),
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleMoveItem(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move song up"
                          className="mann-icon-btn inline-flex h-7 w-7 items-center justify-center rounded-md disabled:opacity-35"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMoveItem(idx, 1)}
                          disabled={idx === selectedDetail.items.length - 1}
                          aria-label="Move song down"
                          className="mann-icon-btn inline-flex h-7 w-7 items-center justify-center rounded-md disabled:opacity-35"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRemoveItem(item.itemId)}
                          aria-label="Remove from playlist"
                          className="mann-icon-btn inline-flex h-7 w-7 items-center justify-center rounded-md hover:text-error"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
