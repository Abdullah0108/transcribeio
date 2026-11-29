import type { TranscriptSegment, WordTimestamp } from "../types/transcription";

function normalizeWord(text: string): string {
  return text
    .toLocaleLowerCase()
    .replace(/[\p{P}\p{S}\s]/gu, "");
}

export function removeOverlappingDuplicateWords(
  words: WordTimestamp[],
): WordTimestamp[] {
  const orderedWords = [...words].sort((left, right) => left.start - right.start);
  const result: WordTimestamp[] = [];
  let previousSpokenWord: WordTimestamp | null = null;

  for (const word of orderedWords) {
    const normalized = normalizeWord(word.text);
    if (!normalized) {
      result.push(word);
      continue;
    }

    const sameWord =
      previousSpokenWord !== null &&
      normalizeWord(previousSpokenWord.text) === normalized;
    const overlapDuration =
      previousSpokenWord === null
        ? 0
        : Math.max(
            0,
            Math.min(word.end, previousSpokenWord.end) -
              Math.max(word.start, previousSpokenWord.start),
          );
    const shorterDuration =
      previousSpokenWord === null
        ? 0
        : Math.min(
            Math.max(0, word.end - word.start),
            Math.max(0, previousSpokenWord.end - previousSpokenWord.start),
          );
    const overlaps =
      shorterDuration > 0 && overlapDuration / shorterDuration > 0.65;
    const sameTimestamp =
      previousSpokenWord !== null &&
      Math.abs(word.start - previousSpokenWord.start) < 0.08 &&
      Math.abs(word.end - previousSpokenWord.end) < 0.12;

    if (sameWord && (overlaps || sameTimestamp)) continue;
    result.push(word);
    previousSpokenWord = word;
  }

  return result;
}

export function buildTranscriptIntervals(
  words: WordTimestamp[],
  duration: number,
  interval = 2,
  includeEmpty = true,
  punctuation = true,
): TranscriptSegment[] {
  if (!Number.isFinite(duration) || duration <= 0) return [];
  if (!Number.isFinite(interval) || interval <= 0) {
    throw new RangeError("The timestamp interval must be greater than zero.");
  }

  const intervalCount = Math.ceil(duration / interval);
  const groupedWords: WordTimestamp[][] = Array.from(
    { length: intervalCount },
    () => [],
  );

  for (const word of words) {
    if (!Number.isFinite(word.start) || !word.text.trim()) continue;
    const start = Math.max(0, Math.min(word.start, duration));
    if (start >= duration) continue;
    const index = Math.min(Math.floor(start / interval), intervalCount - 1);
    groupedWords[index].push(word);
  }

  return groupedWords.flatMap((group, index) => {
    const start = index * interval;
    const end = Math.min(start + interval, duration);
    const recognizedText = group
      .sort((left, right) => left.start - right.start)
      .map((word) => word.text)
      .join("")
      .trim()
      .replace(/\s+/g, " ");
    const text = punctuation
      ? recognizedText
      : recognizedText.replace(/[.,!?;:]/g, "");

    if (!includeEmpty && !text) return [];
    return [{ id: `segment-${index}`, start, end, text }];
  });
}
