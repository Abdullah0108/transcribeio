"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Clipboard, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  downloadTextFile,
  exportSrt,
  exportTxt,
  exportVtt,
} from "@/lib/export-service";
import type { TranscriptSegment } from "@/types/transcription";

interface ExportButtonsProps {
  segments: TranscriptSegment[];
  filename: string;
  timeOffset: number;
  disabled?: boolean;
}

export function ExportButtons({
  segments,
  filename,
  timeOffset,
  disabled = false,
}: ExportButtonsProps) {
  const [error, setError] = useState("");
  const [copyError, setCopyError] = useState("");
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const baseName =
    filename.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9-_]+/g, "-") ||
    "transcribeio-transcript";

  async function copyTranscript() {
    try {
      await navigator.clipboard.writeText(exportTxt(segments, timeOffset));
      setCopyError("");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
      setCopyError("Clipboard access is unavailable.");
    }
  }

  useEffect(() => {
    if (!open) return;

    dropdownRef.current
      ?.querySelector<HTMLButtonElement>('[role="menuitem"]')
      ?.focus();

    function closeOnOutsideClick(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !dropdownRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      dropdownRef.current
        ?.querySelector<HTMLButtonElement>("button")
        ?.focus();
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function download(extension: "txt" | "srt" | "vtt") {
    try {
      const contents = {
        txt: exportTxt(segments, timeOffset),
        srt: exportSrt(segments, timeOffset),
        vtt: exportVtt(segments, timeOffset),
      };
      const mimeTypes = {
        txt: "text/plain",
        srt: "application/x-subrip",
        vtt: "text/vtt",
      };
      downloadTextFile(`${baseName}.${extension}`, contents[extension], mimeTypes[extension]);
      setError("");
      setOpen(false);
      dropdownRef.current
        ?.querySelector<HTMLButtonElement>("[aria-haspopup]")
        ?.focus();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not create the download.",
      );
    }
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <Button
          aria-label={copied ? "Transcript copied" : "Copy entire transcript"}
          className="size-8 p-0"
          disabled={!segments.length || disabled}
          onClick={() => void copyTranscript()}
          size="sm"
          title={copied ? "Transcript copied" : "Copy entire transcript"}
          variant="secondary"
        >
          {copied ? <Check size={14} /> : <Clipboard size={14} />}
        </Button>
        <div className="relative shrink-0" ref={dropdownRef}>
          <Button
            aria-controls="transcript-export-options"
            aria-expanded={open}
            aria-haspopup="true"
            aria-label="Download transcript"
            className="h-8 w-12 gap-1 pl-1 pr-3"
            disabled={disabled}
            onClick={() => {
              setError("");
              setOpen((current) => !current);
            }}
            size="sm"
            title="Download transcript"
            variant="secondary"
          >
            <Download size={14} />
            <ChevronDown className={`transition-transform ${open ? "rotate-180" : ""}`} size={12} />
          </Button>
          {open && (
            <div
              aria-label="Download transcript as"
              className="surface-raised absolute right-0 top-full z-30 mt-1.5 max-h-[min(60dvh,20rem)] w-44 overflow-y-auto rounded-lg border border-[var(--border)] p-1 shadow-xl"
              id="transcript-export-options"
              onKeyDown={(event) => {
                if (event.key === "Tab") {
                  setOpen(false);
                  return;
                }

                const items = [
                  ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
                    '[role="menuitem"]',
                  ),
                ];
                const activeIndex = items.findIndex(
                  (item) => item === document.activeElement,
                );
                const nextIndex =
                  event.key === "ArrowDown"
                    ? (activeIndex + 1) % items.length
                    : event.key === "ArrowUp"
                      ? (activeIndex - 1 + items.length) % items.length
                      : event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? items.length - 1
                          : -1;

                if (nextIndex >= 0) {
                  event.preventDefault();
                  items[nextIndex]?.focus();
                }
              }}
              role="menu"
            >
              {(["txt", "srt", "vtt"] as const).map((format) => (
                <button
                  className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[9px] hover:bg-white/[0.07] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                  disabled={!segments.length || disabled}
                  key={format}
                  onClick={() => download(format)}
                  role="menuitem"
                  tabIndex={-1}
                  type="button"
                >
                  <span className="flex items-center gap-2">
                    <Download className="muted" size={11} />
                    <span>
                      <span className="block font-medium uppercase">{format}</span>
                      <span className="muted block whitespace-nowrap">
                        {format === "txt"
                          ? "Plain text"
                          : format === "srt"
                            ? "SubRip subtitles"
                            : "WebVTT subtitles"}
                      </span>
                    </span>
                  </span>
                </button>
              ))}
              {error && (
                <p className="px-3 py-2 text-[10px] text-rose-300" role="alert">
                  {error}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      {copyError && (
        <p className="text-[10px] text-rose-300" role="alert">
          {copyError}
        </p>
      )}
    </div>
  );
}
