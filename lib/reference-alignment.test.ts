import assert from "node:assert/strict";
import test from "node:test";
import { alignReferenceScript } from "./reference-alignment.ts";
import { removeOverlappingDuplicateWords } from "./timestamp-service.ts";

test("uses reference spelling and punctuation while retaining word timestamps", () => {
  const result = alignReferenceScript(
    "Hello, brave world!",
    [
      { start: 0, end: 0.3, text: " hello" },
      { start: 0.4, end: 0.7, text: " brave" },
      { start: 0.8, end: 1.1, text: " world." },
    ],
    2,
  );

  assert.equal(
    result.words.map((word) => word.text).join("").trim(),
    "Hello, brave world!",
  );
  assert.deepEqual(
    result.words.map((word) => word.start),
    [0, 0.4, 0.8],
  );
  assert.equal(result.matchedWords, 3);
  assert.equal(result.totalWords, 3);
});

test("aligns a reference script past repeated ASR words", () => {
  const result = alignReferenceScript(
    "We return to town where the family began.",
    [
      { start: 0, end: 0.2, text: " We" },
      { start: 0.2, end: 0.5, text: " return" },
      { start: 0.5, end: 0.6, text: " to" },
      { start: 0.6, end: 0.8, text: " town" },
      { start: 0.6, end: 0.8, text: " town" },
      { start: 0.8, end: 1, text: " where" },
      { start: 1, end: 1.1, text: " the" },
      { start: 1.1, end: 1.4, text: " family" },
      { start: 1.4, end: 1.7, text: " began." },
    ],
    2,
  );

  assert.equal(
    result.words.map((word) => word.text).join("").trim(),
    "We return to town where the family began.",
  );
  assert.equal(result.words.length, 8);
  assert.equal(result.matchedWords, 8);
});

test("keeps script words aligned after long runs of extra ASR words", () => {
  const result = alignReferenceScript(
    "We begin the final story.",
    [
      { start: 0, end: 0.2, text: " We" },
      { start: 0.3, end: 0.4, text: " uh" },
      { start: 0.4, end: 0.5, text: " and" },
      { start: 0.5, end: 0.6, text: " then" },
      { start: 0.6, end: 0.7, text: " finally" },
      { start: 0.7, end: 0.8, text: " well" },
      { start: 1, end: 1.2, text: " begin" },
      { start: 1.2, end: 1.3, text: " the" },
      { start: 1.4, end: 1.7, text: " final" },
      { start: 1.8, end: 2, text: " story." },
    ],
    3,
  );

  assert.deepEqual(
    result.words.map((word) => word.start),
    [0, 1, 1.2, 1.4, 1.8],
  );
  assert.equal(result.matchedWords, 5);
});

test("retains recognized speech after the reference script ends", () => {
  const result = alignReferenceScript(
    "We are done.",
    [
      { start: 0, end: 0.2, text: " We" },
      { start: 0.3, end: 0.5, text: " are" },
      { start: 0.6, end: 0.9, text: " done." },
      { start: 8, end: 8.2, text: " We" },
      { start: 8.3, end: 8.5, text: " are" },
      { start: 8.6, end: 8.9, text: " done." },
    ],
    10,
  );

  assert.deepEqual(
    result.words.map((word) => word.start),
    [0, 0.3, 0.6, 8, 8.3, 8.6],
  );
  assert.equal(result.matchedWords, 3);
});

test("estimates timestamps only for reference words missing from ASR", () => {
  const result = alignReferenceScript(
    "Hello wonderful world.",
    [
      { start: 0, end: 0.3, text: " Hello" },
      { start: 1, end: 1.3, text: " world." },
    ],
    2,
  );

  assert.equal(result.words[1].text, " wonderful");
  assert.ok(result.words[1].start > 0.3);
  assert.ok(result.words[1].start < 1);
  assert.equal(result.matchedWords, 2);
  assert.equal(result.totalWords, 3);
});

test("does not pile an unspoken script tail onto the final audio second", () => {
  const tail = Array.from({ length: 100 }, (_, index) => `extra${index}`);
  const result = alignReferenceScript(
    `The recording ends here. ${tail.join(" ")}`,
    [
      { start: 0, end: 0.2, text: " The" },
      { start: 0.2, end: 0.45, text: " recording" },
      { start: 0.45, end: 0.6, text: " ends" },
      { start: 0.6, end: 0.75, text: " here." },
    ],
    1,
  );

  assert.ok(result.untimedWords >= 98);
  assert.ok(result.words.length <= 6);
  assert.ok(result.words.every((word) => word.start < 1));
  assert.ok(result.words.every((word) => word.end <= 1));
});

test("deduplicates overlapping ASR words but retains deliberate repetition", () => {
  const words = removeOverlappingDuplicateWords([
    { start: 0, end: 0.2, text: " no" },
    { start: 0.05, end: 0.25, text: " no" },
    { start: 0.3, end: 0.45, text: " no" },
    { start: 0.5, end: 0.7, text: " yes" },
  ]);

  assert.deepEqual(words.map((word) => word.start), [0, 0.3, 0.5]);
});

test("does not produce reference words when ASR found no speech", () => {
  const result = alignReferenceScript("Not spoken.", [], 4);
  assert.deepEqual(result.words, []);
  assert.equal(result.totalWords, 2);
});

test("ignores a script without any words instead of inventing a transcript", () => {
  const result = alignReferenceScript(
    "?!",
    [{ start: 0, end: 0.2, text: " Hello" }],
    1,
  );
  assert.deepEqual(result.words, []);
  assert.equal(result.totalWords, 0);
});
