import {
  AlertCircle,
  CheckCircle2,
  FolderSync,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import {
  importMusicFiles,
  rescanMusicDirectory,
  type ImportBatchResultDto,
} from './musicApi';

interface ImportMusicPanelProps {
  onImportComplete: () => void;
  onClose: () => void;
}

const ACCEPTED_EXTENSIONS = ['.mp3', '.wav', '.flac', '.m4a', '.ogg'];

export function ImportMusicPanel({
  onImportComplete,
  onClose,
}: ImportMusicPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [batchResult, setBatchResult] = useState<ImportBatchResultDto | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [scanMessage, setScanMessage] = useState<string | null>(null);

  async function processSelectedFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    setErrorMessage(null);
    setScanMessage(null);
    setBatchResult(null);
    setUploadProgress(0);
    setIsUploading(true);

    try {
      const result = await importMusicFiles(files, (pct) => {
        setUploadProgress(pct);
      });
      setBatchResult(result);
      if (result.imported.length > 0) {
        onImportComplete();
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to upload selected audio files.',
      );
    } finally {
      setIsUploading(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  }

  async function handleRescanStorage() {
    setErrorMessage(null);
    setScanMessage(null);
    setIsScanning(true);
    try {
      const summary = await rescanMusicDirectory();
      const changes: string[] = [];
      if (summary.addedCount > 0) changes.push(`+${summary.addedCount} added`);
      if (summary.renamedCount > 0) changes.push(`${summary.renamedCount} relocated`);
      if (summary.restoredCount > 0) changes.push(`${summary.restoredCount} restored`);
      if (summary.newlyMissingCount > 0) {
        changes.push(`${summary.newlyMissingCount} missing`);
      }

      setScanMessage(
        changes.length > 0
          ? `Library updated (${changes.join(', ')}). Total tracks: ${summary.totalSongs}.`
          : `Scanned ${summary.scannedFiles} file(s); library is already up to date.`,
      );
      if (
        summary.addedCount > 0 ||
        summary.renamedCount > 0 ||
        summary.restoredCount > 0 ||
        summary.newlyMissingCount > 0
      ) {
        onImportComplete();
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to rescan local storage folder.',
      );
    } finally {
      setIsScanning(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    void processSelectedFiles(event.dataTransfer.files);
  }

  return (
    <Card variant="deep" className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-text-primary">
            Import Local Music
          </h2>
          <p className="text-xs text-text-secondary">
            Files are saved in{' '}
            <code className="font-mono text-emphasis">backend/data/uploads/music/</code>.
            Supported: {ACCEPTED_EXTENSIONS.join(', ').toUpperCase()} (max 100 MB per file).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleRescanStorage()}
            disabled={isUploading || isScanning}
          >
            <FolderSync
              className={`h-3.5 w-3.5 text-accent ${isScanning ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Scan Folder</span>
          </Button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import panel"
            className="mann-icon-btn inline-flex h-8 w-8 items-center justify-center rounded-lg"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Dropzone & File Picker */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-7 text-center transition-colors duration-200 ${
          isDragging
            ? 'border-accent bg-active/35'
            : 'border-border/80 bg-background-alt/55 hover:border-accent/55'
        }`}
      >
        <div className="mann-icon-well flex h-10 w-10 items-center justify-center rounded-xl text-accent">
          <Upload className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-text-primary">
            Drop audio files here, or browse your computer
          </p>
          <p className="text-xs text-text-secondary">
            Select single or multiple tracks together; duplicate files are skipped automatically.
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".mp3,.wav,.flac,.m4a,.ogg,audio/*"
          onChange={(e) => void processSelectedFiles(e.target.files)}
          className="hidden"
        />

        <Button
          variant="primary"
          size="sm"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
        >
          {isUploading ? `Uploading (${uploadProgress}%)...` : 'Select Audio Files'}
        </Button>
      </div>

      {/* Upload Progress Bar */}
      {isUploading && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-text-secondary">
            <span>Copying &amp; extracting metadata...</span>
            <span className="font-mono text-emphasis">{uploadProgress}%</span>
          </div>
          <div className="mann-audio-progress-track h-2 w-full">
            <div
              className="mann-audio-progress-fill h-full"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {scanMessage && (
        <p className="rounded-lg border border-accent/35 bg-active/30 px-3 py-2 text-xs text-text-primary">
          {scanMessage}
        </p>
      )}

      {errorMessage && (
        <div className="flex items-start gap-2 rounded-lg border border-error-border bg-error-bg px-3 py-2 text-xs text-error">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Batch Import Report */}
      {batchResult && (
        <div className="space-y-2 rounded-xl border border-border/65 bg-background-alt/70 p-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span className="inline-flex items-center gap-1.5 text-emphasis">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Imported: {batchResult.imported.length}
            </span>
            {batchResult.duplicates.length > 0 && (
              <span className="text-text-secondary">
                Duplicates skipped: {batchResult.duplicates.length}
              </span>
            )}
            {batchResult.failed.length > 0 && (
              <span className="text-error">
                Failed: {batchResult.failed.length}
              </span>
            )}
          </div>

          {batchResult.duplicates.map((dup) => (
            <p key={dup.fileName} className="text-text-secondary">
              Skipped duplicate <strong className="text-text-primary">{dup.fileName}</strong>: {dup.reason}
            </p>
          ))}

          {batchResult.failed.map((fail) => (
            <p key={fail.fileName} className="text-error">
              Failed <strong>{fail.fileName}</strong>: {fail.reason}
            </p>
          ))}
        </div>
      )}
    </Card>
  );
}
