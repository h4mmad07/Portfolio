import React from 'react';
import { RefreshCw, XCircle } from 'lucide-react';
import type { UploadProgress } from '../../lib/supabase';

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const formatEta = (seconds: number | null): string => {
  if (seconds === null || !Number.isFinite(seconds)) return 'Calculating…';
  if (seconds < 60) return `${Math.ceil(seconds)} sec`;
  return `${Math.floor(seconds / 60)}m ${Math.ceil(seconds % 60)}s`;
};

interface UploadProgressPanelProps {
  progress: UploadProgress | null;
  isUploading: boolean;
  canRetry?: boolean;
  onCancel?: () => void;
  onRetry?: () => void;
  label?: string;
}

export const UploadProgressPanel: React.FC<UploadProgressPanelProps> = ({
  progress,
  isUploading,
  canRetry = false,
  onCancel,
  onRetry,
  label = 'Uploading media',
}) => {
  if (!isUploading && !canRetry) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[100] w-[min(92vw,380px)] rounded-xl border border-cyan-500/30 bg-slate-950/95 p-4 shadow-2xl shadow-black/40 backdrop-blur-md space-y-2" aria-live="polite">
      {isUploading && progress && (
        <>
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-white">{label}</span>
            <span className="font-mono tabular-nums text-cyan-300">{Math.round(progress.percent)}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.percent)}>
            <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-[width] duration-150" style={{ width: `${progress.percent}%` }} />
          </div>
          <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-muted sm:grid-cols-3">
            <span>{formatBytes(progress.loadedBytes)} / {formatBytes(progress.totalBytes)}</span>
            <span>{formatBytes(progress.speedBps)}/s</span>
            <span>ETA: {formatEta(progress.etaSeconds)}</span>
          </div>
          {onCancel && (
            <button type="button" onClick={onCancel} className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/25 px-3 py-1.5 text-xs text-red-300 hover:bg-red-400/10">
              <XCircle className="h-3.5 w-3.5" /> Cancel upload
            </button>
          )}
        </>
      )}
      {!isUploading && canRetry && onRetry && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-amber-200">Upload did not complete. Retry the selected file.</span>
          <button type="button" onClick={onRetry} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/30 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-300/10">
            <RefreshCw className="h-3.5 w-3.5" /> Retry upload
          </button>
        </div>
      )}
    </div>
  );
};
