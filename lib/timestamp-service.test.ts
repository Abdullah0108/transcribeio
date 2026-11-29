import assert from "node:assert/strict";
import test from "node:test";
import { exportSrt, exportTxt, exportVtt } from "./export-service.ts";
import { formatInlineTranscript } from "./transcript-format.ts";
import {
  buildTranscriptIntervals,
  removeOverlappingDuplicateWords,
} from "./timestamp-service.ts";

test("builds consecutive two-second intervals and assigns boundary words once", () => {
  const intervals = buildTranscriptIntervals(
    [
      { start: 1.8, end: 2.2, text: " crossing" },
      { start: 2.2, end: 2.5, text: " boundary." },
    ],
    10,
  );

  assert.deepEqual(
    intervals.map(({ start, end }) => [start, end]),
    [
      [0, 2],
      [2, 4],
      [4, 6],
      [6, 8],
      [8, 10],
    ],
  );
  assert.equal(intervals[0].text, "crossing");
  assert.equal(intervals[1].text, "boundary.");
  assert.equal(intervals.filter(({ text }) => text.includes("crossing")).length, 1);
});

test("keeps silence intervals and short final intervals, or omits empty intervals", () => {
  const words = [{ start: 2.1, end: 2.4, text: " Hello!" }];
  const complete = buildTranscriptIntervals(words, 5.25);
  assert.deepEqual(
    complete.map(({ start, end, text }) => [start, end, text]),
    [
      [0, 2, ""],
      [2, 4, "Hello!"],
      [4, 5.25, ""],
    ],
  );
  assert.deepEqual(
    buildTranscriptIntervals(words, 5.25, 2, false).map(({ text }) => text),
    ["Hello!"],
  );
});

test("exports edited segment text with valid subtitle precision", () => {
  const segments = [
    { id: "a", start: 0, end: 2, text: "Edited line." },
    { id: "b", start: 2, end: 2.25, text: "Short tail." },
  ];

  assert.equal(
    exportTxt(segments),
    "(0:00) Edited line. (0:02) Short tail.",
  );
  assert.equal(
    exportSrt(segments),
    "1\n00:00:00,000 --> 00:00:02,000\nEdited line.\n\n2\n00:00:02,000 --> 00:00:02,250\nShort tail.",
  );
  assert.equal(
    exportVtt(segments),
    "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nEdited line.\n\n00:00:02.000 --> 00:00:02.250\nShort tail.",
  );
});

test("applies a clip start offset to inline, SRT, and VTT timestamps", () => {
  const segments = [
    { id: "a", start: 0, end: 2, text: "First part." },
    { id: "b", start: 2, end: 4, text: "Next interval." },
  ];

  assert.equal(
    exportTxt(segments, 142),
    "(2:22) First part. (2:24) Next interval.",
  );
  assert.equal(
    exportSrt(segments, 142),
    "1\n00:02:22,000 --> 00:02:24,000\nFirst part.\n\n2\n00:02:24,000 --> 00:02:26,000\nNext interval.",
  );
  assert.equal(
    exportVtt(segments, 142),
    "WEBVTT\n\n00:02:22.000 --> 00:02:24.000\nFirst part.\n\n00:02:24.000 --> 00:02:26.000\nNext interval.",
  );
});

test("formats inline parenthesized timestamps and starts new transcript paragraphs", () => {
  assert.equal(
    formatInlineTranscript([
      { id: "a", start: 0, end: 2, text: "First sentence." },
      { id: "b", start: 2, end: 4, text: "Second sentence." },
      { id: "c", start: 30, end: 32, text: "Next paragraph." },
    ]),
    "(0:00) First sentence. (0:02) Second sentence.\n\n(0:30) Next paragraph.",
  );
});

test("parses minute-second and hour-minute-second transcript offsets", async () => {
  const { parseTimestampOffset } = await import("./time-formatter.ts");
  assert.equal(parseTimestampOffset("2:22"), 142);
  assert.equal(parseTimestampOffset("0:02:22"), 142);
  assert.equal(parseTimestampOffset("1:00:00"), 3600);
  assert.equal(parseTimestampOffset("2:60"), null);
  assert.equal(parseTimestampOffset("-1:00"), null);
});

test("removes near-identical duplicate timings without deleting close repetitions", () => {
  const words = removeOverlappingDuplicateWords([
    { start: 0, end: 0.2, text: " no" },
    { start: 0.02, end: 0.21, text: " no" },
    { start: 0.18, end: 0.38, text: " no" },
  ]);
  assert.deepEqual(words.map((word) => word.start), [0, 0.18]);
});
