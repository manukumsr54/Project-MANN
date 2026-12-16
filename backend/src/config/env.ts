import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(currentDir, '../..');
const repoRoot = path.resolve(backendRoot, '..');
const envFilePath = path.resolve(backendRoot, '.env');

// Load backend/.env when present without failing if only defaults are used.
dotenv.config({ path: envFilePath, quiet: true });

export type NodeEnvironment = 'development' | 'production' | 'test';

function parseNodeEnv(rawValue: string | undefined): NodeEnvironment {
  if (rawValue === 'production' || rawValue === 'test') {
    return rawValue;
  }
  return 'development';
}

function parsePort(rawValue: string | undefined, fallback: number): number {
  if (!rawValue) {
    return fallback;
  }

  const parsed = Number.parseInt(rawValue, 10);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
    throw new Error(`Invalid PORT environment variable: "${rawValue}"`);
  }
  return parsed;
}

function parseCorsOrigins(rawValue: string | undefined): string[] {
  const source = rawValue?.trim() || 'http://127.0.0.1:5173,http://localhost:5173';
  return source
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

export interface EnvConfig {
  readonly nodeEnv: NodeEnvironment;
  readonly host: string;
  readonly port: number;
  readonly corsOrigins: readonly string[];
  readonly appVersion: string;
  readonly dataRoot: string;
  readonly musicStorageDir: string;
  readonly musicStagingDir: string;
  readonly artworkStorageDir: string;
  readonly databaseFile: string;
  readonly maxAudioUploadBytes: number;
  readonly maxArtworkUploadBytes: number;
}

const dataRoot = path.resolve(repoRoot, 'data');
const backendDataRoot = path.resolve(repoRoot, 'backend', 'data');

export type MusicStorageRoot = 'backend' | 'root';

export const musicStorageLocations: Readonly<Record<MusicStorageRoot, string>> =
  Object.freeze({
    backend: path.join(backendDataRoot, 'uploads', 'music'),
    root: path.join(dataRoot, 'uploads', 'music'),
  });

export const env: EnvConfig = Object.freeze({
  nodeEnv: parseNodeEnv(process.env.NODE_ENV),
  host: process.env.HOST?.trim() || '127.0.0.1',
  port: parsePort(process.env.PORT, 3001),
  corsOrigins: Object.freeze(parseCorsOrigins(process.env.CORS_ORIGIN)),
  appVersion: '0.1.0',
  dataRoot,
  musicStorageDir: musicStorageLocations.backend,
  musicStagingDir: path.join(backendDataRoot, 'uploads', '.staging'),
  artworkStorageDir: path.join(dataRoot, 'uploads', 'artwork'),
  databaseFile: path.join(dataRoot, 'db', 'mann.sqlite'),
  maxAudioUploadBytes: 100 * 1024 * 1024, // 100 MB per audio track
  maxArtworkUploadBytes: 10 * 1024 * 1024, // 10 MB per artwork file
});

export function ensureStorageDirectories(): void {
  const dirsToEnsure = [
    env.musicStorageDir,
    musicStorageLocations.root,
    path.join(backendDataRoot, 'uploads', 'images'),
    path.join(backendDataRoot, 'uploads', 'documents'),
    env.musicStagingDir,
    env.artworkStorageDir,
    path.dirname(env.databaseFile),
  ];

  for (const dir of dirsToEnsure) {
    fs.mkdirSync(dir, { recursive: true });
  }

  for (const folder of ['music', 'images', 'documents']) {
    const gitkeepPath = path.join(backendDataRoot, 'uploads', folder, '.gitkeep');
    if (!fs.existsSync(gitkeepPath)) {
      fs.writeFileSync(gitkeepPath, '', 'utf8');
    }
  }
}
