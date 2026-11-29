import assert from "node:assert/strict";
import test from "node:test";
import { encodeMonoPcmWav } from "./wav-encoder.ts";

test("encodes speech samples as a valid 16 kHz mono PCM WAV", () => {
  const buffer = encodeMonoPcmWav(new Float32Array([0, -1, 0.5, 2]));
  const view = new DataView(buffer);
  const textAt = (offset: number, length: number) =>
    String.fromCharCode(
      ...new Uint8Array(buffer, offset, length),
    );

  assert.equal(textAt(0, 4), "RIFF");
  assert.equal(textAt(8, 4), "WAVE");
  assert.equal(view.getUint16(20, true), 1);
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(24, true), 16_000);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(view.getUint32(40, true), 8);
  assert.deepEqual(
    [0, 1, 2, 3].map((index) => view.getInt16(44 + index * 2, true)),
    [0, -32_768, 16_383, 32_767],
  );
});
