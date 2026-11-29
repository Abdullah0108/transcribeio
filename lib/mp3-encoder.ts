import { Mp3Encoder } from "@breezystack/lamejs";
import { TRANSCRIPTION_SAMPLE_RATE } from "./audio-combine.ts";

const BITRATE_KBPS = 64;
const SAMPLES_PER_CHUNK = 1152 * 8;

export async function encodeMonoMp3(
  samples: Float32Array,
  onProgress?: (progress: number) => void,
): Promise<Uint8Array> {
  if (!samples.length) {
    throw new Error("There is no audio to encode as MP3.");
  }

  const encoder = new Mp3Encoder(1, TRANSCRIPTION_SAMPLE_RATE, BITRATE_KBPS);
  const encodedChunks: Uint8Array[] = [];
  let encodedLength = 0;

  for (let offset = 0; offset < samples.length; offset += SAMPLES_PER_CHUNK) {
    const end = Math.min(offset + SAMPLES_PER_CHUNK, samples.length);
    const pcm = new Int16Array(end - offset);
    for (let index = offset; index < end; index += 1) {
      const sample = Math.max(-1, Math.min(1, samples[index]));
      pcm[index - offset] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }

    const encoded = encoder.encodeBuffer(pcm);
    if (encoded.length) {
      encodedChunks.push(encoded);
      encodedLength += encoded.length;
    }

    onProgress?.(Math.min(99, Math.round((end / samples.length) * 100)));
    if (end < samples.length) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }

  const finalChunk = encoder.flush();
  if (finalChunk.length) {
    encodedChunks.push(finalChunk);
    encodedLength += finalChunk.length;
  }

  if (!encodedLength) {
    throw new Error("The MP3 encoder did not produce any audio data.");
  }

  const output = new Uint8Array(encodedLength);
  let outputOffset = 0;
  for (const chunk of encodedChunks) {
    output.set(chunk, outputOffset);
    outputOffset += chunk.length;
  }
  onProgress?.(100);
  return output;
}
