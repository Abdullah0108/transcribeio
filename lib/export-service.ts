import { formatSubtitleTime } from "./time-formatter.ts";
import { formatInlineTranscript } from "./transcript-format.ts";
import type { TranscriptSegment } from "../types/transcription";

export function exportTxt(
  segments: TranscriptSegment[],
  timeOffset = 0,
): string {
  return formatInlineTranscript(segments, timeOffset);
}

export function exportSrt(
  segments: TranscriptSegment[],
  timeOffset = 0,
): string {
  return segments
    .map(
      (segment, index) =>
        `${index + 1}\n${formatSubtitleTime(segment.start + timeOffset, ",")} --> ${formatSubtitleTime(segment.end + timeOffset, ",")}\n${segment.text}`,
    )
    .join("\n\n");
}

export function exportVtt(
  segments: TranscriptSegment[],
  timeOffset = 0,
): string {
  const body = segments
    .map(
      (segment) =>
        `${formatSubtitleTime(segment.start + timeOffset, ".")} --> ${formatSubtitleTime(segment.end + timeOffset, ".")}\n${segment.text}`,
    )
    .join("\n\n");
  return body ? `WEBVTT\n\n${body}` : "WEBVTT";
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
