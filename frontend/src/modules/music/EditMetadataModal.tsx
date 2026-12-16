import { Disc3, ImagePlus, Trash2, X } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/common/Button';
import {
  deleteSongArtwork,
  updateSongMetadata,
  uploadSongArtwork,
  type SongDto,
} from './musicApi';

interface EditMetadataModalProps {
  song: SongDto;
  onClose: () => void;
  onSaved: (updated: SongDto) => void;
}

export function EditMetadataModal({
  song,
  onClose,
  onSaved,
}: EditMetadataModalProps) {
  const artworkInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState(song.title);
  const [artist, setArtist] = useState(song.artist);
  const [album, setAlbum] = useState(song.album);
  const [currentArtworkUrl, setCurrentArtworkUrl] = useState(song.artworkUrl);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingArt, setIsUploadingArt] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Song title is required.');
      return;
    }

    setIsSaving(true);
    try {
      const { song: updated } = await updateSongMetadata(song.id, {
        title: title.trim(),
        artist: artist.trim(),
        album: album.trim(),
      });
      onSaved(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save metadata.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleArtworkFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setIsUploadingArt(true);
    try {
      const { song: updated } = await uploadSongArtwork(song.id, file);
      setCurrentArtworkUrl(updated.artworkUrl);
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Artwork upload failed.');
    } finally {
      setIsUploadingArt(false);
      if (artworkInputRef.current) artworkInputRef.current.value = '';
    }
  }

  async function handleClearArtwork() {
    setError(null);
    setIsUploadingArt(true);
    try {
      const { song: updated } = await deleteSongArtwork(song.id);
      setCurrentArtworkUrl(null);
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove artwork.');
    } finally {
      setIsUploadingArt(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-metadata-heading"
    >
      <div
        className="fixed inset-0 bg-background-alt/80 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="mann-surface-midnight relative z-10 w-full max-w-md rounded-2xl p-6">
        <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-4">
          <h2
            id="edit-metadata-heading"
            className="text-base font-semibold text-text-primary"
          >
            Edit Track Metadata
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          {/* Custom Cover Artwork */}
          <div className="flex items-center gap-4">
            <div className="mann-icon-well flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl text-accent">
              {currentArtworkUrl ? (
                <img
                  src={currentArtworkUrl}
                  alt={title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Disc3 className="h-8 w-8" aria-hidden="true" />
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-text-primary">
                Album Artwork
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={artworkInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,image/*"
                  onChange={(e) => void handleArtworkFile(e.target.files?.[0])}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => artworkInputRef.current?.click()}
                  disabled={isUploadingArt}
                >
                  <ImagePlus className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>{isUploadingArt ? 'Saving...' : 'Upload Cover'}</span>
                </Button>
                {currentArtworkUrl && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleClearArtwork()}
                    disabled={isUploadingArt}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear</span>
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="song-title-input"
              className="block text-xs font-medium text-text-secondary"
            >
              Title
            </label>
            <input
              id="song-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mann-input w-full text-sm"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="song-artist-input"
              className="block text-xs font-medium text-text-secondary"
            >
              Artist
            </label>
            <input
              id="song-artist-input"
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              className="mann-input w-full text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="song-album-input"
              className="block text-xs font-medium text-text-secondary"
            >
              Album
            </label>
            <input
              id="song-album-input"
              type="text"
              value={album}
              onChange={(e) => setAlbum(e.target.value)}
              className="mann-input w-full text-sm"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-error-border bg-error-bg px-3 py-2 text-xs text-error">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-4">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
