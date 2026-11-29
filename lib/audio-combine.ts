export const TRANSCRIPTION_SAMPLE_RATE = 16_000;

export const MAX_COMBINED_SAMPLE_BYTES = 256 * 1024 * 1024;

export interface PreparedAudio {
  samples: Float32Array;
  duration: number;
}

export function concatenatePreparedAudio(
  parts: PreparedAudio[],
): PreparedAudio {
  if (parts.length < 2) {
    throw new Error("Add at least two audio parts before combining them.");
  }

  const totalSamples = parts.reduce((total, part) => total + part.samples.length, 0);
  if (totalSamples * Float32Array.BYTES_PER_ELEMENT > MAX_COMBINED_SAMPLE_BYTES) {
    throw new Error(
      "These audio parts exceed the safe in-browser combine limit. Try fewer or shorter parts.",
    );
  }

  const samples = new Float32Array(totalSamples);
  let offset = 0;
  for (const part of parts) {
    samples.set(part.samples, offset);
    offset += part.samples.length;
  }

  return {
    samples,
    duration: samples.length / TRANSCRIPTION_SAMPLE_RATE,
  };
}
