"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Clipboard, Trash2 } from "lucide-react";
import { ExportButtons } from "@/components/export-buttons";
import { formatClock } from "@/lib/time-formatter";
import { TranscriptionSettingsPanel } from "@/components/transcription-settings";
import {
  formatInlineTimestamp,
  groupTranscriptParagraphs,
} from "@/lib/transcript-format";
import type {
  TranscriptSegment,
  TranscriptionSettings,
} from "@/types/transcription";

interface TranscriptEditorProps {
  segments: TranscriptSegment[];
  currentTime: number;
  statusMessage?: string;
  filename: string;
  exportsDisabled?: boolean;
  settings: TranscriptionSettings;
  settingsSummary: string;
  compactSettings: boolean;
  transcriptStartAt: string;
  onSettingsChange: (settings: TranscriptionSettings) => void;
  onTranscriptStartAtChange: (value: string) => void;
  allowEditing: boolean;
  timeOffset: number;
  timeOffsetValid: boolean;
  onSeek: (time: number) => void;
  onUpdate: (id: string, text: string) => void;
  onDelete: (id: string) => void;
}

export function TranscriptEditor({
  segments,
  currentTime,
  statusMessage = "",
  filename,
  exportsDisabled = false,
  settings,
  settingsSummary,
  compactSettings,
  transcriptStartAt,
  onSettingsChange,
  onTranscriptStartAtChange,
  allowEditing,
  timeOffset,
  timeOffsetValid,
  onSeek,
  onUpdate,
  onDelete,
}: TranscriptEditorProps) {
  const [copyError, setCopyError] = useState("");
  const segmentRefs = useRef(new Map<string, HTMLSpanElement>());
  const editDrafts = useRef(new Map<string, string>());
  const activeSegment = segments.find(
    (segment) => currentTime >= segment.start && currentTime < segment.end,
  );
  const paragraphs = useMemo(
    () => groupTranscriptParagraphs(segments, timeOffset),
    [segments, timeOffset],
  );

  useEffect(() => {
    if (!activeSegment) return;
    segmentRefs.current.get(activeSegment.id)?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [activeSegment]);

  async function copySegment(segment: TranscriptSegment) {
    try {
      await navigator.clipboard.writeText(
        `${formatInlineTimestamp(segment.start + timeOffset)}${segment.text ? ` ${segment.text}` : ""}`,
      );
      setCopyError("");
    } catch {
      setCopyError("Clipboard access is unavailable.");
    }
  }

  function commitEdit(id: string) {
    const draft = editDrafts.current.get(id);
    if (draft === undefined) return;
    editDrafts.current.delete(id);
    onUpdate(id, draft.trim());
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4 sm:px-6">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">Transcript</h2>
            <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] tabular-nums text-[var(--muted)]">
              {segments.length} intervals
            </span>
          </div>
          <p className="muted mt-1 text-[11px]">
            Paragraph view · inline timestamps
          </p>
          {statusMessage && (
            <p className="accent-text mt-1 text-[10px]" role="status">
              {statusMessage}
            </p>
          )}
        </div>
        <ExportButtons
          disabled={exportsDisabled}
          filename={filename}
          segments={segments}
          timeOffset={timeOffset}
        />
      </div>

      {copyError && (
        <p className="shrink-0 px-5 pb-2 text-xs text-rose-300" role="alert">
          {copyError}
        </p>
      )}
      <div
        aria-label="Transcript segments"
        className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5"
      >
        {segments.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center px-6 text-center">
            <div className="surface-raised mb-4 flex size-12 items-center justify-center rounded-2xl border border-[var(--border)]">
              <span className="accent-text text-xl">〰</span>
            </div>
            <p className="text-sm font-medium">Your transcript will appear here</p>
            <p className="muted mt-2 max-w-[270px] text-xs leading-relaxed">
              Add an audio file and start a local transcription to see precisely timed words.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {paragraphs.map((paragraph, paragraphIndex) => (
              <p
                className="text-[15px] leading-[1.9] tracking-[0.005em]"
                key={`${paragraph[0]?.id ?? "paragraph"}-${paragraphIndex}`}
              >
                {paragraph.map((segment) => {
                  const active = activeSegment?.id === segment.id;
                  return (
                    <span
                      key={segment.id}
                      ref={(element) => {
                        if (element) segmentRefs.current.set(segment.id, element);
                        else segmentRefs.current.delete(segment.id);
                      }}
                      className={`group/segment relative inline rounded-sm transition-colors ${
                        active ? "bg-[var(--accent)]/10" : ""
                      }`}
                      data-active={active}
                    >
                      <button
                        aria-label={`Seek to ${formatClock(segment.start)}`}
                        className={`font-mono text-[0.85em] tabular-nums ${
                          active
                            ? "accent-text"
                            : "muted hover:text-[var(--foreground)]"
                        }`}
                        onClick={() => onSeek(segment.start)}
                        type="button"
                      >
                        {formatInlineTimestamp(segment.start + timeOffset)}
                      </button>{" "}
                      <span
                        aria-label={`Transcript text for ${formatClock(segment.start)}`}
                        contentEditable={allowEditing}
                        data-segment-text={segment.id}
                        onBlur={() => commitEdit(segment.id)}
                        onInput={(event) => {
                          editDrafts.current.set(
                            segment.id,
                            event.currentTarget.textContent ?? "",
                          );
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") event.preventDefault();
                        }}
                        role={allowEditing ? "textbox" : undefined}
                        suppressContentEditableWarning
                        className={`rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)] ${
                          allowEditing ? "cursor-text" : ""
                        } ${active ? "text-[var(--foreground)]" : ""}`}
                      >
                          {segment.text}
                      </span>
                      <span className="pointer-events-none absolute left-1/2 top-[-1.9rem] z-10 inline-flex -translate-x-1/2 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-1 opacity-0 shadow-lg transition-opacity group-hover/segment:pointer-events-auto group-hover/segment:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100">
                        <button
                          aria-label={`Copy segment at ${formatClock(segment.start)}`}
                          className="muted rounded p-1 hover:text-[var(--foreground)]"
                          disabled={!timeOffsetValid}
                          onClick={() => void copySegment(segment)}
                          type="button"
                        >
                          <Clipboard size={13} />
                        </button>
                        <button
                          aria-label={`Delete segment at ${formatClock(segment.start)}`}
                          className="muted rounded p-1 hover:text-rose-300 disabled:opacity-40"
                          disabled={!allowEditing}
                          onClick={() => onDelete(segment.id)}
                          type="button"
                        >
                          <Trash2 size={13} />
                        </button>
                      </span>{" "}
                    </span>
                  );
                })}
              </p>
            ))}
          </div>
        )}
      </div>
      <div className="shrink-0 border-t border-[var(--border)] px-5 py-3 sm:px-6">
        <p className="muted flex items-center gap-2 text-[10px]">
          <span className="size-1.5 rounded-full bg-[var(--accent)]" />
          Click a timestamp to jump · edits are included in exports
        </p>
      </div>
      <section
        aria-labelledby="transcription-settings-heading"
        className="shrink-0 border-t border-[var(--border)] px-5 py-3 sm:px-6"
      >
        <h3
          className="mb-2 text-xs font-semibold lg:mb-1"
          id="transcription-settings-heading"
        >
          Transcription settings
        </h3>
        {compactSettings ? (
          <p className="muted surface-raised rounded-lg border border-[var(--border)] px-2 py-1 text-[10px]">
            {settingsSummary}
          </p>
        ) : (
          <TranscriptionSettingsPanel
            onChange={onSettingsChange}
            onTranscriptStartAtChange={onTranscriptStartAtChange}
            settings={settings}
            transcriptStartAt={transcriptStartAt}
          />
        )}
      </section>
    </div>
  );
}
