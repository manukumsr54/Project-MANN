import type { Request, Response } from 'express';
import { AppError } from '../../middleware/errorHandler.js';
import {
  appendSongsToPlaylist,
  createNewPlaylist,
  deleteSongFromPlaylist,
  editSongMetadata,
  getAlbums,
  getAllPlaylists,
  getArtists,
  getArtworkStreamInfo,
  getAudioStreamInfo,
  getHistory,
  getLibrarySongs,
  getPlaylistById,
  getScanStatus,
  getSongById,
  importUploadedSongs,
  markSongPlayed,
  removePlaylist,
  removeSongArtwork,
  removeSongFromLibrary,
  renameOrUpdatePlaylist,
  reorderSongsInPlaylist,
  syncLocalMusicDirectory,
  uploadCustomSongArtwork,
} from './music.service.js';
import type { SongFilterOption, SongSortOption } from './music.types.js';

function getStringParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function parseSort(raw: unknown): SongSortOption | undefined {
  if (
    raw === 'title' ||
    raw === 'artist' ||
    raw === 'album' ||
    raw === 'recent' ||
    raw === 'plays'
  ) {
    return raw;
  }
  return undefined;
}

function parseFilter(raw: unknown): SongFilterOption | undefined {
  if (
    raw === 'all' ||
    raw === 'favourites' ||
    raw === 'recent_added' ||
    raw === 'recent_played' ||
    raw === 'missing'
  ) {
    return raw;
  }
  return undefined;
}

export function listSongsHandler(req: Request, res: Response): void {
  const songs = getLibrarySongs({
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    sort: parseSort(req.query.sort),
    filter: parseFilter(req.query.filter),
    artist: typeof req.query.artist === 'string' ? req.query.artist : undefined,
    album: typeof req.query.album === 'string' ? req.query.album : undefined,
    includeMissing: req.query.includeMissing === 'true',
  });

  res.status(200).json({ songs });
}

export function getSongHandler(req: Request, res: Response): void {
  const song = getSongById(getStringParam(req.params.id));
  res.status(200).json({ song });
}

export async function importSongsHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const files = Array.isArray(req.files) ? req.files : [];
  if (files.length === 0) {
    throw new AppError(400, 'NO_FILES_UPLOADED', 'Select at least one audio file.');
  }

  const result = await importUploadedSongs(files);
  res.status(result.imported.length > 0 ? 201 : 200).json(result);
}

export async function rescanLibraryHandler(
  _req: Request,
  res: Response,
): Promise<void> {
  const summary = await syncLocalMusicDirectory();
  res.status(200).json(summary);
}

export function getScanStatusHandler(_req: Request, res: Response): void {
  res.status(200).json(getScanStatus());
}

export function updateSongHandler(req: Request, res: Response): void {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const song = editSongMetadata(getStringParam(req.params.id), {
    title: typeof body.title === 'string' ? body.title : undefined,
    artist: typeof body.artist === 'string' ? body.artist : undefined,
    album: typeof body.album === 'string' ? body.album : undefined,
    isFavourite:
      typeof body.isFavourite === 'boolean' ? body.isFavourite : undefined,
  });
  res.status(200).json({ song });
}

export function uploadArtworkHandler(req: Request, res: Response): void {
  if (!req.file) {
    throw new AppError(400, 'NO_ARTWORK_UPLOADED', 'Select an image file.');
  }
  const song = uploadCustomSongArtwork(getStringParam(req.params.id), req.file);
  res.status(200).json({ song });
}

export function deleteArtworkHandler(req: Request, res: Response): void {
  const song = removeSongArtwork(getStringParam(req.params.id));
  res.status(200).json({ song });
}

export function deleteSongHandler(req: Request, res: Response): void {
  removeSongFromLibrary(getStringParam(req.params.id));
  res.status(200).json({ deleted: true });
}

export function recordPlayHandler(req: Request, res: Response): void {
  const song = markSongPlayed(getStringParam(req.params.id));
  res.status(200).json({ song });
}

export function streamSongHandler(req: Request, res: Response): void {
  const { filePath, mimeType } = getAudioStreamInfo(getStringParam(req.params.id));
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(filePath);
}

export function getArtworkHandler(req: Request, res: Response): void {
  const { filePath, mimeType } = getArtworkStreamInfo(
    getStringParam(req.params.file),
  );
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(filePath);
}

export function listAlbumsHandler(_req: Request, res: Response): void {
  res.status(200).json({ albums: getAlbums() });
}

export function listArtistsHandler(_req: Request, res: Response): void {
  res.status(200).json({ artists: getArtists() });
}

export function listHistoryHandler(req: Request, res: Response): void {
  const rawLimit =
    typeof req.query.limit === 'string'
      ? Number.parseInt(req.query.limit, 10)
      : 50;
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0 && rawLimit <= 200 ? rawLimit : 50;
  res.status(200).json({ history: getHistory(limit) });
}

export function listPlaylistsHandler(_req: Request, res: Response): void {
  res.status(200).json({ playlists: getAllPlaylists() });
}

export function getPlaylistHandler(req: Request, res: Response): void {
  res
    .status(200)
    .json({ playlist: getPlaylistById(getStringParam(req.params.id)) });
}

export function createPlaylistHandler(req: Request, res: Response): void {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const playlist = createNewPlaylist({
    name: typeof body.name === 'string' ? body.name : undefined,
    description:
      typeof body.description === 'string' ? body.description : undefined,
    songIds: Array.isArray(body.songIds)
      ? body.songIds.filter((v): v is string => typeof v === 'string')
      : undefined,
  });
  res.status(201).json({ playlist });
}

export function updatePlaylistHandler(req: Request, res: Response): void {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const playlist = renameOrUpdatePlaylist(getStringParam(req.params.id), {
    name: typeof body.name === 'string' ? body.name : undefined,
    description:
      typeof body.description === 'string' ? body.description : undefined,
  });
  res.status(200).json({ playlist });
}

export function deletePlaylistHandler(req: Request, res: Response): void {
  removePlaylist(getStringParam(req.params.id));
  res.status(200).json({ deleted: true });
}

export function addPlaylistSongsHandler(req: Request, res: Response): void {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const playlist = appendSongsToPlaylist(
    getStringParam(req.params.id),
    body.songIds,
  );
  res.status(200).json({ playlist });
}

export function removePlaylistSongHandler(req: Request, res: Response): void {
  const playlist = deleteSongFromPlaylist(
    getStringParam(req.params.id),
    getStringParam(req.params.itemId),
  );
  res.status(200).json({ playlist });
}

export function reorderPlaylistHandler(req: Request, res: Response): void {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const playlist = reorderSongsInPlaylist(
    getStringParam(req.params.id),
    body.itemIds,
  );
  res.status(200).json({ playlist });
}
