import crypto from 'node:crypto';
import type { MusicStorageRoot } from '../../config/env.js';
import { getDatabase, runInTransaction } from '../../database/index.js';
import type {
  AlbumDto,
  ArtistDto,
  ListeningHistoryEntryDto,
  PlaylistDetailDto,
  PlaylistDto,
  PlaylistSongItemDto,
  SongDto,
  SongFilterOption,
  SongRecord,
  SongSortOption,
  SupportedAudioFormat,
} from './music.types.js';

interface SongRow {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration_seconds: number;
  format: string;
  mime_type: string;
  file_name: string;
  file_size: number;
  file_hash: string;
  storage_root: string;
  is_missing: number;
  file_missing_since: string | null;
  artwork_file: string | null;
  is_favourite: number;
  play_count: number;
  last_played_at: string | null;
  created_at: string;
  updated_at: string;
}

function toRecord(row: SongRow): SongRecord {
  const storageRoot: MusicStorageRoot =
    row.storage_root === 'backend' ? 'backend' : 'root';
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    album: row.album,
    durationSeconds: row.duration_seconds,
    format: row.format as SupportedAudioFormat,
    mimeType: row.mime_type,
    fileName: row.file_name,
    fileSize: row.file_size,
    fileHash: row.file_hash,
    storageRoot,
    isMissing: row.is_missing === 1,
    fileMissingSince: row.file_missing_since ?? null,
    artworkFile: row.artwork_file,
    isFavourite: row.is_favourite === 1,
    playCount: row.play_count,
    lastPlayedAt: row.last_played_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toSongDto(record: SongRecord): SongDto {
  const folderPrefix =
    record.storageRoot === 'backend'
      ? 'backend/data/uploads/music/'
      : 'data/uploads/music/';

  return {
    id: record.id,
    title: record.title,
    artist: record.artist,
    album: record.album,
    durationSeconds: record.durationSeconds,
    format: record.format,
    mimeType: record.mimeType,
    fileName: record.fileName,
    fileSize: record.fileSize,
    storageLocation: `${folderPrefix}${record.fileName}`,
    isMissing: record.isMissing,
    fileMissingSince: record.fileMissingSince,
    artworkUrl: record.artworkFile
      ? `/api/music/artwork/${encodeURIComponent(record.artworkFile)}`
      : null,
    streamUrl: `/api/music/songs/${encodeURIComponent(record.id)}/stream`,
    isFavourite: record.isFavourite,
    playCount: record.playCount,
    lastPlayedAt: record.lastPlayedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function rowToDto(row: SongRow): SongDto {
  return toSongDto(toRecord(row));
}

export interface ListSongsQuery {
  search?: string;
  sort?: SongSortOption;
  filter?: SongFilterOption;
  artist?: string;
  album?: string;
  includeMissing?: boolean;
}

export function listSongs(query: ListSongsQuery = {}): SongDto[] {
  const db = getDatabase();
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (query.search && query.search.trim().length > 0) {
    const pattern = `%${query.search.trim()}%`;
    conditions.push(
      '(title LIKE ? COLLATE NOCASE OR artist LIKE ? COLLATE NOCASE OR album LIKE ? COLLATE NOCASE)',
    );
    params.push(pattern, pattern, pattern);
  }

  if (query.filter === 'missing') {
    conditions.push('is_missing = 1');
  } else if (!query.includeMissing) {
    conditions.push('is_missing = 0');
  }

  if (query.filter === 'favourites') {
    conditions.push('is_favourite = 1');
  } else if (query.filter === 'recent_played') {
    conditions.push('last_played_at IS NOT NULL');
  }

  if (query.artist && query.artist.trim().length > 0) {
    conditions.push('artist = ? COLLATE NOCASE');
    params.push(query.artist.trim());
  }

  if (query.album && query.album.trim().length > 0) {
    conditions.push('album = ? COLLATE NOCASE');
    params.push(query.album.trim());
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  let orderClause = 'ORDER BY created_at DESC, title COLLATE NOCASE ASC';
  if (query.filter === 'recent_played') {
    orderClause = 'ORDER BY last_played_at DESC, title COLLATE NOCASE ASC';
  } else if (query.filter === 'recent_added') {
    orderClause = 'ORDER BY created_at DESC';
  } else if (query.sort === 'title') {
    orderClause = 'ORDER BY title COLLATE NOCASE ASC, artist COLLATE NOCASE ASC';
  } else if (query.sort === 'artist') {
    orderClause = 'ORDER BY artist COLLATE NOCASE ASC, album COLLATE NOCASE ASC, title COLLATE NOCASE ASC';
  } else if (query.sort === 'album') {
    orderClause = 'ORDER BY album COLLATE NOCASE ASC, title COLLATE NOCASE ASC';
  } else if (query.sort === 'plays') {
    orderClause = 'ORDER BY play_count DESC, last_played_at DESC, title COLLATE NOCASE ASC';
  } else if (query.sort === 'recent') {
    orderClause = 'ORDER BY created_at DESC, title COLLATE NOCASE ASC';
  }

  const rows = db
    .prepare(`SELECT * FROM songs ${whereClause} ${orderClause}`)
    .all(...params) as unknown as SongRow[];

  return rows.map(rowToDto);
}

export function getSongRecordById(id: string): SongRecord | null {
  const db = getDatabase();
  const row = db
    .prepare('SELECT * FROM songs WHERE id = ?')
    .get(id) as unknown as SongRow | undefined;
  return row ? toRecord(row) : null;
}

export function findSongRecordByHash(fileHash: string): SongRecord | null {
  const db = getDatabase();
  const row = db
    .prepare('SELECT * FROM songs WHERE file_hash = ?')
    .get(fileHash) as unknown as SongRow | undefined;
  return row ? toRecord(row) : null;
}

export function findSongRecordByFileName(fileName: string): SongRecord | null {
  const db = getDatabase();
  const row = db
    .prepare('SELECT * FROM songs WHERE file_name = ?')
    .get(fileName) as unknown as SongRow | undefined;
  return row ? toRecord(row) : null;
}

export function listAllSongRecords(): SongRecord[] {
  const db = getDatabase();
  const rows = db
    .prepare('SELECT * FROM songs ORDER BY created_at DESC')
    .all() as unknown as SongRow[];
  return rows.map(toRecord);
}

export function getSongCounts(): { totalSongs: number; missingSongs: number } {
  const db = getDatabase();
  const row = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN is_missing = 0 THEN 1 ELSE 0 END), 0) AS total_songs,
         COALESCE(SUM(CASE WHEN is_missing = 1 THEN 1 ELSE 0 END), 0) AS missing_songs
       FROM songs`,
    )
    .get() as { total_songs: number; missing_songs: number } | undefined;

  return {
    totalSongs: row?.total_songs ?? 0,
    missingSongs: row?.missing_songs ?? 0,
  };
}

export function findSongRecordByStorageAndFileName(
  storageRoot: MusicStorageRoot,
  fileName: string,
): SongRecord | null {
  const db = getDatabase();
  const row = db
    .prepare('SELECT * FROM songs WHERE storage_root = ? AND file_name = ?')
    .get(storageRoot, fileName) as unknown as SongRow | undefined;
  return row ? toRecord(row) : null;
}

export function insertSong(song: Omit<SongRecord, 'playCount' | 'lastPlayedAt'>): SongRecord {
  const db = getDatabase();
  db.prepare(
    `INSERT INTO songs (
      id, title, artist, album, duration_seconds, format, mime_type,
      file_name, file_size, file_hash, storage_root, is_missing, file_missing_since,
      artwork_file, is_favourite, play_count, last_played_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)`,
  ).run(
    song.id,
    song.title,
    song.artist,
    song.album,
    song.durationSeconds,
    song.format,
    song.mimeType,
    song.fileName,
    song.fileSize,
    song.fileHash,
    song.storageRoot,
    song.isMissing ? 1 : 0,
    song.fileMissingSince,
    song.artworkFile,
    song.isFavourite ? 1 : 0,
    song.createdAt,
    song.updatedAt,
  );

  const created = getSongRecordById(song.id);
  if (!created) {
    throw new Error('Failed to read newly inserted song record.');
  }
  return created;
}

export function updateSongFileLocation(
  id: string,
  patch: {
    storageRoot?: MusicStorageRoot;
    fileName?: string;
    fileSize?: number;
    fileHash?: string;
    durationSeconds?: number;
    title?: string;
    artist?: string;
    album?: string;
    artworkFile?: string | null;
    isMissing?: boolean;
    fileMissingSince?: string | null;
  },
): SongRecord | null {
  const existing = getSongRecordById(id);
  if (!existing) return null;

  const db = getDatabase();
  const updatedAt = new Date().toISOString();

  db.prepare(
    `UPDATE songs
     SET storage_root = ?,
         file_name = ?,
         file_size = ?,
         file_hash = ?,
         duration_seconds = ?,
         title = ?,
         artist = ?,
         album = ?,
         artwork_file = ?,
         is_missing = ?,
         file_missing_since = ?,
         updated_at = ?
     WHERE id = ?`,
  ).run(
    patch.storageRoot ?? existing.storageRoot,
    patch.fileName ?? existing.fileName,
    patch.fileSize ?? existing.fileSize,
    patch.fileHash ?? existing.fileHash,
    patch.durationSeconds ?? existing.durationSeconds,
    patch.title ?? existing.title,
    patch.artist ?? existing.artist,
    patch.album ?? existing.album,
    patch.artworkFile !== undefined ? patch.artworkFile : existing.artworkFile,
    patch.isMissing !== undefined
      ? patch.isMissing
        ? 1
        : 0
      : existing.isMissing
        ? 1
        : 0,
    patch.fileMissingSince !== undefined
      ? patch.fileMissingSince
      : existing.fileMissingSince,
    updatedAt,
    id,
  );

  return getSongRecordById(id);
}

export function markSongsAsMissing(songIds: string[], missingSince: string): number {
  if (songIds.length === 0) return 0;

  return runInTransaction((db) => {
    const stmt = db.prepare(
      `UPDATE songs
       SET is_missing = 1,
           file_missing_since = COALESCE(file_missing_since, ?),
           updated_at = ?
       WHERE id = ? AND is_missing = 0`,
    );
    let updatedCount = 0;
    for (const id of songIds) {
      const info = stmt.run(missingSince, missingSince, id);
      updatedCount += Number(info.changes ?? 0);
    }
    return updatedCount;
  });
}

export interface UpdateSongPatch {
  title?: string;
  artist?: string;
  album?: string;
  isFavourite?: boolean;
  artworkFile?: string | null;
}

export function updateSong(id: string, patch: UpdateSongPatch): SongRecord | null {
  const existing = getSongRecordById(id);
  if (!existing) return null;

  const db = getDatabase();
  const nextTitle = patch.title !== undefined ? patch.title : existing.title;
  const nextArtist = patch.artist !== undefined ? patch.artist : existing.artist;
  const nextAlbum = patch.album !== undefined ? patch.album : existing.album;
  const nextFavourite =
    patch.isFavourite !== undefined
      ? patch.isFavourite
        ? 1
        : 0
      : existing.isFavourite
        ? 1
        : 0;
  const nextArtwork =
    patch.artworkFile !== undefined ? patch.artworkFile : existing.artworkFile;
  const updatedAt = new Date().toISOString();

  db.prepare(
    `UPDATE songs
     SET title = ?, artist = ?, album = ?, is_favourite = ?, artwork_file = ?, updated_at = ?
     WHERE id = ?`,
  ).run(nextTitle, nextArtist, nextAlbum, nextFavourite, nextArtwork, updatedAt, id);

  return getSongRecordById(id);
}

export function deleteSongById(id: string): SongRecord | null {
  const existing = getSongRecordById(id);
  if (!existing) return null;

  const db = getDatabase();
  db.prepare('DELETE FROM songs WHERE id = ?').run(id);
  return existing;
}

export function recordSongPlay(songId: string): SongRecord | null {
  const existing = getSongRecordById(songId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const historyId = crypto.randomUUID();

  runInTransaction((db) => {
    db.prepare(
      'INSERT INTO listening_history (id, song_id, played_at) VALUES (?, ?, ?)',
    ).run(historyId, songId, now);

    db.prepare(
      `UPDATE songs
       SET play_count = play_count + 1, last_played_at = ?, updated_at = ?
       WHERE id = ?`,
    ).run(now, now, songId);
  });

  return getSongRecordById(songId);
}

export function listListeningHistory(limit = 50): ListeningHistoryEntryDto[] {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT h.id AS history_id, h.played_at AS history_played_at, s.*
       FROM listening_history h
       INNER JOIN songs s ON s.id = h.song_id
       ORDER BY h.played_at DESC
       LIMIT ?`,
    )
    .all(limit) as unknown as Array<
    SongRow & { history_id: string; history_played_at: string }
  >;

  return rows.map((row) => ({
    historyId: row.history_id,
    playedAt: row.history_played_at,
    song: rowToDto(row),
  }));
}

export function listAlbums(): AlbumDto[] {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT
         album AS name,
         MIN(artist) AS artist,
         COUNT(*) AS song_count,
         COALESCE(SUM(duration_seconds), 0) AS total_duration_seconds,
         MAX(artwork_file) AS sample_artwork_file
       FROM songs
       WHERE is_missing = 0 AND TRIM(album) != ''
       GROUP BY album COLLATE NOCASE
       ORDER BY album COLLATE NOCASE ASC`,
    )
    .all() as unknown as Array<{
    name: string;
    artist: string;
    song_count: number;
    total_duration_seconds: number;
    sample_artwork_file: string | null;
  }>;

  return rows.map((row) => ({
    name: row.name,
    artist: row.artist,
    songCount: row.song_count,
    totalDurationSeconds: Number(row.total_duration_seconds.toFixed(2)),
    artworkUrl: row.sample_artwork_file
      ? `/api/music/artwork/${encodeURIComponent(row.sample_artwork_file)}`
      : null,
  }));
}

export function listArtists(): ArtistDto[] {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT
         artist AS name,
         COUNT(*) AS song_count,
         COUNT(DISTINCT album COLLATE NOCASE) AS album_count,
         MAX(artwork_file) AS sample_artwork_file
       FROM songs
       WHERE is_missing = 0 AND TRIM(artist) != ''
       GROUP BY artist COLLATE NOCASE
       ORDER BY artist COLLATE NOCASE ASC`,
    )
    .all() as unknown as Array<{
    name: string;
    song_count: number;
    album_count: number;
    sample_artwork_file: string | null;
  }>;

  return rows.map((row) => ({
    name: row.name,
    songCount: row.song_count,
    albumCount: row.album_count,
    artworkUrl: row.sample_artwork_file
      ? `/api/music/artwork/${encodeURIComponent(row.sample_artwork_file)}`
      : null,
  }));
}

