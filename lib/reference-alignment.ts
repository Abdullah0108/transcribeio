import type { WordTimestamp } from "../types/transcription";

interface ScriptToken {
  text: string;
  normalized: string;
}

export interface ReferenceAlignment {
  words: WordTimestamp[];
  matchedWords: number;
  totalWords: number;
  untimedWords: number;
}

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
        const wordStart = previous.end + estimatedWordDuration * offset;
        if (wordStart >= duration) break;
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
  const scriptWordIndexes = tokens.flatMap((token, index) =>
    token.normalized ? [index] : [],
  );
  const totalWords = scriptWordIndexes.length;
  if (spoken.length === 0 || totalWords === 0) {
    return { words: [], matchedWords: 0, totalWords, untimedWords: totalWords };
  }

  const scriptWords = scriptWordIndexes.map((index) => tokens[index].normalized);
  const recognized = spoken.map((word) => normalizeWord(word.text));
  const columns = spoken.length + 1;
  const trace = new Uint8Array((scriptWords.length + 1) * columns);
  const SKIP_SCRIPT = 1;
  const SKIP_SPOKEN = 2;
  const MATCH_OR_REPLACE = 3;
  for (let index = 1; index < columns; index += 1) {
    trace[index] = SKIP_SPOKEN;
  }

  let previousCosts = new Uint32Array(columns);
  let currentCosts = new Uint32Array(columns);
  for (let index = 0; index < columns; index += 1) {
    previousCosts[index] = index;
  }

  for (let row = 1; row <= scriptWords.length; row += 1) {
    currentCosts[0] = row;
    trace[row * columns] = SKIP_SCRIPT;
    for (let column = 1; column < columns; column += 1) {
      const sameWord = scriptWords[row - 1] === recognized[column - 1];
      let bestCost = previousCosts[column - 1] + (sameWord ? 0 : 1);
      let direction = MATCH_OR_REPLACE;

      const skipSpokenCost = currentCosts[column - 1] + 1;
      if (skipSpokenCost <= bestCost) {
        bestCost = skipSpokenCost;
        direction = SKIP_SPOKEN;
      }

      const skipScriptCost = previousCosts[column] + 1;
      if (skipScriptCost < bestCost) {
        bestCost = skipScriptCost;
        direction = SKIP_SCRIPT;
      }

      currentCosts[column] = bestCost;
      trace[row * columns + column] = direction;
    }

    [previousCosts, currentCosts] = [currentCosts, previousCosts];
  }

  const times: Array<WordTimestamp | null> = Array(tokens.length).fill(null);
  const matchedSpokenIndexes = new Set<number>();
  let scriptIndex = scriptWords.length;
  let spokenIndex = spoken.length;
  let matchedWords = 0;

  while (scriptIndex > 0 && spokenIndex > 0) {
    const direction = trace[scriptIndex * columns + spokenIndex];
    if (direction === MATCH_OR_REPLACE) {
      const scriptTokenIndex = scriptWordIndexes[scriptIndex - 1];
      const spokenWord = spoken[spokenIndex - 1];
      times[scriptTokenIndex] = spokenWord;
      matchedSpokenIndexes.add(spokenIndex - 1);
      if (scriptWords[scriptIndex - 1] === recognized[spokenIndex - 1]) {
        matchedWords += 1;
      }
      scriptIndex -= 1;
      spokenIndex -= 1;
    } else if (direction === SKIP_SPOKEN) {
      spokenIndex -= 1;
    } else {
      scriptIndex -= 1;
    }
  }

  const lastAlignedScriptEnd = Math.max(
    0,
    ...times.flatMap((time) => (time ? [time.end] : [])),
  );
  fillMissingTimes(times, duration, typicalWordDuration(times));
  const untimedWords = scriptWordIndexes.filter((index) => !times[index]).length;

  const scriptTimedWords = tokens.flatMap((token, index) => {
    const time = times[index];
    if (!time) return [];
    return [{ start: time.start, end: time.end, text: token.text }];
  });
  const trailingSpeech = spoken.filter(
    (word, index) =>
      !matchedSpokenIndexes.has(index) && word.start >= lastAlignedScriptEnd,
  );
  const words = [...scriptTimedWords, ...trailingSpeech].sort(
    (left, right) => left.start - right.start,
  );

  return {
    words,
    matchedWords,
    totalWords,
    untimedWords,
  };
}
