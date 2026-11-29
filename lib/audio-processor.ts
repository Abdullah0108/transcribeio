import {
  concatenatePreparedAudio,
  MAX_COMBINED_SAMPLE_BYTES,
  TRANSCRIPTION_SAMPLE_RATE,
  type PreparedAudio,
} from "./audio-combine";
import { encodeMonoPcmWav } from "./wav-encoder";

const MAX_DECODE_MEMORY_BYTES = 768 * 1024 * 1024;

export async function prepareAudio(file: File): Promise<PreparedAudio> {
  const AudioContextConstructor =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioContextConstructor || !window.OfflineAudioContext) {
    throw new Error(
      "This browser does not support Web Audio decoding. Try the latest Chrome, Edge, Firefox, or Safari.",
    );
  }

  const context = new AudioContextConstructor();
  try {
    const decoded = await context.decodeAudioData(await file.arrayBuffer());
    if (!Number.isFinite(decoded.duration) || decoded.duration <= 0 || !decoded.length) {
      throw new Error("No audio was found in this file. Try another recording.");
    }

    const estimatedMemory =
      decoded.length * decoded.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
    if (estimatedMemory > MAX_DECODE_MEMORY_BYTES) {
      throw new Error(
        "This recording is too large to decode safely in this browser. Split it into shorter files and try again.",
      );
    }

    const targetLength = Math.ceil(decoded.duration * TRANSCRIPTION_SAMPLE_RATE);
    const offline = new OfflineAudioContext(
      1,
      targetLength,
      TRANSCRIPTION_SAMPLE_RATE,
    );
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const resampled = await offline.startRendering();

    return {
      samples: new Float32Array(resampled.getChannelData(0)),
      duration: resampled.length / TRANSCRIPTION_SAMPLE_RATE,
    };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("No audio")) throw error;
    if (error instanceof Error && error.message.startsWith("This recording")) throw error;
    throw new Error(
      "The browser could not decode this audio. The file may be corrupted or use a codec this browser cannot read.",
    );
  } finally {
    await context.close();
  }
}

export async function combineAudioFiles(
  files: File[],
  onProgress?: (completed: number, total: number) => void,
): Promise<{ file: File; prepared: PreparedAudio }> {
  if (files.length < 2) {
    throw new Error("Add at least two audio parts before combining them.");
  }

  const preparedParts: PreparedAudio[] = [];
  let totalSampleBytes = 0;
  for (const [index, file] of files.entries()) {
    const prepared = await prepareAudio(file);
    totalSampleBytes += prepared.samples.byteLength;
    if (totalSampleBytes > MAX_COMBINED_SAMPLE_BYTES) {
      throw new Error(
        "These audio parts exceed the safe in-browser combine limit. Try fewer or shorter parts.",
      );
    }
    preparedParts.push(prepared);
    onProgress?.(index + 1, files.length);
  }

  const prepared = concatenatePreparedAudio(preparedParts);
  const wav = encodeMonoPcmWav(prepared.samples);
  return {
    file: new File([wav], `combined-${files.length}-parts.wav`, {
      type: "audio/wav",
    }),
    prepared,
  };
}
