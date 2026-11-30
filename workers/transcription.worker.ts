import {
  env,
  pipeline,
  type AutomaticSpeechRecognitionOutput,
  type ProgressInfo,
} from "@huggingface/transformers";
import { IndexedDbModelCache } from "@/lib/indexeddb-cache";
import { removeOverlappingDuplicateWords } from "@/lib/timestamp-service";
import type {
  ModelChoice,
  WorkerRequest,
  WorkerResponse,
  WordTimestamp,
} from "@/types/transcription";

const SAMPLE_RATE = 16_000;
const CHUNK_SECONDS = 30;
const OVERLAP_SECONDS = 2;
const MODEL_NAMES: Record<ModelChoice, string> = {
  tiny: "Xenova/whisper-tiny.en",
  base: "Xenova/whisper-base.en",
};

type Transcriber = (
  audio: Float32Array,
  options: {
    sampling_rate: number;
    return_timestamps: "word";
  },
) => Promise<AutomaticSpeechRecognitionOutput>;

let cancelled = false;

function post(message: WorkerResponse): void {
  self.postMessage(message);
}

function restartWithWasm(
  audio: ArrayBuffer,
  duration: number,
  model: ModelChoice,
  chunkStart: number,
  words: WordTimestamp[],
): void {
  self.postMessage(
    {
      type: "WASM_FALLBACK",
      audio,
      duration,
      model,
      chunkStart,
      words,
    } satisfies WorkerResponse,
    { transfer: [audio] },
  );
}

function modelProgress(info: ProgressInfo): void {
  if (info.status === "progress_total") {
    post({
      type: "MODEL_PROGRESS",
      progress: info.progress,
      message: "Downloading model files",
    });
  } else if (info.status === "initiate" || info.status === "download") {
    post({
      type: "MODEL_PROGRESS",
      progress: null,
      file: info.file,
      message: "Preparing model files",
    });
  }
}

function configureLocalCache(): void {
  env.allowRemoteModels = true;
  env.allowLocalModels = false;
  env.useFS = false;
  env.useFSCache = false;
  env.useBrowserCache = false;
  env.useCustomCache = true;
  env.customCache = new IndexedDbModelCache();
  env.useWasmCache = true;
  env.cacheKey = "voicescript-transformers";
}

async function loadTranscriber(
  model: ModelChoice,
  device: "webgpu" | "wasm",
): Promise<Transcriber> {
  const wasmBackend = env.backends.onnx.wasm;
  if (device === "wasm" && wasmBackend) {
    wasmBackend.numThreads = Math.max(
      1,
      Math.min(4, (navigator.hardwareConcurrency ?? 2) - 1),
    );
  }
  const loaded = await pipeline("automatic-speech-recognition", MODEL_NAMES[model], {
    device,
    dtype: device === "webgpu" ? "fp16" : "q8",
    progress_callback: modelProgress,
  });
  return loaded as Transcriber;
}

function extractWords(
  output: AutomaticSpeechRecognitionOutput,
  offset: number,
  duration: number,
): WordTimestamp[] {
  if (!output.chunks?.length) {
    throw new Error(
      "Whisper did not return word-level timestamps for this audio. Try the other model or a shorter recording.",
    );
  }

  return output.chunks.flatMap((chunk) => {
    const [localStart, localEnd] = chunk.timestamp;
    if (
      !Number.isFinite(localStart) ||
      !Number.isFinite(localEnd) ||
      !chunk.text.trim()
    ) {
      return [];
    }
    const start = Math.max(0, Math.min(offset + localStart, duration));
    const end = Math.max(start, Math.min(offset + localEnd, duration));
    return [{ start, end, text: chunk.text }];
  });
}

function isDuplicateWord(
  word: WordTimestamp,
  earlierWords: WordTimestamp[],
  overlapStart: number,
): boolean {
  if (word.start >= overlapStart) return false;
  const normalized = word.text.trim().toLowerCase();
  for (let index = earlierWords.length - 1; index >= 0; index -= 1) {
    const earlier = earlierWords[index];
    if (earlier.start < word.start - 0.2) break;
    if (
      earlier.text.trim().toLowerCase() === normalized &&
      Math.abs(earlier.end - word.end) < 0.2
    ) {
      return true;
    }
  }
  return false;
}

