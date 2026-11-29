import assert from "node:assert/strict";
import test from "node:test";
import { concatenatePreparedAudio } from "./audio-combine.ts";

test("concatenates prepared parts in their supplied order", () => {
  const combined = concatenatePreparedAudio([
    { samples: new Float32Array([0.1, 0.2]), duration: 10 },
    { samples: new Float32Array([-0.1, -0.2, 0.3]), duration: 20 },
  ]);

  assert.deepEqual(
    combined.samples,
    new Float32Array([0.1, 0.2, -0.1, -0.2, 0.3]),
  );
  assert.equal(combined.duration, 5 / 16_000);
});

test("requires multiple parts before combining", () => {
  assert.throws(
    () => concatenatePreparedAudio([{ samples: new Float32Array([0]), duration: 0 }]),
    /at least two audio parts/u,
  );
});
