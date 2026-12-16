import type { MusicStorageRoot } from '../../config/env.js';

export type SupportedAudioFormat = 'mp3' | 'wav' | 'flac' | 'm4a' | 'ogg';

export type SongSortOption = 'title' | 'artist' | 'album' | 'recent' | 'plays';

export type SongFilterOption =
  | 'all'
  | 'favourites'
  | 'recent_added'
  | 'recent_played'
  | 'missing';

export interface SongRecord {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSeconds: number;
  format: SupportedAudioFormat;
  mimeType: string;
  fileName: string;
  fileSize: number;
  fileHash: string;
  storageRoot: MusicStorageRoot;
  isMissing: boolean;
  fileMissingSince: string | null;
  artworkFile: string | null;
  isFavourite: boolean;
  playCount: number;
  lastPlayedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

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
