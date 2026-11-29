"use client";

import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  AudioLines,
  Download,
  FileAudio2,
  FileUp,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatFileSize } from "@/lib/time-formatter";
import {
  ACCEPTED_AUDIO_FILE_TYPES,
  validateAudioFile,
} from "@/lib/file-validation";

interface AudioUploaderProps {
  files: File[];
  combinedFile: File | null;
  combinedDuration: number;
  combineProgress: number | null;
  mp3Encoding: boolean;
  mp3Progress: number | null;
  disabled?: boolean;
  combining?: boolean;
  onAddFile: (file: File) => void;
  onRemoveFile: (index: number) => void;
  onMoveFile: (index: number, direction: -1 | 1) => void;
  onCombine: () => void;
  onDownloadMp3: () => void;
  onError: (message: string) => void;
}

function formatDuration(seconds: number): string {
  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const remainder = totalSeconds % 60;
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${minutes}:${String(remainder).padStart(2, "0")}`;
}

export function AudioUploader({
  files,
  combinedFile,
  combinedDuration,
  combineProgress,
  mp3Encoding,
  mp3Progress,
  disabled = false,
  combining = false,
  onAddFile,
  onRemoveFile,
  onMoveFile,
  onCombine,
  onDownloadMp3,
  onError,
}: AudioUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function acceptFile(candidate?: File) {
    if (!candidate) return;
    const validationError = validateAudioFile(candidate);
    if (validationError) {
      onError(validationError);
      return;
    }
    onError("");
    onAddFile(candidate);
  }

  function downloadCombinedAudio() {
    if (!combinedFile) return;
    try {
      const url = URL.createObjectURL(combinedFile);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = combinedFile.name;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      onError("Could not download the combined audio. Try combining the parts again.");
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        accept={ACCEPTED_AUDIO_FILE_TYPES}
        className="hidden"
        disabled={disabled}
        onChange={(event) => {
          acceptFile(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
        type="file"
      />
      {files.length === 0 ? (
        <button
          className={`flex min-h-[190px] w-full flex-col items-center justify-center rounded-xl border border-dashed px-5 py-7 text-center transition-colors ${
            dragging
              ? "border-[var(--accent)] bg-[var(--accent)]/[0.06]"
              : "border-white/15 hover:border-white/30 hover:bg-white/[0.02]"
          }`}
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setDragging(false);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (event.dataTransfer.files.length > 1) {
              onError("Add audio parts one at a time so their order is clear.");
              return;
            }
            acceptFile(event.dataTransfer.files[0]);
          }}
          type="button"
        >
          <span className="surface-raised mb-4 flex size-12 items-center justify-center rounded-2xl border border-[var(--border)]">
            <FileUp className="accent-text" size={21} />
          </span>
          <span className="text-sm font-semibold">Drop your first audio part here</span>
          <span className="muted mt-1.5 text-xs">or browse files · up to 500 MB per part</span>
          <span className="muted mt-3 text-[11px]">
            Add later parts one by one in the order they should play
          </span>
          <span className="muted mt-2 text-[11px]">
            MP3, WAV, M4A, AAC, OGG, FLAC, WebM
          </span>
        </button>
      ) : (
        <div className="surface-raised rounded-xl border border-[var(--border)] p-4 lg:p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">
                {files.length === 1 ? "Audio part" : `${files.length} audio parts`}
              </h3>
              <p className="muted mt-1 text-[11px]">
                Parts play in this order. Add each next part after the previous one.
              </p>
            </div>
            <Button
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              size="sm"
              variant="secondary"
            >
              <FileUp size={14} />
              Add next part
            </Button>
          </div>

          <ol className="scrollbar-thin mt-3 max-h-56 space-y-2 overflow-y-auto">
            {files.map((file, index) => (
              <li
                className="flex min-w-0 items-center gap-2 rounded-lg border border-[var(--border)] px-2.5 py-2"
                key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
              >
                <span className="accent-text flex size-6 shrink-0 items-center justify-center rounded-md bg-[var(--accent)]/10 text-[10px] font-semibold">
                  {index + 1}
                </span>
                <FileAudio2 className="muted shrink-0" size={15} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium" title={file.name}>
                    {file.name}
                  </span>
                  <span className="muted text-[10px]">{formatFileSize(file.size)}</span>
                </span>
                <Button
                  aria-label={`Move part ${index + 1} up`}
                  disabled={disabled || index === 0}
                  onClick={() => onMoveFile(index, -1)}
                  size="icon"
                  variant="ghost"
                >
                  <ArrowUp size={14} />
                </Button>
                <Button
                  aria-label={`Move part ${index + 1} down`}
                  disabled={disabled || index === files.length - 1}
                  onClick={() => onMoveFile(index, 1)}
                  size="icon"
                  variant="ghost"
                >
                  <ArrowDown size={14} />
                </Button>
                <Button
                  aria-label={`Remove part ${index + 1}`}
                  disabled={disabled}
                  onClick={() => onRemoveFile(index)}
                  size="icon"
                  variant="ghost"
                >
                  <Trash2 size={14} />
                </Button>
              </li>
            ))}
          </ol>

          <p className="muted mt-2 flex items-center gap-1.5 text-[10px]">
            <AudioLines size={12} />
            {files.length} {files.length === 1 ? "part" : "parts"} ·{" "}
            {formatFileSize(files.reduce((sum, file) => sum + file.size, 0))}
            {combinedFile && ` · Combined duration ${formatDuration(combinedDuration)}`}
          </p>

          {files.length > 1 && (
            <div className="mt-3 space-y-2">
              <Button
                className="w-full"
                disabled={disabled || combining}
                onClick={onCombine}
                variant="secondary"
              >
                <AudioLines size={15} />
                {combining
                  ? `Combining parts${combineProgress === null ? "…" : ` · ${combineProgress}%`}`
                  : combinedFile
                    ? "Recombine in this order"
                    : `Combine ${files.length} audio parts`}
              </Button>
              {combining && (
                <p aria-live="polite" className="muted text-center text-[10px]">
                  Decoding and joining parts locally…
                </p>
              )}
              {combinedFile && !combining && (
                <div className="space-y-2">
                  <p className="muted text-center text-[10px]">
                    Combined locally as mono 16 kHz WAV for speech.
                  </p>
                  <p className="muted text-center text-[10px]">
                    MP3 export is encoded locally as mono 64 kbps.
                  </p>
                  <div className="grid gap-1 sm:grid-cols-2">
                    <Button
                      className="w-full"
                      onClick={downloadCombinedAudio}
                      size="sm"
                      variant="ghost"
                    >
                      <FileUp className="rotate-180" size={14} />
                      Download WAV
                    </Button>
                    <Button
                      className="w-full"
                      disabled={mp3Encoding}
                      onClick={onDownloadMp3}
                      size="sm"
                      variant="ghost"
                    >
                      <Download size={14} />
                      {mp3Encoding
                        ? `Encoding MP3${mp3Progress === null ? "…" : ` · ${mp3Progress}%`}`
                        : "Download MP3"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