interface PlaylistSummaryRow {
  id: string;
  name: string;
  description: string;
  created_at: string;
  updated_at: string;
  song_count: number;
  total_duration_seconds: number;
  sample_artwork_file: string | null;
}

function mapPlaylistSummary(row: PlaylistSummaryRow): PlaylistDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    songCount: row.song_count,
    totalDurationSeconds: Number((row.total_duration_seconds ?? 0).toFixed(2)),
    artworkUrl: row.sample_artwork_file
      ? `/api/music/artwork/${encodeURIComponent(row.sample_artwork_file)}`
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listPlaylists(): PlaylistDto[] {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT
         p.*,
         COUNT(ps.id) AS song_count,
         COALESCE(SUM(s.duration_seconds), 0) AS total_duration_seconds,
         MAX(s.artwork_file) AS sample_artwork_file
       FROM playlists p
       LEFT JOIN playlist_songs ps ON ps.playlist_id = p.id
       LEFT JOIN songs s ON s.id = ps.song_id
       GROUP BY p.id
       ORDER BY p.updated_at DESC, p.name COLLATE NOCASE ASC`,
    )
    .all() as unknown as PlaylistSummaryRow[];

  return rows.map(mapPlaylistSummary);
}

export function getPlaylistDetail(playlistId: string): PlaylistDetailDto | null {
  const db = getDatabase();
  const summaryRow = db
    .prepare(
      `SELECT
         p.*,
         COUNT(ps.id) AS song_count,
         COALESCE(SUM(s.duration_seconds), 0) AS total_duration_seconds,
         MAX(s.artwork_file) AS sample_artwork_file
       FROM playlists p
       LEFT JOIN playlist_songs ps ON ps.playlist_id = p.id
       LEFT JOIN songs s ON s.id = ps.song_id
       WHERE p.id = ?
       GROUP BY p.id`,
    )
    .get(playlistId) as unknown as PlaylistSummaryRow | undefined;

  if (!summaryRow) return null;

  const itemRows = db
    .prepare(
      `SELECT
         ps.id AS item_id,
         ps.position AS item_position,
         ps.added_at AS item_added_at,
         s.*
       FROM playlist_songs ps
       INNER JOIN songs s ON s.id = ps.song_id
       WHERE ps.playlist_id = ?
       ORDER BY ps.position ASC, ps.added_at ASC`,
    )
    .all(playlistId) as unknown as Array<
    SongRow & {
      item_id: string;
      item_position: number;
      item_added_at: string;
    }
  >;

  const items: PlaylistSongItemDto[] = itemRows.map((row) => ({
    itemId: row.item_id,
    position: row.item_position,
    addedAt: row.item_added_at,
    song: rowToDto(row),
  }));

  return {
    ...mapPlaylistSummary(summaryRow),
    items,
  };
}

export function createPlaylist(
  name: string,
  description = '',
  initialSongIds: string[] = [],
): PlaylistDetailDto {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  runInTransaction((db) => {
    db.prepare(
      'INSERT INTO playlists (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    ).run(id, name, description, now, now);

    let pos = 0;
    const insertItem = db.prepare(
      'INSERT INTO playlist_songs (id, playlist_id, song_id, position, added_at) VALUES (?, ?, ?, ?, ?)',
    );
    const checkSong = db.prepare('SELECT id FROM songs WHERE id = ?');

    for (const songId of initialSongIds) {
      if (checkSong.get(songId)) {
        insertItem.run(crypto.randomUUID(), id, songId, pos++, now);
      }
    }
  });

  const created = getPlaylistDetail(id);
  if (!created) {
    throw new Error('Failed to load newly created playlist.');
  }
  return created;
}

export function updatePlaylist(
  playlistId: string,
  patch: { name?: string; description?: string },
): PlaylistDetailDto | null {
  const db = getDatabase();
  const existing = db
    .prepare('SELECT * FROM playlists WHERE id = ?')
    .get(playlistId) as
    | { id: string; name: string; description: string }
    | undefined;
  if (!existing) return null;

  const nextName = patch.name !== undefined ? patch.name : existing.name;
  const nextDescription =
    patch.description !== undefined ? patch.description : existing.description;

  db.prepare(
    'UPDATE playlists SET name = ?, description = ?, updated_at = ? WHERE id = ?',
  ).run(nextName, nextDescription, new Date().toISOString(), playlistId);

  return getPlaylistDetail(playlistId);
}

export function deletePlaylist(playlistId: string): boolean {
  const db = getDatabase();
  const result = db.prepare('DELETE FROM playlists WHERE id = ?').run(playlistId);
  return Number(result.changes) > 0;
}

export function addSongsToPlaylist(
  playlistId: string,
  songIds: string[],
): PlaylistDetailDto | null {
  const db = getDatabase();
  const exists = db
    .prepare('SELECT id FROM playlists WHERE id = ?')
    .get(playlistId);
  if (!exists) return null;

  const now = new Date().toISOString();

  runInTransaction((txDb) => {
    const row = txDb
      .prepare(
        'SELECT COALESCE(MAX(position), -1) AS max_pos FROM playlist_songs WHERE playlist_id = ?',
      )
      .get(playlistId) as { max_pos: number };
    let nextPos = Number(row.max_pos) + 1;

    const checkSong = txDb.prepare('SELECT id FROM songs WHERE id = ?');
    const insertItem = txDb.prepare(
      'INSERT INTO playlist_songs (id, playlist_id, song_id, position, added_at) VALUES (?, ?, ?, ?, ?)',
    );

    for (const songId of songIds) {
      if (checkSong.get(songId)) {
        insertItem.run(crypto.randomUUID(), playlistId, songId, nextPos++, now);
      }
    }

    txDb
      .prepare('UPDATE playlists SET updated_at = ? WHERE id = ?')
      .run(now, playlistId);
  });

  return getPlaylistDetail(playlistId);
}

export function removePlaylistItem(
  playlistId: string,
  itemId: string,
): PlaylistDetailDto | null {
  const db = getDatabase();
  const exists = db
    .prepare('SELECT id FROM playlists WHERE id = ?')
    .get(playlistId);
  if (!exists) return null;

  runInTransaction((txDb) => {
    txDb
      .prepare('DELETE FROM playlist_songs WHERE id = ? AND playlist_id = ?')
      .run(itemId, playlistId);

    const remaining = txDb
      .prepare(
        'SELECT id FROM playlist_songs WHERE playlist_id = ? ORDER BY position ASC, added_at ASC',
      )
      .all(playlistId) as Array<{ id: string }>;

    const updatePos = txDb.prepare(
      'UPDATE playlist_songs SET position = ? WHERE id = ?',
    );
    remaining.forEach((item, index) => {
      updatePos.run(index, item.id);
    });

    txDb
      .prepare('UPDATE playlists SET updated_at = ? WHERE id = ?')
      .run(new Date().toISOString(), playlistId);
  });

  return getPlaylistDetail(playlistId);
}

export function reorderPlaylistItems(
  playlistId: string,
  orderedItemIds: string[],
): PlaylistDetailDto | null {
  const db = getDatabase();
  const exists = db
    .prepare('SELECT id FROM playlists WHERE id = ?')
    .get(playlistId);
  if (!exists) return null;

  runInTransaction((txDb) => {
    const currentRows = txDb
      .prepare(
        'SELECT id FROM playlist_songs WHERE playlist_id = ? ORDER BY position ASC, added_at ASC',
      )
      .all(playlistId) as Array<{ id: string }>;

    const validIds = new Set(currentRows.map((r) => r.id));
    const seen = new Set<string>();
    const finalOrder: string[] = [];

    for (const id of orderedItemIds) {
      if (validIds.has(id) && !seen.has(id)) {
        seen.add(id);
        finalOrder.push(id);
      }
    }
    for (const row of currentRows) {
      if (!seen.has(row.id)) {
        finalOrder.push(row.id);
      }
    }

    const updatePos = txDb.prepare(
      'UPDATE playlist_songs SET position = ? WHERE id = ? AND playlist_id = ?',
    );
    finalOrder.forEach((itemId, index) => {
      updatePos.run(index, itemId, playlistId);
    });

    txDb
      .prepare('UPDATE playlists SET updated_at = ? WHERE id = ?')
      .run(new Date().toISOString(), playlistId);
  });

  return getPlaylistDetail(playlistId);
}
