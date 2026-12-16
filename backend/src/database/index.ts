import { DatabaseSync } from 'node:sqlite';
import { ensureStorageDirectories, env } from '../config/env.js';

let dbInstance: DatabaseSync | null = null;

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS songs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      artist TEXT NOT NULL,
      album TEXT NOT NULL,
      duration_seconds REAL NOT NULL DEFAULT 0,
      format TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      file_hash TEXT NOT NULL UNIQUE,
      storage_root TEXT NOT NULL DEFAULT 'root',
      is_missing INTEGER NOT NULL DEFAULT 0,
      file_missing_since TEXT,
      artwork_file TEXT,
      is_favourite INTEGER NOT NULL DEFAULT 0,
      play_count INTEGER NOT NULL DEFAULT 0,
      last_played_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_songs_title ON songs(title COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_songs_artist ON songs(artist COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_songs_album ON songs(album COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_songs_created ON songs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_songs_last_played ON songs(last_played_at DESC);

    CREATE TABLE IF NOT EXISTS listening_history (
      id TEXT PRIMARY KEY,
      song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
      played_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_history_played_at ON listening_history(played_at DESC);
    CREATE INDEX IF NOT EXISTS idx_history_song_id ON listening_history(song_id);

    CREATE TABLE IF NOT EXISTS playlists (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS playlist_songs (
      id TEXT PRIMARY KEY,
      playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
      song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      added_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_playlist_songs_order
      ON playlist_songs(playlist_id, position ASC);
  `);

  const columns = db
    .prepare('PRAGMA table_info(songs)')
    .all() as unknown as Array<{ name: string }>;
  const existingCols = new Set(columns.map((c) => c.name));

  if (!existingCols.has('storage_root')) {
    db.exec(
      "ALTER TABLE songs ADD COLUMN storage_root TEXT NOT NULL DEFAULT 'root';",
    );
  }
  if (!existingCols.has('is_missing')) {
    db.exec(
      'ALTER TABLE songs ADD COLUMN is_missing INTEGER NOT NULL DEFAULT 0;',
    );
  }
  if (!existingCols.has('file_missing_since')) {
    db.exec('ALTER TABLE songs ADD COLUMN file_missing_since TEXT;');
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_songs_storage_file ON songs(storage_root, file_name);
    CREATE INDEX IF NOT EXISTS idx_songs_is_missing ON songs(is_missing);
  `);
}

/**
 * Returns the singleton local SQLite persistence instance powered by Node 24's
 * built-in node:sqlite module. Designed with relational tables matching MANN's
 * future PostgreSQL migration path.
 */
export function getDatabase(): DatabaseSync {
  if (!dbInstance) {
    ensureStorageDirectories();
    dbInstance = new DatabaseSync(env.databaseFile);
    initializeSchema(dbInstance);
  }
  return dbInstance;
}

export function runInTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDatabase();
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn(db);
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error if transaction already closed.
    }
    throw err;
  }
}

export function checkDatabaseHealth(): {
  configured: boolean;
  engine: 'sqlite';
  plannedEngine: 'postgresql';
} {
  const db = getDatabase();
  db.prepare('SELECT 1 AS ok').get();
  return {
    configured: true,
    engine: 'sqlite',
    plannedEngine: 'postgresql',
  };
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
