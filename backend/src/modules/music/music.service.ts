import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ensureStorageDirectories,
  env,
  musicStorageLocations,
  type MusicStorageRoot,
} from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import {
  addSongsToPlaylist,
  createPlaylist,
  deletePlaylist,
  deleteSongById,
  findSongRecordByHash,
  getPlaylistDetail,
  getSongCounts,
  getSongRecordById,
  insertSong,
  listAlbums,
  listAllSongRecords,
  listArtists,
  listListeningHistory,
  listPlaylists,
  listSongs,
  markSongsAsMissing,
  recordSongPlay,
  removePlaylistItem,
  reorderPlaylistItems,
  toSongDto,
  updatePlaylist,
  updateSong,
  updateSongFileLocation,
  type ListSongsQuery,
} from './music.repository.js';
import {
  computeFileSha256,
  deleteFileIfExists,
  deriveTitleFromFilename,
  extractAudioMetadata,
  fileExistsInArtworkStorage,
  getArtworkFormatInfo,
  getAudioFormatInfo,
  resolveSafeStoragePath,
  sanitizeSlug,
  saveEmbeddedArtwork,
} from './music.storage.js';
import type {
  AlbumDto,
  ArtistDto,
  ImportBatchResultDto,
  LibraryScanSummaryDto,
  ListeningHistoryEntryDto,
  PlaylistDetailDto,
  PlaylistDto,
  SongDto,
  SongRecord,
  SupportedAudioFormat,
} from './music.types.js';

interface DiscoveredAudioFile {
  storageRoot: MusicStorageRoot;
  relativePath: string;
  fullPath: string;
  formatInfo: NonNullable<ReturnType<typeof getAudioFormatInfo>>;
  size: number;
}

const WATCH_DEBOUNCE_MS = 450;
const PERIODIC_SCAN_INTERVAL_MS = 15_000;

let activeSyncPromise: Promise<LibraryScanSummaryDto> | null = null;
let syncPendingRerun = false;
let watchDebounceTimer: NodeJS.Timeout | null = null;
let periodicScanTimer: NodeJS.Timeout | null = null;
const activeWatchers: fs.FSWatcher[] = [];

let lastScanSummary: LibraryScanSummaryDto = {
  isScanning: false,
  lastScannedAt: null,
  watchedDirectory: 'backend/data/uploads/music/',
  additionalDirectory: 'data/uploads/music/',
  scannedFiles: 0,
  totalSongs: 0,
  missingSongs: 0,
  addedCount: 0,
  renamedCount: 0,
  restoredCount: 0,
  newlyMissingCount: 0,
  skippedInvalidCount: 0,
  imported: [],
  lastError: null,
};

function resolveContainedMusicFilePath(
  storageRoot: MusicStorageRoot,
  relativeFilePath: string,
): string {
  const baseDir = musicStorageLocations[storageRoot];
  const normalizedRel = relativeFilePath.replace(/\\/g, '/').trim();
  if (
    !normalizedRel ||
    normalizedRel.includes('\0') ||
    path.isAbsolute(normalizedRel) ||
    path.win32.isAbsolute(normalizedRel)
  ) {
    throw new AppError(400, 'INVALID_PATH', 'Invalid audio storage path.');
  }

  const segments = normalizedRel.split('/');
  if (
    segments.some(
      (seg) => !seg || seg === '.' || seg === '..' || seg.startsWith('.'),
    )
  ) {
    throw new AppError(400, 'INVALID_PATH', 'Invalid audio storage path.');
  }

  const baseResolved = path.resolve(baseDir);
  const targetResolved = path.resolve(baseResolved, ...segments);
  if (
    targetResolved !== baseResolved &&
    !targetResolved.startsWith(`${baseResolved}${path.sep}`)
  ) {
    throw new AppError(400, 'INVALID_PATH', 'Path traversal is not permitted.');
  }

  if (fs.existsSync(baseResolved) && fs.existsSync(targetResolved)) {
    const realBase = fs.realpathSync(baseResolved);
    const realTarget = fs.realpathSync(targetResolved);
    if (
      realTarget !== realBase &&
      !realTarget.startsWith(`${realBase}${path.sep}`)
    ) {
      throw new AppError(
        400,
        'INVALID_PATH',
        'Symbolic link outside audio storage is not permitted.',
      );
    }
  }

  return targetResolved;
}

