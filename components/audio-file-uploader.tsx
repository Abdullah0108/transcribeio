"use client";

import { useRef, useState } from "react";
import { FileAudio2, FileUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatFileSize } from "@/lib/time-formatter";
import {
  ACCEPTED_AUDIO_FILE_TYPES,
  validateAudioFile,
} from "@/lib/file-validation";

interface AudioFileUploaderProps {
  file: File | null;
  disabled?: boolean;
  onSelectFile: (file: File) => void;
  onRemoveFile: () => void;
  onError: (message: string) => void;
}

export function AudioFileUploader({
  file,
  disabled = false,
  onSelectFile,
  onRemoveFile,
  onError,
}: AudioFileUploaderProps) {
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
    onSelectFile(candidate);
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
      {file ? (
        <div className="surface-raised flex min-w-0 items-center gap-3 rounded-xl border border-[var(--border)] p-3">
          <span className="accent-text flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)]/10">
            <FileAudio2 size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-medium" title={file.name}>
              {file.name}
            </span>
            <span className="muted text-[10px]">{formatFileSize(file.size)}</span>
          </span>
          <Button
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            size="sm"
            variant="secondary"
          >
            <FileUp size={14} />
            Replace
          </Button>
          <Button
            aria-label="Remove audio"
            disabled={disabled}
            onClick={onRemoveFile}
            size="icon"
            variant="ghost"
          >
            <Trash2 size={15} />
          </Button>
        </div>
      ) : (
        <button
          className={`flex min-h-[190px] w-full flex-col items-center justify-center rounded-xl border border-dashed px-5 py-7 text-center transition-colors lg:min-h-[92px] lg:py-2 ${
            dragging
              ? "border-[var(--accent)] bg-[var(--accent)]/[0.06]"
              : "border-[var(--border-strong)] hover:border-[var(--accent)]/55 hover:bg-[var(--accent)]/[0.02]"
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
              onError("Choose one audio file at a time.");
              return;
            }
            acceptFile(event.dataTransfer.files[0]);
          }}
          type="button"
        >
          <span className="surface-raised mb-4 flex size-12 items-center justify-center rounded-2xl border border-[var(--border)] lg:mb-1 lg:size-7">
            <FileUp className="accent-text" size={21} />
          </span>
          <span className="text-sm font-semibold lg:text-xs">Drop an audio file here</span>
          <span className="muted mt-1.5 text-xs lg:mt-0.5 lg:text-[10px]">or browse files · up to 500 MB</span>
          <span className="muted mt-3 text-[11px] lg:hidden">
            MP3, WAV, M4A, AAC, OGG, FLAC, WebM
          </span>
        </button>
      )}
    </div>
  );
}
