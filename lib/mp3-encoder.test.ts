import assert from "node:assert/strict";
import test from "node:test";
import { encodeMonoMp3 } from "./mp3-encoder.ts";

test("encodes mono audio into MP3 frames and reports completion", async () => {
  const samples = Float32Array.from({ length: 16_000 }, (_, index) =>
    Math.sin((2 * Math.PI * 440 * index) / 16_000) * 0.2,
  );
  const progress: number[] = [];

  const mp3 = await encodeMonoMp3(samples, (value) => progress.push(value));

  assert.ok(mp3.length > 100);
  assert.ok(
    Array.from(mp3.subarray(0, 256)).some(
      (byte, index, prefix) =>
        byte === 0xff && ((prefix[index + 1] ?? 0) & 0xe0) === 0xe0,
    ),
  );
  assert.equal(progress.at(-1), 100);
});
