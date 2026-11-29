import { CheckCircle2, CircleAlert, LoaderCircle, ShieldCheck } from "lucide-react";
import type { TranscriptionProgress } from "@/types/transcription";

interface TranscriptionProgressProps {
  progress: TranscriptionProgress;
  error: string;
  compact?: boolean;
}

export function TranscriptionProgressView({
  progress,
  error,
  compact = false,
}: TranscriptionProgressProps) {
  if (progress.stage === "idle" && !error) return null;

  const loading = ["preparing", "loading", "transcribing"].includes(progress.stage);
  if (compact) {
    const percent =
      progress.stage === "loading"
        ? progress.modelProgress
        : progress.stage === "transcribing"
          ? progress.progress
          : null;
    return (
      <div
        aria-live="polite"
        className={`rounded-lg border px-2 py-1 ${
          error || progress.stage === "error"
            ? "border-rose-400/25 bg-rose-400/[0.06]"
            : "border-[var(--border)] bg-[var(--surface-raised)]"
        }`}
      >
        <div className="flex items-center gap-1.5">
          {loading ? (
            <LoaderCircle className="accent-text animate-spin" size={12} />
          ) : error || progress.stage === "error" ? (
            <CircleAlert className="text-rose-300" size={12} />
          ) : progress.stage === "complete" ? (
            <CheckCircle2 className="text-emerald-300" size={12} />
          ) : (
            <ShieldCheck className="muted" size={12} />
          )}
          <p
            className="min-w-0 flex-1 truncate text-[10px] font-medium"
            title={error || progress.message}
          >
            {error || progress.message}
          </p>
          {percent !== null && (
            <span className="muted text-[10px] tabular-nums">
              {Math.round(percent)}%
            </span>
          )}
        </div>
        {percent !== null && (
          <div className="mt-1 h-0.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="accent-bg h-full rounded-full transition-[width]"
              style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      aria-live="polite"
      className={`rounded-xl border ${
        compact ? "p-3 lg:p-2" : "p-4"
      } ${
        error || progress.stage === "error"
          ? "border-rose-400/25 bg-rose-400/[0.06]"
          : "border-[var(--border)] bg-[var(--surface-raised)]"
      }`}
    >
      <div className={`flex items-start ${compact ? "gap-2" : "gap-3"}`}>
        <span className="mt-0.5">
          {loading ? (
            <LoaderCircle className="accent-text animate-spin" size={compact ? 14 : 17} />
          ) : error || progress.stage === "error" ? (
            <CircleAlert className="text-rose-300" size={compact ? 14 : 17} />
          ) : progress.stage === "complete" ? (
            <CheckCircle2 className="text-emerald-300" size={compact ? 14 : 17} />
          ) : (
            <ShieldCheck className="muted" size={compact ? 14 : 17} />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className={`font-medium ${compact ? "text-[11px] lg:text-[10px]" : "text-xs"}`}>
            {error || progress.message}
          </p>
          {loading && progress.stage === "loading" && progress.modelProgress !== null && (
            <div className={compact ? "mt-2" : "mt-3"}>
              <div className="mb-1.5 flex justify-between text-[10px]">
                <span className="muted">Model download / cache</span>
                <span>{Math.round(progress.modelProgress)}%</span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="accent-bg h-full rounded-full transition-[width]"
                  style={{ width: `${Math.min(100, Math.max(0, progress.modelProgress))}%` }}
                />
              </div>
            </div>
          )}
          {progress.stage === "transcribing" && (
            <div className={compact ? "mt-2" : "mt-3"}>
              <div className="mb-1.5 flex justify-between text-[10px]">
                <span className="muted">
                  {progress.device === "webgpu" ? "WebGPU accelerated" : "WASM processing"}
                </span>
                <span>{progress.progress}%</span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="accent-bg h-full rounded-full transition-[width]"
                  style={{ width: `${progress.progress}%` }}
                />
              </div>
            </div>
          )}
          {progress.stage === "loading" && progress.device && (
            <p className={`muted mt-1 text-[10px] ${compact ? "lg:hidden" : ""}`}>
              Engine: {progress.device === "webgpu" ? "WebGPU" : "WASM"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
