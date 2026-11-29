import type { WordTimestamp } from "../types/transcription";

interface ScriptToken {
  text: string;
  normalized: string;
}

export interface ReferenceAlignment {
  words: WordTimestamp[];
  matchedWords: number;
  totalWords: number;
}

const LOOKAHEAD = 3;

function normalizeWord(text: string): string {
  return text
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]/gu, "");
}

function tokenizeScript(script: string): ScriptToken[] {
  const trimmedScript = script.trim();
  const matches = [...trimmedScript.matchAll(/\S+/gu)];
  let previousEnd = 0;

  return matches.map((match) => {
    const word = match[0];
    const start = match.index ?? 0;
    const end = start + word.length;
    const token = {
      text: trimmedScript.slice(previousEnd, end),
      normalized: normalizeWord(word),
    };
    previousEnd = end;
    return token;
  });
}

function findAhead(
  target: string,
  words: string[],
  start: number,
): number {
  if (!target) return -1;
  for (let offset = 1; offset <= LOOKAHEAD; offset += 1) {
    if (words[start + offset] === target) return offset;
  }
  return -1;
}

function typicalWordDuration(words: Array<WordTimestamp | null>): number {
  const durations = words
    .filter((word): word is WordTimestamp => word !== null)
    .map((word) => Math.max(0, word.end - word.start))
    .filter((duration) => duration > 0)
    .slice(-5);
  if (durations.length === 0) return 0.25;
  return durations.reduce((sum, duration) => sum + duration, 0) / durations.length;
}

function fillMissingTimes(
  times: Array<WordTimestamp | null>,
  duration: number,
  estimatedWordDuration: number,
): void {
  let index = 0;
  while (index < times.length) {
    if (times[index]) {
      index += 1;
      continue;
    }

    const start = index;
    while (index < times.length && !times[index]) index += 1;
    const count = index - start;
    const previous = start > 0 ? times[start - 1] : null;
    const next = index < times.length ? times[index] : null;

    if (previous && next) {
      const gapStart = previous.end;
      const gapEnd = Math.max(gapStart, next.start);
      const step = (gapEnd - gapStart) / (count + 1);
      for (let offset = 0; offset < count; offset += 1) {
        const wordStart = gapStart + step * (offset + 1);
        times[start + offset] = {
          start: wordStart,
          end: Math.min(gapEnd, wordStart + step * 0.8),
          text: "",
        };
      }
    } else if (next) {
      const wordStart = Math.max(
        0,
        next.start - estimatedWordDuration * count,
      );
      const actualStep = (next.start - wordStart) / count;
      for (let offset = 0; offset < count; offset += 1) {
        const wordStartAt = wordStart + actualStep * offset;
        times[start + offset] = {
          start: wordStartAt,
          end: wordStartAt + actualStep,
          text: "",
        };
      }
    } else if (previous) {
      for (let offset = 0; offset < count; offset += 1) {
        const wordStart = Math.min(
          duration,
          previous.end + estimatedWordDuration * offset,
        );
        times[start + offset] = {
          start: wordStart,
          end: Math.min(duration, wordStart + estimatedWordDuration),
          text: "",
        };
      }
    }
  }
}

export function alignReferenceScript(
  script: string,
  recognizedWords: WordTimestamp[],
  duration: number,
): ReferenceAlignment {
  const tokens = tokenizeScript(script);
  const spoken = [...recognizedWords].sort((left, right) => left.start - right.start);
  const totalWords = tokens.filter((token) => token.normalized).length;
  if (spoken.length === 0 || totalWords === 0) {
    return { words: [], matchedWords: 0, totalWords };
  }

  const scriptWords = tokens.map((token) => token.normalized);
  const recognized = spoken.map((word) => normalizeWord(word.text));
  const times: Array<WordTimestamp | null> = Array(tokens.length).fill(null);
  let scriptIndex = 0;
  let spokenIndex = 0;
  let matchedWords = 0;

  while (scriptIndex < tokens.length && spokenIndex < spoken.length) {
    const scriptWord = scriptWords[scriptIndex];
    const spokenWord = recognized[spokenIndex];

    if (!scriptWord) {
      scriptIndex += 1;
      continue;
    }
    if (!spokenWord) {
      spokenIndex += 1;
      continue;
    }
    if (scriptWord === spokenWord) {
      times[scriptIndex] = spoken[spokenIndex];
      matchedWords += 1;
      scriptIndex += 1;
      spokenIndex += 1;
      continue;
    }

    const extraSpeechOffset = findAhead(
      scriptWord,
      recognized,
      spokenIndex,
    );
    const missingSpeechOffset = findAhead(
      spokenWord,
      scriptWords,
      scriptIndex,
    );

    if (
      extraSpeechOffset !== -1 &&
      (missingSpeechOffset === -1 ||
        extraSpeechOffset <= missingSpeechOffset)
    ) {
      spokenIndex += extraSpeechOffset;
      continue;
    }
    if (missingSpeechOffset !== -1) {
      scriptIndex += missingSpeechOffset;
      continue;
    }

    times[scriptIndex] = spoken[spokenIndex];
    scriptIndex += 1;
    spokenIndex += 1;
  }

  fillMissingTimes(times, duration, typicalWordDuration(times));

  const words = tokens.flatMap((token, index) => {
    const time = times[index];
    if (!time) return [];
    return [{ start: time.start, end: time.end, text: token.text }];
  });

  return {
    words,
    matchedWords,
    totalWords,
  };
}
