import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseFile, selectCover, type IPicture } from 'music-metadata';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import type { SupportedAudioFormat } from './music.types.js';

export const SUPPORTED_AUDIO_FORMATS: Record<
  string,
  { format: SupportedAudioFormat; mimeType: string }
> = {
  '.mp3': { format: 'mp3', mimeType: 'audio/mpeg' },
  '.wav': { format: 'wav', mimeType: 'audio/wav' },
  '.flac': { format: 'flac', mimeType: 'audio/flac' },
  '.m4a': { format: 'm4a', mimeType: 'audio/mp4' },
  '.ogg': { format: 'ogg', mimeType: 'audio/ogg' },
};

export const SUPPORTED_ARTWORK_FORMATS: Record<
  string,
  { ext: string; mimeType: string }
> = {
  '.jpg': { ext: 'jpg', mimeType: 'image/jpeg' },
  '.jpeg': { ext: 'jpg', mimeType: 'image/jpeg' },
  '.png': { ext: 'png', mimeType: 'image/png' },
  '.webp': { ext: 'webp', mimeType: 'image/webp' },
};

const ARTWORK_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function resolveSafeStoragePath(baseDir: string, fileName: string): string {
  const normalizedBase = path.resolve(baseDir);
  const resolved = path.resolve(normalizedBase, fileName);
  if (
    resolved !== normalizedBase &&
    !resolved.startsWith(normalizedBase + path.sep)
  ) {
    throw new AppError(400, 'INVALID_PATH', 'Invalid storage file path.');
  }
  return resolved;
}

export function sanitizeSlug(rawName: string): string {
  const cleaned = rawName
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);

  return cleaned || 'track';
}

export function getAudioFormatInfo(
  fileName: string,
): { format: SupportedAudioFormat; mimeType: string; ext: string } | null {
  const ext = path.extname(fileName).toLowerCase();
  const entry = SUPPORTED_AUDIO_FORMATS[ext];
  if (!entry) return null;
  return { ...entry, ext };
}

export function getArtworkFormatInfo(
  fileName: string,
): { ext: string; mimeType: string } | null {
  const ext = path.extname(fileName).toLowerCase();
  return SUPPORTED_ARTWORK_FORMATS[ext] ?? null;
}

export async function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

export function deriveTitleFromFilename(fileName: string): string {
  const normalized = fileName.split(/[\\/]/).pop() ?? fileName;
  const baseName = normalized.replace(/\.[^.]+$/, '').trim();
  return baseName || 'Untitled Track';
}

export interface ExtractedAudioMetadata {
  title: string;
  artist: string;
  album: string;
  durationSeconds: number;
  picture: IPicture | null;
  containerValid: boolean;
}

function matchesAudioContainer(
  expectedFormat: SupportedAudioFormat | undefined,
  container: string | undefined,
  codec: string | undefined,
): boolean {
  if (!expectedFormat) {
    return Boolean(container || codec);
  }
  const combined = `${container ?? ''} ${codec ?? ''}`.toLowerCase();
  if (!combined.trim()) {
    return false;
  }

  switch (expectedFormat) {
    case 'mp3':
      return combined.includes('mpeg') || combined.includes('mp3');
    case 'wav':
      return (
        combined.includes('wave') ||
        combined.includes('riff') ||
        combined.includes('pcm')
      );
    case 'flac':
      return combined.includes('flac');
    case 'm4a':
      return (
        combined.includes('mpeg-4') ||
        combined.includes('m4a') ||
        combined.includes('quicktime') ||
        combined.includes('mp4') ||
        combined.includes('aac') ||
        combined.includes('alac')
      );
    case 'ogg':
      return (
        combined.includes('ogg') ||
        combined.includes('vorbis') ||
        combined.includes('opus') ||
        combined.includes('flac')
      );
  }
}

export async function extractAudioMetadata(
  filePath: string,
  originalFileName: string,
  expectedFormat?: SupportedAudioFormat,
): Promise<ExtractedAudioMetadata> {
  const titleFromFile = deriveTitleFromFilename(originalFileName);

  try {
    const metadata = await parseFile(filePath, { duration: true });
    const common = metadata.common;
    const containerValid = matchesAudioContainer(
      expectedFormat,
      metadata.format.container,
      metadata.format.codec,
    );
    const artist =
      common.artist?.trim() ||
      common.artists?.find((a) => a.trim().length > 0)?.trim() ||
      '';
    const album = common.album?.trim() || '';
    const duration =
      typeof metadata.format.duration === 'number' &&
      Number.isFinite(metadata.format.duration) &&
      metadata.format.duration > 0
        ? Number(metadata.format.duration.toFixed(2))
        : 0;
    const cover = selectCover(common.picture) ?? null;

    return {
      title: titleFromFile,
      artist,
      album,
      durationSeconds: duration,
      picture: cover,
      containerValid,
    };
  } catch {
    return {
      title: titleFromFile,
      artist: '',
      album: '',
      durationSeconds: 0,
      picture: null,
      containerValid: false,
    };
  }
}

export function saveEmbeddedArtwork(
  songId: string,
  picture: IPicture | null,
): string | null {
  if (!picture || !picture.data || picture.data.length === 0) {
    return null;
  }

  const ext = ARTWORK_MIME_TO_EXT[picture.format.toLowerCase()];
  if (!ext) {
    return null;
  }

  const fileName = `${songId}.${ext}`;
  const targetPath = resolveSafeStoragePath(env.artworkStorageDir, fileName);
  fs.writeFileSync(targetPath, picture.data);
  return fileName;
}

export function deleteFileIfExists(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Best-effort cleanup; ignore missing or locked transient files.
  }
}

export function fileExistsInMusicStorage(fileName: string): string | null {
  const targetPath = resolveSafeStoragePath(env.musicStorageDir, fileName);
  return fs.existsSync(targetPath) ? targetPath : null;
}

export function fileExistsInArtworkStorage(
  fileName: string,
): { filePath: string; mimeType: string } | null {
  const formatInfo = getArtworkFormatInfo(fileName);
  if (!formatInfo) return null;
  const targetPath = resolveSafeStoragePath(env.artworkStorageDir, fileName);
  if (!fs.existsSync(targetPath)) return null;
  return { filePath: targetPath, mimeType: formatInfo.mimeType };
}
