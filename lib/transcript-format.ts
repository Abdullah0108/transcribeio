import type { TranscriptSegment } from "../types/transcription";

const PARAGRAPH_DURATION_SECONDS = 30;

export function groupTranscriptParagraphs(
  segments: TranscriptSegment[],
  timeOffset = 0,
): TranscriptSegment[][] {
  const paragraphs: TranscriptSegment[][] = [];
  let currentGroup = -1;

  for (const segment of [...segments].sort((left, right) => left.start - right.start)) {
    const group = Math.floor(
      (segment.start + timeOffset) / PARAGRAPH_DURATION_SECONDS,
    );
    if (group !== currentGroup) {
      paragraphs.push([]);
      currentGroup = group;
    }
    paragraphs[paragraphs.length - 1].push(segment);
  }

  return paragraphs;
}

export function formatInlineTimestamp(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;
  return `(${minutes}:${String(remainder).padStart(2, "0")})`;
}

export function formatInlineTranscript(
  segments: TranscriptSegment[],
  timeOffset = 0,
): string {
  return groupTranscriptParagraphs(segments, timeOffset)
    .map((paragraph) =>
      paragraph
        .map(
          (segment) =>
            `${formatInlineTimestamp(segment.start + timeOffset)}${segment.text ? ` ${segment.text.trim()}` : ""}`,
        )
        .join(" "),
    )
    .join("\n\n");
}
