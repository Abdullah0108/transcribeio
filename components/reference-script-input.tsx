"use client";

import { useRef, useState } from "react";
import { Clipboard, FileText, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

interface ReferenceScriptInputProps {
  enabled: boolean;
  script: string;
  disabled?: boolean;
  onEnabledChange: (enabled: boolean) => void;
  onScriptChange: (script: string) => void;
}

export function ReferenceScriptInput({
  enabled,
  script,
  disabled = false,
  onEnabledChange,
  onScriptChange,
}: ReferenceScriptInputProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [fileError, setFileError] = useState("");
  const wordCount = script.trim().split(/\s+/u).filter(Boolean).length;

  function insertText(text: string) {
    const textarea = textareaRef.current;
    if (!textarea) {
      onScriptChange(text);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const nextScript =
      textarea.value.slice(0, start) + text + textarea.value.slice(end);
    onScriptChange(nextScript);
    setFileError("");
    window.requestAnimationFrame(() => {
      textarea.focus();
      const cursor = start + text.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  }

  async function pasteFromClipboard() {
    if (!navigator.clipboard?.readText) {
      setFileError(
        "Clipboard access is unavailable. Use Cmd+V/Ctrl+V in the text box or upload a .txt file.",
      );
      return;
    }

    try {
      const text = await navigator.clipboard.readText();
      if (!text) {
        setFileError("The clipboard does not contain any text.");
        return;
      }
      insertText(text);
    } catch {
      setFileError(
        "Clipboard permission was denied. Use Cmd+V/Ctrl+V in the text box or upload a .txt file.",
      );
    }
  }

  async function loadScript(file?: File) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".txt") && file.type !== "text/plain") {
      setFileError("Choose a plain-text .txt script.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFileError("Script files must be smaller than 2 MB.");
      return;
    }

    try {
      const text = await file.text();
      if (!text.trim()) {
        setFileError("The selected script is empty.");
        return;
      }
      onScriptChange(text);
      setFileError("");
    } catch {
      setFileError("Could not read that script file. Try pasting the text instead.");
    }
  }

  return (
    <div
      className={`mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3 lg:mt-2 lg:p-1.5 ${
        enabled ? "lg:flex lg:min-h-0 lg:flex-1 lg:flex-col" : ""
      }`}
    >
      <Switch
        checked={enabled}
        compactLabel
        description="Use supplied wording and align it to the audio"
        disabled={disabled}
        label="Use a reference script"
        onChange={(event) => onEnabledChange(event.currentTarget.checked)}
      />
      {enabled && (
        <div className="mt-3 space-y-3 lg:mt-3 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
          <label className="sr-only" htmlFor="reference-script">
            Reference script text
          </label>
          <textarea
            aria-describedby="reference-script-help"
            className="surface w-full resize-y rounded-lg border border-[var(--border)] px-3 py-2 text-[11px] leading-relaxed outline-none placeholder:text-[var(--muted)] disabled:opacity-60 lg:min-h-0 lg:flex-1 lg:resize-none lg:overflow-y-auto lg:px-2 lg:py-1"
            disabled={disabled}
            id="reference-script"
            onPaste={(event) => {
              const text = event.clipboardData.getData("text/plain");
              if (!text) return;
              event.preventDefault();
              insertText(text);
            }}
            onChange={(event) => {
              onScriptChange(event.currentTarget.value);
              setFileError("");
            }}
            placeholder="Paste the words spoken in the audio..."
            ref={textareaRef}
            rows={2}
            value={script}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 lg:gap-1">
            <input
              ref={fileInputRef}
              accept=".txt,text/plain"
              className="sr-only"
              disabled={disabled}
              onChange={(event) => {
                void loadScript(event.currentTarget.files?.[0]);
                event.currentTarget.value = "";
              }}
              type="file"
            />
            <div className="flex flex-wrap gap-2">
              <Button
                className="lg:h-7"
                disabled={disabled}
                onClick={() => void pasteFromClipboard()}
                size="sm"
                type="button"
                variant="secondary"
              >
                <Clipboard size={13} />
                Paste
              </Button>
              <Button
                className="lg:h-7"
                disabled={disabled}
                onClick={() => fileInputRef.current?.click()}
                size="sm"
                type="button"
                variant="secondary"
              >
                <Upload size={13} />
                Upload .txt
              </Button>
            </div>
            <span className="muted text-[10px] lg:hidden">
              <FileText className="mr-1 inline" size={12} />
              {wordCount} words
            </span>
          </div>
          <p className="muted text-[10px] leading-relaxed lg:hidden" id="reference-script-help">
            Script spelling and punctuation are kept exactly. Whisper supplies
            word timings; unmatched words receive estimated positions and should
            be reviewed.
          </p>
          {!/[\p{L}\p{M}\p{N}]/u.test(script) && (
            <p className="muted text-[10px] lg:hidden">
              Add at least one word to enable transcription in this mode.
            </p>
          )}
          {fileError && (
            <p className="text-[11px] text-rose-300" role="alert">
              {fileError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
