export type ModelChoice = "tiny" | "base";

export interface WordTimestamp {
  start: number;
  end: number;
  text: string;
}

export interface TranscriptSegment {
  id: string;
  start: number;
  end: number;
  text: string;
}

export type WorkerRequest =
  | {
      type: "START";
      audio: ArrayBuffer;
      duration: number;
      model: ModelChoice;
      device?: "wasm";
      resume?: {
        chunkStart: number;
        words: WordTimestamp[];
      };
    }
  | { type: "CANCEL" };

export type WorkerResponse =
  | { type: "STATUS"; message: string }
  | {
      type: "MODEL_PROGRESS";
      progress: number | null;
      file?: string;
      message: string;
    }
  | { type: "TRANSCRIPTION_PROGRESS"; progress: number }
  | { type: "DEVICE"; device: "webgpu" | "wasm" }
  | {
      type: "WASM_FALLBACK";
      audio: ArrayBuffer;
      duration: number;
      model: ModelChoice;
      chunkStart: number;
      words: WordTimestamp[];
    }
  | { type: "COMPLETE"; words: WordTimestamp[] }
  | { type: "CANCELLED"; words: WordTimestamp[] }
  | { type: "ERROR"; message: string };

export type TranscriptionStage =
  | "idle"
  | "preparing"
  | "loading"
  | "transcribing"
  | "complete"
  | "cancelled"
  | "error";

export interface TranscriptionProgress {
  stage: TranscriptionStage;
  progress: number;
  modelProgress: number | null;
  message: string;
  device: "webgpu" | "wasm" | null;
}

export interface TranscriptionSettings {
  interval: number;
  includeEmpty: boolean;
  punctuation: boolean;
  allowEditing: boolean;
  model: ModelChoice;
}
