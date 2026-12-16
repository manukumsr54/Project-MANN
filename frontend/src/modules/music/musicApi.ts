import { ApiClientError, apiRequest } from '../../lib/api';

export type SupportedAudioFormat = 'mp3' | 'wav' | 'flac' | 'm4a' | 'ogg';

export type SongSortOption = 'title' | 'artist' | 'album' | 'recent' | 'plays';

export type SongFilterOption =
  | 'all'
  | 'favourites'
  | 'recent_added'
  | 'recent_played'
  | 'missing';

export interface SongDto {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSeconds: number;
  format: SupportedAudioFormat;
  mimeType: string;
  fileName: string;
  fileSize: number;
  storageLocation: string;
  isMissing: boolean;
  fileMissingSince: string | null;
  artworkUrl: string | null;
  streamUrl: string;
  isFavourite: boolean;
  playCount: number;
  lastPlayedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LibraryScanSummaryDto {
  isScanning: boolean;
  lastScannedAt: string | null;
  watchedDirectory: string;
  additionalDirectory: string;
  scannedFiles: number;
  totalSongs: number;
  missingSongs: number;
  addedCount: number;
  renamedCount: number;
  restoredCount: number;
  newlyMissingCount: number;
  skippedInvalidCount: number;
  imported: SongDto[];
  lastError: string | null;
}

export interface AlbumDto {
  name: string;
  artist: string;
  songCount: number;
  totalDurationSeconds: number;
  artworkUrl: string | null;
}

export interface ArtistDto {
  name: string;
  songCount: number;
  albumCount: number;
  artworkUrl: string | null;
}

export interface PlaylistDto {
  id: string;
  name: string;
  description: string;
  songCount: number;
  totalDurationSeconds: number;
  artworkUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlaylistSongItemDto {
  itemId: string;
  position: number;
  addedAt: string;
  song: SongDto;
}

export interface PlaylistDetailDto extends PlaylistDto {
  items: PlaylistSongItemDto[];
}

export interface ListeningHistoryEntryDto {
  historyId: string;
  playedAt: string;
  song: SongDto;
}

export interface ImportDuplicateInfo {
  fileName: string;
  reason: string;
  existingSongId: string;
  existingTitle: string;
}

export interface ImportFailureInfo {
  fileName: string;
  reason: string;
}

export interface ImportBatchResultDto {
  imported: SongDto[];
  duplicates: ImportDuplicateInfo[];
  failed: ImportFailureInfo[];
}

export function fetchSongs(params?: {
  search?: string;
  sort?: SongSortOption;
  filter?: SongFilterOption;
  artist?: string;
  album?: string;
  includeMissing?: boolean;
}): Promise<{ songs: SongDto[] }> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.sort) qs.set('sort', params.sort);
  if (params?.filter) qs.set('filter', params.filter);
  if (params?.artist) qs.set('artist', params.artist);
  if (params?.album) qs.set('album', params.album);
  if (params?.includeMissing) qs.set('includeMissing', 'true');

  const queryStr = qs.toString();
  return apiRequest<{ songs: SongDto[] }>(
    `/api/music/songs${queryStr ? `?${queryStr}` : ''}`,
  );
}

export function fetchMusicScanStatus(): Promise<LibraryScanSummaryDto> {
  return apiRequest<LibraryScanSummaryDto>('/api/music/scan-status');
}

export function rescanMusicDirectory(): Promise<LibraryScanSummaryDto> {
  return apiRequest<LibraryScanSummaryDto>('/api/music/rescan', {
    method: 'POST',
  });
}

export function importMusicFiles(
  files: File[],
  onProgress?: (percent: number) => void,
): Promise<ImportBatchResultDto> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    for (const file of files) {
      formData.append('files', file);
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/music/import');
    xhr.setRequestHeader('Accept', 'application/json');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}') as
          | ImportBatchResultDto
          | { error?: { code?: string; message?: string } };

        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed as ImportBatchResultDto);
        } else {
          const errPayload = parsed as {
            error?: { code?: string; message?: string };
          };
          reject(
            new ApiClientError(
              xhr.status,
              errPayload.error?.code ?? 'IMPORT_ERROR',
              errPayload.error?.message ?? `Import failed (${xhr.status})`,
            ),
          );
        }
      } catch {
        reject(
          new ApiClientError(xhr.status, 'PARSE_ERROR', 'Invalid server response.'),
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new ApiClientError(0, 'NETWORK_ERROR', 'Network error during upload.'),
      );
    };

    xhr.send(formData);
  });
}