function hasValidAudioFileSignature(
  filePath: string,
  format: SupportedAudioFormat,
): boolean {
  let fd: number | null = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(512);
    const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
    if (bytesRead < 4) {
      return false;
    }

    switch (format) {
      case 'wav':
        return (
          bytesRead >= 12 &&
          buf.toString('ascii', 0, 4) === 'RIFF' &&
          buf.toString('ascii', 8, 12) === 'WAVE'
        );
      case 'flac':
        return buf.toString('ascii', 0, 4) === 'fLaC';
      case 'ogg':
        return buf.toString('ascii', 0, 4) === 'OggS';
      case 'm4a':
        return bytesRead >= 8 && buf.toString('ascii', 4, 8) === 'ftyp';
      case 'mp3': {
        let offset = 0;
        while (offset < bytesRead - 3 && (buf[offset] ?? 0) === 0) {
          offset += 1;
        }
        if (offset + 2 >= bytesRead) {
          return false;
        }
        if (buf.toString('ascii', offset, offset + 3) === 'ID3') {
          return true;
        }
        const b0 = buf[offset] ?? 0;
        const b1 = buf[offset + 1] ?? 0;
        return (
          b0 === 0xff &&
          (b1 & 0xe0) === 0xe0 &&
          (b1 & 0x06) !== 0x00
        );
      }
      default:
        return false;
    }
  } catch {
    return false;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore close failure.
      }
    }
  }
}

