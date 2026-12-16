import crypto from 'node:crypto';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { ensureStorageDirectories, env } from '../../config/env.js';
import {
  addPlaylistSongsHandler,
  createPlaylistHandler,
  deleteArtworkHandler,
  deletePlaylistHandler,
  deleteSongHandler,
  getArtworkHandler,
  getPlaylistHandler,
  getScanStatusHandler,
  getSongHandler,
  importSongsHandler,
  listAlbumsHandler,
  listArtistsHandler,
  listHistoryHandler,
  listPlaylistsHandler,
  listSongsHandler,
  recordPlayHandler,
  removePlaylistSongHandler,
  reorderPlaylistHandler,
  rescanLibraryHandler,
  streamSongHandler,
  updatePlaylistHandler,
  updateSongHandler,
  uploadArtworkHandler,
} from './music.controller.js';

const audioUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureStorageDirectories();
      cb(null, env.musicStagingDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `stage-${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: {
    fileSize: env.maxAudioUploadBytes,
    files: 30,
  },
});

const artworkUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureStorageDirectories();
      cb(null, env.musicStagingDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `art-${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: {
    fileSize: env.maxArtworkUploadBytes,
    files: 1,
  },
});

export const musicRouter = Router();

// Library & Aggregation
musicRouter.get('/songs', listSongsHandler);
musicRouter.get('/songs/:id', getSongHandler);
musicRouter.post('/import', audioUpload.array('files', 30), importSongsHandler);
musicRouter.get('/scan-status', getScanStatusHandler);
musicRouter.post('/rescan', rescanLibraryHandler);
musicRouter.patch('/songs/:id', updateSongHandler);
musicRouter.delete('/songs/:id', deleteSongHandler);
musicRouter.post('/songs/:id/play', recordPlayHandler);
musicRouter.get('/songs/:id/stream', streamSongHandler);
musicRouter.post(
  '/songs/:id/artwork',
  artworkUpload.single('artwork'),
  uploadArtworkHandler,
);
musicRouter.delete('/songs/:id/artwork', deleteArtworkHandler);

musicRouter.get('/artwork/:file', getArtworkHandler);
musicRouter.get('/albums', listAlbumsHandler);
musicRouter.get('/artists', listArtistsHandler);
musicRouter.get('/history', listHistoryHandler);

// Playlists
musicRouter.get('/playlists', listPlaylistsHandler);
musicRouter.get('/playlists/:id', getPlaylistHandler);
musicRouter.post('/playlists', createPlaylistHandler);
musicRouter.patch('/playlists/:id', updatePlaylistHandler);
musicRouter.delete('/playlists/:id', deletePlaylistHandler);
musicRouter.post('/playlists/:id/songs', addPlaylistSongsHandler);
musicRouter.delete('/playlists/:id/songs/:itemId', removePlaylistSongHandler);
musicRouter.put('/playlists/:id/reorder', reorderPlaylistHandler);