export function updateSongMetadata(
  songId: string,
  patch: {
    title?: string;
    artist?: string;
    album?: string;
    isFavourite?: boolean;
  },
): Promise<{ song: SongDto }> {
  return apiRequest<{ song: SongDto }>(
    `/api/music/songs/${encodeURIComponent(songId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    },
  );
}

export function uploadSongArtwork(
  songId: string,
  file: File,
): Promise<{ song: SongDto }> {
  const formData = new FormData();
  formData.append('artwork', file);
  return apiRequest<{ song: SongDto }>(
    `/api/music/songs/${encodeURIComponent(songId)}/artwork`,
    {
      method: 'POST',
      body: formData,
    },
  );
}

export function deleteSongArtwork(songId: string): Promise<{ song: SongDto }> {
  return apiRequest<{ song: SongDto }>(
    `/api/music/songs/${encodeURIComponent(songId)}/artwork`,
    { method: 'DELETE' },
  );
}

export function deleteSong(songId: string): Promise<{ deleted: boolean }> {
  return apiRequest<{ deleted: boolean }>(
    `/api/music/songs/${encodeURIComponent(songId)}`,
    { method: 'DELETE' },
  );
}

export function recordSongPlay(songId: string): Promise<{ song: SongDto }> {
  return apiRequest<{ song: SongDto }>(
    `/api/music/songs/${encodeURIComponent(songId)}/play`,
    { method: 'POST' },
  );
}

export function fetchAlbums(): Promise<{ albums: AlbumDto[] }> {
  return apiRequest<{ albums: AlbumDto[] }>('/api/music/albums');
}

export function fetchArtists(): Promise<{ artists: ArtistDto[] }> {
  return apiRequest<{ artists: ArtistDto[] }>('/api/music/artists');
}

export function fetchHistory(
  limit = 50,
): Promise<{ history: ListeningHistoryEntryDto[] }> {
  return apiRequest<{ history: ListeningHistoryEntryDto[] }>(
    `/api/music/history?limit=${limit}`,
  );
}

export function fetchPlaylists(): Promise<{ playlists: PlaylistDto[] }> {
  return apiRequest<{ playlists: PlaylistDto[] }>('/api/music/playlists');
}

export function fetchPlaylistDetail(
  playlistId: string,
): Promise<{ playlist: PlaylistDetailDto }> {
  return apiRequest<{ playlist: PlaylistDetailDto }>(
    `/api/music/playlists/${encodeURIComponent(playlistId)}`,
  );
}

export function createPlaylist(payload: {
  name: string;
  description?: string;
  songIds?: string[];
}): Promise<{ playlist: PlaylistDetailDto }> {
  return apiRequest<{ playlist: PlaylistDetailDto }>('/api/music/playlists', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updatePlaylist(
  playlistId: string,
  payload: { name?: string; description?: string },
): Promise<{ playlist: PlaylistDetailDto }> {
  return apiRequest<{ playlist: PlaylistDetailDto }>(
    `/api/music/playlists/${encodeURIComponent(playlistId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
}

export function deletePlaylist(
  playlistId: string,
): Promise<{ deleted: boolean }> {
  return apiRequest<{ deleted: boolean }>(
    `/api/music/playlists/${encodeURIComponent(playlistId)}`,
    { method: 'DELETE' },
  );
}

export function addSongsToPlaylist(
  playlistId: string,
  songIds: string[],
): Promise<{ playlist: PlaylistDetailDto }> {
  return apiRequest<{ playlist: PlaylistDetailDto }>(
    `/api/music/playlists/${encodeURIComponent(playlistId)}/songs`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ songIds }),
    },
  );
}

export function removePlaylistItem(
  playlistId: string,
  itemId: string,
): Promise<{ playlist: PlaylistDetailDto }> {
  return apiRequest<{ playlist: PlaylistDetailDto }>(
    `/api/music/playlists/${encodeURIComponent(playlistId)}/songs/${encodeURIComponent(itemId)}`,
    { method: 'DELETE' },
  );
}

export function reorderPlaylistItems(
  playlistId: string,
  itemIds: string[],
): Promise<{ playlist: PlaylistDetailDto }> {
  return apiRequest<{ playlist: PlaylistDetailDto }>(
    `/api/music/playlists/${encodeURIComponent(playlistId)}/reorder`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemIds }),
    },
  );
}
