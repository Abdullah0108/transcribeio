"use client";

import { Cpu, Gauge, Sparkles } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { parseTimestampOffset } from "@/lib/time-formatter";
import type { TranscriptionSettings } from "@/types/transcription";

interface TranscriptionSettingsProps {
  settings: TranscriptionSettings;
  transcriptStartAt: string;
  disabled?: boolean;
  onChange: (settings: TranscriptionSettings) => void;
  onTranscriptStartAtChange: (value: string) => void;
}

const selectClass =
  "surface-raised mt-2 h-10 w-full rounded-lg border border-[var(--border)] px-3 text-sm text-[var(--foreground)] outline-none lg:mt-2 lg:h-8 lg:px-2 lg:text-xs";

export function TranscriptionSettingsPanel({
  settings,
  transcriptStartAt,
  disabled = false,
  onChange,
  onTranscriptStartAtChange,
}: TranscriptionSettingsProps) {
  const isValidStartTime = parseTimestampOffset(transcriptStartAt) !== null;

  function change<K extends keyof TranscriptionSettings>(
    key: K,
    value: TranscriptionSettings[K],
  ) {
    onChange({ ...settings, [key]: value });
  }

  return (
    <div className={disabled ? "pointer-events-none opacity-60" : ""}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-3">
        <label className="text-xs font-medium">
          <span className="flex items-center gap-1.5">
            <Cpu className="muted" size={14} /> Whisper model
          </span>
          <select
            className={selectClass}
            disabled={disabled}
            onChange={(event) => change("model", event.currentTarget.value as "tiny" | "base")}
            value={settings.model}
          >
            <option value="tiny">Whisper Tiny · faster</option>
            <option value="base">Whisper Base · more accurate</option>
          </select>
        </label>
        <label className="text-xs font-medium">
          <span className="flex items-center gap-1.5">
            <Gauge className="muted" size={14} /> Interval
          </span>
          <select
            className={selectClass}
            disabled={disabled}
            onChange={(event) => change("interval", Number(event.currentTarget.value))}
            value={settings.interval}
          >
            {[1, 2, 3, 5, 10].map((interval) => (
              <option key={interval} value={interval}>
                Every {interval} seconds
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium sm:col-span-2 lg:col-span-1">
          <span className="flex items-center gap-1.5">
            Transcript starts at
          </span>
          <input
            aria-describedby="transcript-start-help"
            aria-invalid={!isValidStartTime}
            autoComplete="off"
            className={`${selectClass} ${isValidStartTime ? "" : "border-rose-400"}`}
            disabled={disabled}
            inputMode="numeric"
            onChange={(event) =>
              onTranscriptStartAtChange(event.currentTarget.value)
            }
            placeholder="0:00"
            type="text"
            value={transcriptStartAt}
          />
          <span className="muted mt-1 block text-[10px] lg:hidden" id="transcript-start-help">
            Enter mm:ss or hh:mm:ss. This shifts transcript and export times, not audio playback.
          </span>
          {!isValidStartTime && (
            <span className="mt-1 block text-[10px] text-rose-300" role="alert">
              Use a time such as 2:22 or 0:02:22.
            </span>
          )}
        </label>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:mt-3 lg:gap-3">
        <Switch
          checked={settings.includeEmpty}
          compactDescription
          compactLabel
          description="Keep silence visible on the audio timeline"
          disabled={disabled}
          label="Include empty intervals"
          onChange={(event) => change("includeEmpty", event.currentTarget.checked)}
        />
        <Switch
          checked={settings.punctuation}
          compactDescription
          compactLabel
          description="Keep Whisper's recognized punctuation"
          disabled={disabled}
          label="Automatic punctuation"
          onChange={(event) => change("punctuation", event.currentTarget.checked)}
        />
        <Switch
          checked={settings.allowEditing}
          compactDescription
          compactLabel
          description="Allow edits and removing transcript entries"
          disabled={disabled}
          label="Transcript editing"
          onChange={(event) => change("allowEditing", event.currentTarget.checked)}
        />
      </div>
      <p className="muted mt-4 flex items-start gap-2 text-[11px] leading-relaxed lg:hidden">
        <Sparkles className="mt-0.5 shrink-0" size={13} />
        English transcription with word-level timestamps. The default 2-second
        interval follows each word&apos;s audio start time.
      </p>
    </div>
  );
}