async function transcribe(
  audio: Float32Array,
  audioBuffer: ArrayBuffer,
  duration: number,
  model: ModelChoice,
  forceWasm: boolean,
  resume?: { chunkStart: number; words: WordTimestamp[] },
): Promise<void> {
  configureLocalCache();
  let transcriber: Transcriber | null = null;
  let device: "webgpu" | "wasm" = "wasm";

  const gpuNavigator = navigator as Navigator & {
    gpu?: { requestAdapter: () => Promise<object | null> };
  };
  const useWebGpu = model === "tiny" && !forceWasm;
  if (useWebGpu && gpuNavigator.gpu) {
    let adapter: object | null = null;
    try {
      post({ type: "STATUS", message: "Checking WebGPU support" });
      adapter = await gpuNavigator.gpu.requestAdapter();
    } catch {
      post({
        type: "STATUS",
        message: "WebGPU is unavailable here. Switching to the WASM engine.",
      });
    }

    if (adapter) {
      post({ type: "STATUS", message: "Loading Whisper with WebGPU" });
      try {
        transcriber = await loadTranscriber(model, "webgpu");
        device = "webgpu";
      } catch {
        if (cancelled) {
          post({ type: "CANCELLED", words: resume?.words ?? [] });
          return;
        }
        post({
          type: "STATUS",
          message: "WebGPU could not start. Restarting with the WASM engine.",
        });
        restartWithWasm(
          audioBuffer,
          duration,
          model,
          resume?.chunkStart ?? 0,
          resume?.words ?? [],
        );
        return;
      }
    }
  }

  if (!transcriber) {
    post({
      type: "STATUS",
      message:
        model === "base"
          ? "Whisper Base is using WASM to avoid WebGPU runtime errors"
          : "Loading Whisper with the WASM engine",
    });
    transcriber = await loadTranscriber(model, "wasm");
    device = "wasm";
  }
  post({ type: "DEVICE", device });

  const words: WordTimestamp[] = resume?.words ?? [];
  let chunkStart = resume?.chunkStart ?? 0;

  while (chunkStart < duration && !cancelled) {
    const chunkEnd = Math.min(chunkStart + CHUNK_SECONDS, duration);
    const firstSample = Math.floor(chunkStart * SAMPLE_RATE);
    const lastSample = Math.min(audio.length, Math.ceil(chunkEnd * SAMPLE_RATE));
    const audioChunk = audio.subarray(firstSample, lastSample);
    if (audioChunk.length === 0) break;

    let output: AutomaticSpeechRecognitionOutput;
    try {
      output = await transcriber(audioChunk, {
        sampling_rate: SAMPLE_RATE,
        return_timestamps: "word",
      });
    } catch (error) {
      if (device !== "webgpu" || cancelled) {
        if (cancelled) break;
        throw error;
      }
      post({
        type: "STATUS",
        message: "WebGPU failed. Restarting this chunk with the WASM engine.",
      });
      restartWithWasm(audioBuffer, duration, model, chunkStart, words);
      return;
    }

    const chunkWords = extractWords(output, chunkStart, duration);
    words.push(
      ...chunkWords.filter(
        (word) =>
          !isDuplicateWord(word, words, chunkStart + OVERLAP_SECONDS),
      ),
    );
    words.sort((left, right) => left.start - right.start);
    post({
      type: "TRANSCRIPTION_PROGRESS",
      progress: Math.min(100, Math.round((chunkEnd / duration) * 100)),
    });
    if (chunkEnd >= duration) break;
    chunkStart = chunkEnd - OVERLAP_SECONDS;
  }

  const finalWords = removeOverlappingDuplicateWords(words);
  if (cancelled) {
    post({ type: "CANCELLED", words: finalWords });
  } else {
    post({ type: "COMPLETE", words: finalWords });
  }
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.type === "CANCEL") {
    cancelled = true;
    return;
  }

  cancelled = false;
  post({ type: "STATUS", message: "Starting local transcription" });
  void transcribe(
    new Float32Array(request.audio),
    request.audio,
    request.duration,
    request.model,
    request.device === "wasm",
    request.resume,
  ).catch((error: unknown) => {
    const message =
      error instanceof Error ? error.message : "The transcription worker failed.";
    post({ type: "ERROR", message });
  });
};