function collectAudioFilesInRoot(
  storageRoot: MusicStorageRoot,
): { accessible: boolean; files: DiscoveredAudioFile[] } {
  const baseDir = musicStorageLocations[storageRoot];
  if (!fs.existsSync(baseDir)) {
    return { accessible: false, files: [] };
  }

  const collected: DiscoveredAudioFile[] = [];
  const dirQueue: string[] = [''];

  try {
    while (dirQueue.length > 0) {
      const relDir = dirQueue.shift() ?? '';
      const currentFullDir = relDir
        ? resolveContainedMusicFilePath(storageRoot, relDir)
        : path.resolve(baseDir);

      const entries = fs.readdirSync(currentFullDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name.startsWith('.') || entry.isSymbolicLink()) {
          continue;
        }

        const relPath = relDir ? `${relDir}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          dirQueue.push(relPath);
          continue;
        }

        if (!entry.isFile()) {
          continue;
        }

        const formatInfo = getAudioFormatInfo(entry.name);
        if (!formatInfo) {
          continue;
        }

        const fullPath = resolveContainedMusicFilePath(storageRoot, relPath);
        const stat = fs.statSync(fullPath);
        collected.push({
          storageRoot,
          relativePath: relPath,
          fullPath,
          formatInfo,
          size: stat.size,
        });
      }
    }
    return { accessible: true, files: collected };
  } catch {
    return { accessible: false, files: [] };
  }
}

async function performSyncLocalMusicDirectory(): Promise<LibraryScanSummaryDto> {
  ensureStorageDirectories();

  const existingRecords = listAllSongRecords();
  const byLocation = new Map<string, SongRecord>();
  const byHash = new Map<string, SongRecord>();
  for (const rec of existingRecords) {
    byLocation.set(`${rec.storageRoot}::${rec.fileName}`, rec);
    byHash.set(rec.fileHash, rec);
  }

  const accessibleRoots = new Set<MusicStorageRoot>();
  const discoveredFiles: DiscoveredAudioFile[] = [];
  const roots: MusicStorageRoot[] = ['backend', 'root'];

  for (const rootKey of roots) {
    const scanResult = collectAudioFilesInRoot(rootKey);
    if (scanResult.accessible) {
      accessibleRoots.add(rootKey);
      discoveredFiles.push(...scanResult.files);
    }
  }

  const diskLocationSet = new Set(
    discoveredFiles.map((f) => `${f.storageRoot}::${f.relativePath}`),
  );
  const seenSongIds = new Set<string>();
  const imported: SongDto[] = [];

  let scannedFiles = 0;
  let addedCount = 0;
  let renamedCount = 0;
  let restoredCount = 0;
  let skippedInvalidCount = 0;

  for (const file of discoveredFiles) {
    if (file.size <= 0) {
      skippedInvalidCount += 1;
      continue;
    }

    const locKey = `${file.storageRoot}::${file.relativePath}`;
    const existingHere = byLocation.get(locKey);

    if (existingHere && existingHere.fileSize === file.size) {
      scannedFiles += 1;
      seenSongIds.add(existingHere.id);
      if (existingHere.isMissing) {
        const restored = updateSongFileLocation(existingHere.id, {
          isMissing: false,
          fileMissingSince: null,
        });
        if (restored) {
          byLocation.set(locKey, restored);
          byHash.set(restored.fileHash, restored);
        }
        restoredCount += 1;
      }
      continue;
    }

    if (!hasValidAudioFileSignature(file.fullPath, file.formatInfo.format)) {
      skippedInvalidCount += 1;
      continue;
    }

    const meta = await extractAudioMetadata(
      file.fullPath,
      path.basename(file.relativePath),
      file.formatInfo.format,
    );
    if (!meta.containerValid) {
      skippedInvalidCount += 1;
      continue;
    }

    scannedFiles += 1;
    const fileHash = await computeFileSha256(file.fullPath);

    if (existingHere) {
      const conflicting = byHash.get(fileHash);
      if (conflicting && conflicting.id !== existingHere.id) {
        seenSongIds.add(conflicting.id);
        continue;
      }
      const updated = updateSongFileLocation(existingHere.id, {
        fileSize: file.size,
        fileHash,
        durationSeconds: meta.durationSeconds || existingHere.durationSeconds,
        isMissing: false,
        fileMissingSince: null,
      });
      if (updated) {
        byLocation.set(locKey, updated);
        byHash.set(updated.fileHash, updated);
        seenSongIds.add(updated.id);
        if (existingHere.isMissing) {
          restoredCount += 1;
        }
      }
      continue;
    }

    const existingByHash = byHash.get(fileHash);
    if (existingByHash) {
      const oldLocKey = `${existingByHash.storageRoot}::${existingByHash.fileName}`;
      const oldStillExists = diskLocationSet.has(oldLocKey);
      if (oldStillExists) {
        // Duplicate copy of an existing track on disk; do not register twice.
        seenSongIds.add(existingByHash.id);
        continue;
      }

      const previousDerivedTitle = deriveTitleFromFilename(
        existingByHash.fileName,
      );
      const nextTitle =
        existingByHash.title === previousDerivedTitle
          ? meta.title
          : existingByHash.title;

      const updated = updateSongFileLocation(existingByHash.id, {
        storageRoot: file.storageRoot,
        fileName: file.relativePath,
        fileSize: file.size,
        title: nextTitle,
        isMissing: false,
        fileMissingSince: null,
      });
      if (updated) {
        byLocation.delete(oldLocKey);
        byLocation.set(locKey, updated);
        byHash.set(updated.fileHash, updated);
        seenSongIds.add(updated.id);
        if (existingByHash.isMissing) {
          restoredCount += 1;
        } else {
          renamedCount += 1;
        }
      }
      continue;
    }

    const songId = crypto.randomUUID();
    const artworkFile = saveEmbeddedArtwork(songId, meta.picture);
    const now = new Date().toISOString();

    const record = insertSong({
      id: songId,
      title: meta.title,
      artist: meta.artist,
      album: meta.album,
      durationSeconds: meta.durationSeconds,
      format: file.formatInfo.format,
      mimeType: file.formatInfo.mimeType,
      fileName: file.relativePath,
      fileSize: file.size,
      fileHash,
      storageRoot: file.storageRoot,
      isMissing: false,
      fileMissingSince: null,
      artworkFile,
      isFavourite: false,
      createdAt: now,
      updatedAt: now,
    });

    byLocation.set(locKey, record);
    byHash.set(record.fileHash, record);
    seenSongIds.add(record.id);
    addedCount += 1;
    imported.push(toSongDto(record));
  }

  const nowIso = new Date().toISOString();
  const missingIds = existingRecords
    .filter(
      (rec) =>
        !rec.isMissing &&
        !seenSongIds.has(rec.id) &&
        accessibleRoots.has(rec.storageRoot),
    )
    .map((rec) => rec.id);

  const newlyMissingCount = markSongsAsMissing(missingIds, nowIso);
  const counts = getSongCounts();

  lastScanSummary = {
    isScanning: false,
    lastScannedAt: nowIso,
    watchedDirectory: 'backend/data/uploads/music/',
    additionalDirectory: 'data/uploads/music/',
    scannedFiles,
    totalSongs: counts.totalSongs,
    missingSongs: counts.missingSongs,
    addedCount,
    renamedCount,
    restoredCount,
    newlyMissingCount,
    skippedInvalidCount,
    imported,
    lastError: null,
  };

  return lastScanSummary;
}

/**
 * Synchronizes backend/data/uploads/music/ (and existing data/uploads/music/)
 * with SQLite using a single-flight lock so concurrent triggers never create duplicates.
 */
export async function syncLocalMusicDirectory(): Promise<LibraryScanSummaryDto> {
  if (activeSyncPromise) {
    syncPendingRerun = true;
    return activeSyncPromise;
  }

  lastScanSummary = {
    ...lastScanSummary,
    isScanning: true,
    lastError: null,
  };

  activeSyncPromise = (async () => {
    let latest: LibraryScanSummaryDto;
    do {
      syncPendingRerun = false;
      latest = await performSyncLocalMusicDirectory();
    } while (syncPendingRerun);
    return latest;
  })();

  try {
    return await activeSyncPromise;
  } catch (error) {
    lastScanSummary = {
      ...lastScanSummary,
      isScanning: false,
      lastError:
        error instanceof Error ? error.message : 'Library scan failed.',
    };
    throw error;
  } finally {
    activeSyncPromise = null;
  }
}

export function getScanStatus(): LibraryScanSummaryDto {
  const counts = getSongCounts();
  return {
    ...lastScanSummary,
    totalSongs: counts.totalSongs,
    missingSongs: counts.missingSongs,
  };
}

function scheduleWatchRescan(): void {
  if (watchDebounceTimer) {
    clearTimeout(watchDebounceTimer);
  }
  watchDebounceTimer = setTimeout(() => {
    watchDebounceTimer = null;
    void syncLocalMusicDirectory().catch((err) => {
      console.error('MANN Music watcher scan failed:', err);
    });
  }, WATCH_DEBOUNCE_MS);
  watchDebounceTimer.unref();
}

export function startMusicDirectoryWatcher(): void {
  stopMusicDirectoryWatcher();
  ensureStorageDirectories();

  const rootsToWatch = [musicStorageLocations.backend, musicStorageLocations.root];
  for (const dir of rootsToWatch) {
    try {
      const watcher = fs.watch(dir, { recursive: true }, (_event, filename) => {
        const nameStr = typeof filename === 'string' ? filename : '';
        if (nameStr.startsWith('.') || nameStr.includes('/.') || nameStr.includes('\\.')) {
          return;
        }
        scheduleWatchRescan();
      });
      watcher.on('error', (err) => {
        console.warn(`MANN Music directory watcher warning for ${dir}:`, err);
      });
      activeWatchers.push(watcher);
    } catch {
      try {
        const fallbackWatcher = fs.watch(dir, (_event, filename) => {
          const nameStr = typeof filename === 'string' ? filename : '';
          if (nameStr.startsWith('.')) return;
          scheduleWatchRescan();
        });
        activeWatchers.push(fallbackWatcher);
      } catch (innerErr) {
        console.warn(`MANN Music unable to watch ${dir}:`, innerErr);
      }
    }
  }

  periodicScanTimer = setInterval(() => {
    void syncLocalMusicDirectory().catch((err) => {
      console.error('MANN Music periodic scan failed:', err);
    });
  }, PERIODIC_SCAN_INTERVAL_MS);
  periodicScanTimer.unref();
}

export function stopMusicDirectoryWatcher(): void {
  if (watchDebounceTimer) {
    clearTimeout(watchDebounceTimer);
    watchDebounceTimer = null;
  }
  if (periodicScanTimer) {
    clearInterval(periodicScanTimer);
    periodicScanTimer = null;
  }
  while (activeWatchers.length > 0) {
    const watcher = activeWatchers.pop();
    try {
      watcher?.close();
    } catch {
      // Ignore watcher close failure.
    }
  }
}

export async function importUploadedSongs(
  files: Express.Multer.File[],
): Promise<ImportBatchResultDto> {
  ensureStorageDirectories();

  const result: ImportBatchResultDto = {
    imported: [],
    duplicates: [],
    failed: [],
  };

  for (const file of files) {
    const stagedPath = file.path;

    try {
      const formatInfo = getAudioFormatInfo(file.originalname);
      if (!formatInfo) {
        deleteFileIfExists(stagedPath);
        result.failed.push({
          fileName: file.originalname,
          reason: 'Unsupported audio format. Supported: MP3, WAV, FLAC, M4A, OGG.',
        });
        continue;
      }

      if (file.size <= 0) {
        deleteFileIfExists(stagedPath);
        result.failed.push({
          fileName: file.originalname,
          reason: 'Uploaded file is empty (0 bytes).',
        });
        continue;
      }

      if (!hasValidAudioFileSignature(stagedPath, formatInfo.format)) {
        deleteFileIfExists(stagedPath);
        result.failed.push({
          fileName: file.originalname,
          reason: 'File contents do not match a valid audio file header.',
        });
        continue;
      }

      const meta = await extractAudioMetadata(
        stagedPath,
        file.originalname,
        formatInfo.format,
      );
      if (!meta.containerValid) {
        deleteFileIfExists(stagedPath);
        result.failed.push({
          fileName: file.originalname,
          reason: 'File could not be parsed as a valid audio track.',
        });
        continue;
      }

      const fileHash = await computeFileSha256(stagedPath);
      const duplicate = findSongRecordByHash(fileHash);

      if (duplicate) {
        if (!duplicate.isMissing) {
          deleteFileIfExists(stagedPath);
          result.duplicates.push({
            fileName: file.originalname,
            reason: duplicate.artist
              ? `Already in library as "${duplicate.title}" by ${duplicate.artist}.`
              : `Already in library as "${duplicate.title}".`,
            existingSongId: duplicate.id,
            existingTitle: duplicate.title,
          });
          continue;
        }
      }

      const songId = duplicate ? duplicate.id : crypto.randomUUID();
      const targetFileName = `${songId}-${sanitizeSlug(file.originalname)}${formatInfo.ext}`;
      const targetPath = resolveSafeStoragePath(env.musicStorageDir, targetFileName);

      fs.renameSync(stagedPath, targetPath);

      if (duplicate) {
        const restored = updateSongFileLocation(duplicate.id, {
          storageRoot: 'backend',
          fileName: targetFileName,
          fileSize: file.size,
          durationSeconds: meta.durationSeconds || duplicate.durationSeconds,
          isMissing: false,
          fileMissingSince: null,
        });
        if (restored) {
          result.imported.push(toSongDto(restored));
        }
        continue;
      }

      const artworkFile = saveEmbeddedArtwork(songId, meta.picture);
      const now = new Date().toISOString();

      const record = insertSong({
        id: songId,
        title: meta.title,
        artist: meta.artist,
        album: meta.album,
        durationSeconds: meta.durationSeconds,
        format: formatInfo.format,
        mimeType: formatInfo.mimeType,
        fileName: targetFileName,
        fileSize: file.size,
        fileHash,
        storageRoot: 'backend',
        isMissing: false,
        fileMissingSince: null,
        artworkFile,
        isFavourite: false,
        createdAt: now,
        updatedAt: now,
      });

      result.imported.push(toSongDto(record));
    } catch (error) {
      deleteFileIfExists(stagedPath);
      result.failed.push({
        fileName: file.originalname,
        reason:
          error instanceof Error
            ? error.message
            : 'Unexpected error importing audio file.',
      });
    }
  }

  return result;
}

export function getLibrarySongs(query: ListSongsQuery): SongDto[] {
  return listSongs(query);
}

export function getSongById(id: string): SongDto {
  const record = getSongRecordById(id);
  if (!record) {
    throw new AppError(404, 'SONG_NOT_FOUND', 'Requested song was not found.');
  }
  return toSongDto(record);
}

export function editSongMetadata(
  id: string,
  payload: {
    title?: string;
    artist?: string;
    album?: string;
    isFavourite?: boolean;
  },
): SongDto {
  const patch: {
    title?: string;
    artist?: string;
    album?: string;
    isFavourite?: boolean;
  } = {};

  if (payload.title !== undefined) {
    const trimmed = payload.title.trim();
    if (!trimmed) {
      throw new AppError(400, 'INVALID_TITLE', 'Song title cannot be empty.');
    }
    patch.title = trimmed;
  }

  if (payload.artist !== undefined) {
    patch.artist = payload.artist.trim();
  }

  if (payload.album !== undefined) {
    patch.album = payload.album.trim();
  }

  if (payload.isFavourite !== undefined) {
    patch.isFavourite = Boolean(payload.isFavourite);
  }

  const updated = updateSong(id, patch);
  if (!updated) {
    throw new AppError(404, 'SONG_NOT_FOUND', 'Requested song was not found.');
  }
  return toSongDto(updated);
}

export function uploadCustomSongArtwork(
  songId: string,
  file: Express.Multer.File,
): SongDto {
  const existing = getSongRecordById(songId);
  if (!existing) {
    deleteFileIfExists(file.path);
    throw new AppError(404, 'SONG_NOT_FOUND', 'Requested song was not found.');
  }

  const formatInfo = getArtworkFormatInfo(file.originalname);
  if (!formatInfo) {
    deleteFileIfExists(file.path);
    throw new AppError(
      400,
      'UNSUPPORTED_ARTWORK',
      'Artwork must be PNG, JPG, JPEG, or WebP.',
    );
  }

  const newArtworkFile = `custom-${songId}-${Date.now()}.${formatInfo.ext}`;
  const targetPath = resolveSafeStoragePath(env.artworkStorageDir, newArtworkFile);
  fs.renameSync(file.path, targetPath);

  if (existing.artworkFile) {
    const oldPath = resolveSafeStoragePath(
      env.artworkStorageDir,
      existing.artworkFile,
    );
    deleteFileIfExists(oldPath);
  }

  const updated = updateSong(songId, { artworkFile: newArtworkFile });
  if (!updated) {
    throw new AppError(404, 'SONG_NOT_FOUND', 'Requested song was not found.');
  }
  return toSongDto(updated);
}

export function removeSongArtwork(songId: string): SongDto {
  const existing = getSongRecordById(songId);
  if (!existing) {
    throw new AppError(404, 'SONG_NOT_FOUND', 'Requested song was not found.');
  }

  if (existing.artworkFile) {
    const oldPath = resolveSafeStoragePath(
      env.artworkStorageDir,
      existing.artworkFile,
    );
    deleteFileIfExists(oldPath);
  }

  const updated = updateSong(songId, { artworkFile: null });
  if (!updated) {
    throw new AppError(404, 'SONG_NOT_FOUND', 'Requested song was not found.');
  }
  return toSongDto(updated);
}

export function removeSongFromLibrary(songId: string): void {
  const removed = deleteSongById(songId);
  if (!removed) {
    throw new AppError(404, 'SONG_NOT_FOUND', 'Requested song was not found.');
  }

  try {
    const audioPath = resolveContainedMusicFilePath(
      removed.storageRoot,
      removed.fileName,
    );
    deleteFileIfExists(audioPath);
  } catch {
    // Ignore missing/invalid path during cleanup.
  }

  if (removed.artworkFile) {
    const artPath = resolveSafeStoragePath(
      env.artworkStorageDir,
      removed.artworkFile,
    );
    deleteFileIfExists(artPath);
  }
}

export function markSongPlayed(songId: string): SongDto {
  const updated = recordSongPlay(songId);
  if (!updated) {
    throw new AppError(404, 'SONG_NOT_FOUND', 'Requested song was not found.');
  }
  return toSongDto(updated);
}

export function getAudioStreamInfo(songId: string): {
  filePath: string;
  mimeType: string;
} {
  const record = getSongRecordById(songId);
  if (!record) {
    throw new AppError(404, 'SONG_NOT_FOUND', 'Requested song was not found.');
  }

  const candidatePath = resolveContainedMusicFilePath(
    record.storageRoot,
    record.fileName,
  );
  if (!fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) {
    markSongsAsMissing([record.id], new Date().toISOString());
    throw new AppError(
      404,
      'AUDIO_FILE_MISSING',
      'Audio file is missing from local storage.',
    );
  }

  return {
    filePath: candidatePath,
    mimeType: record.mimeType,
  };
}

export function getArtworkStreamInfo(fileName: string): {
  filePath: string;
  mimeType: string;
} {
  const info = fileExistsInArtworkStorage(fileName);
  if (!info) {
    throw new AppError(404, 'ARTWORK_NOT_FOUND', 'Cover artwork not found.');
  }
  return info;
}

export function getAlbums(): AlbumDto[] {
  return listAlbums();
}

export function getArtists(): ArtistDto[] {
  return listArtists();
}

export function getHistory(limit?: number): ListeningHistoryEntryDto[] {
  return listListeningHistory(limit);
}

export function getAllPlaylists(): PlaylistDto[] {
  return listPlaylists();
}

export function getPlaylistById(playlistId: string): PlaylistDetailDto {
  const playlist = getPlaylistDetail(playlistId);
  if (!playlist) {
    throw new AppError(404, 'PLAYLIST_NOT_FOUND', 'Playlist not found.');
  }
  return playlist;
}

export function createNewPlaylist(payload: {
  name?: string;
  description?: string;
  songIds?: string[];
}): PlaylistDetailDto {
  const name = payload.name?.trim();
  if (!name) {
    throw new AppError(400, 'INVALID_PLAYLIST_NAME', 'Playlist name is required.');
  }

  return createPlaylist(
    name,
    payload.description?.trim() ?? '',
    Array.isArray(payload.songIds) ? payload.songIds : [],
  );
}

export function renameOrUpdatePlaylist(
  playlistId: string,
  payload: { name?: string; description?: string },
): PlaylistDetailDto {
  const patch: { name?: string; description?: string } = {};

  if (payload.name !== undefined) {
    const trimmed = payload.name.trim();
    if (!trimmed) {
      throw new AppError(
        400,
        'INVALID_PLAYLIST_NAME',
        'Playlist name cannot be empty.',
      );
    }
    patch.name = trimmed;
  }

  if (payload.description !== undefined) {
    patch.description = payload.description.trim();
  }

  const updated = updatePlaylist(playlistId, patch);
  if (!updated) {
    throw new AppError(404, 'PLAYLIST_NOT_FOUND', 'Playlist not found.');
  }
  return updated;
}

export function removePlaylist(playlistId: string): void {
  const deleted = deletePlaylist(playlistId);
  if (!deleted) {
    throw new AppError(404, 'PLAYLIST_NOT_FOUND', 'Playlist not found.');
  }
}

export function appendSongsToPlaylist(
  playlistId: string,
  songIds: unknown,
): PlaylistDetailDto {
  if (!Array.isArray(songIds) || songIds.length === 0) {
    throw new AppError(
      400,
      'INVALID_SONGS',
      'At least one valid song ID is required.',
    );
  }

  const validIds = songIds.filter(
    (id): id is string => typeof id === 'string' && id.trim().length > 0,
  );
  const updated = addSongsToPlaylist(playlistId, validIds);
  if (!updated) {
    throw new AppError(404, 'PLAYLIST_NOT_FOUND', 'Playlist not found.');
  }
  return updated;
}

export function deleteSongFromPlaylist(
  playlistId: string,
  itemId: string,
): PlaylistDetailDto {
  const updated = removePlaylistItem(playlistId, itemId);
  if (!updated) {
    throw new AppError(404, 'PLAYLIST_NOT_FOUND', 'Playlist not found.');
  }
  return updated;
}

export function reorderSongsInPlaylist(
  playlistId: string,
  itemIds: unknown,
): PlaylistDetailDto {
  if (!Array.isArray(itemIds)) {
    throw new AppError(
      400,
      'INVALID_REORDER',
      'itemIds must be an array of playlist item IDs.',
    );
  }

  const validIds = itemIds.filter(
    (id): id is string => typeof id === 'string' && id.trim().length > 0,
  );
  const updated = reorderPlaylistItems(playlistId, validIds);
  if (!updated) {
    throw new AppError(404, 'PLAYLIST_NOT_FOUND', 'Playlist not found.');
  }
  return updated;
}
