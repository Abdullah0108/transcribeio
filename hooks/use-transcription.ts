"use client";

import { useCallback, useRef, useState } from "react";
import { prepareAudio } from "@/lib/audio-processor";
import type { PreparedAudio } from "@/lib/audio-combine";
import { alignReferenceScript } from "@/lib/reference-alignment";
import { buildTranscriptIntervals } from "@/lib/timestamp-service";
import type {
  ModelChoice,
  TranscriptSegment,
  TranscriptionProgress,
  TranscriptionSettings,
  WorkerRequest,
  WorkerResponse,
} from "@/types/transcription";

const INITIAL_PROGRESS: TranscriptionProgress = {
  stage: "idle",
  progress: 0,
  modelProgress: null,
  message: "",
  device: null,
};

function messageFromError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Something went wrong while preparing this recording.";
}

export function useTranscription() {
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [progress, setProgress] =
    useState<TranscriptionProgress>(INITIAL_PROGRESS);
  const [error, setError] = useState("");
  const workerRef = useRef<Worker | null>(null);
  const settleRef = useRef<(() => void) | null>(null);
  const cancelRequestedRef = useRef(false);
  const busyRef = useRef(false);
  const runIdRef = useRef(0);

  const start = useCallback(
    async (
      file: File,
      model: ModelChoice,
      settings: TranscriptionSettings,
      referenceScript = "",
      preparedAudio?: PreparedAudio,
    ) => {
      if (busyRef.current) return;
      busyRef.current = true;
      cancelRequestedRef.current = false;
      const runId = ++runIdRef.current;
      setError("");
      setSegments([]);
      setProgress({
        ...INITIAL_PROGRESS,
        stage: "preparing",
        message: "Decoding audio in this browser",
      });

      try {
        const prepared =
          preparedAudio?.samples.length
            ? preparedAudio
            : await prepareAudio(file);
        if (runId !== runIdRef.current) return;
        if (cancelRequestedRef.current) {
          setProgress({ ...INITIAL_PROGRESS, stage: "cancelled", message: "Cancelled" });
          return;
        }

        setProgress({
          stage: "loading",
          progress: 0,
          modelProgress: null,
          message: "Starting local Whisper",
          device: null,
        });

        await new Promise<void>((resolve, reject) => {
          let settled = false;
          let worker: Worker;
          const finish = () => {
            if (settled) return;
            settled = true;
            settleRef.current = null;
            resolve();
          };
          settleRef.current = finish;

          const createWorker = () =>
            new Worker(
              new URL("../workers/transcription.worker.ts", import.meta.url),
              { type: "module", name: "transcribeio-transcription" },
            );
          const attachWorker = (activeWorker: Worker) => {
            activeWorker.onmessage = (event: MessageEvent<WorkerResponse>) => {
              if (activeWorker !== worker) return;
              if (runId !== runIdRef.current) {
                finish();
                return;
              }

              const message = event.data;
              if (message.type === "STATUS") {
                setProgress((current) => ({
                  ...current,
                  stage: "loading",
                  message: message.message,
                }));
              } else if (message.type === "MODEL_PROGRESS") {
                setProgress((current) => ({
                  ...current,
                  stage: "loading",
                  modelProgress: message.progress,
                  message: message.message,
                }));
              } else if (message.type === "TRANSCRIPTION_PROGRESS") {
                setProgress((current) => ({
                  ...current,
                  stage: "transcribing",
                  progress: message.progress,
                  message: "Transcribing audio locally",
                }));
              } else if (message.type === "DEVICE") {
                setProgress((current) => ({ ...current, device: message.device }));
              } else if (message.type === "WASM_FALLBACK") {
                setProgress((current) => ({
                  ...current,
                  stage: "loading",
                  modelProgress: null,
                  device: null,
                  message: "Restarting transcription with the WASM engine",
                }));
                activeWorker.terminate();
                worker = createWorker();
                workerRef.current = worker;
                attachWorker(worker);
                const fallbackRequest: WorkerRequest = {
                  type: "START",
                  audio: message.audio,
                  duration: message.duration,
                  model: message.model,
                  device: "wasm",
                  resume: {
                    chunkStart: message.chunkStart,
                    words: message.words,
                  },
                };
                worker.postMessage(fallbackRequest, [message.audio]);
                if (cancelRequestedRef.current) {
                  worker.postMessage({ type: "CANCEL" } satisfies WorkerRequest);
                }
              } else if (message.type === "COMPLETE" || message.type === "CANCELLED") {
                const recognizedWords = message.words;
                const alignment = referenceScript.trim()
                  ? alignReferenceScript(
                      referenceScript,
                      recognizedWords,
                      prepared.duration,
                    )
                  : null;
                const words = alignment?.words ?? recognizedWords;
                setSegments(
                  buildTranscriptIntervals(
                    words,
                    prepared.duration,
                    settings.interval,
                    settings.includeEmpty,
                    alignment ? true : settings.punctuation,
                  ),
                );
                const cancelled = message.type === "CANCELLED";
                const completionMessage = alignment
                  ? alignment.totalWords === 0
                    ? "The reference script contains no words to align."
                    : alignment.untimedWords > 0
                    ? `${alignment.untimedWords} reference words remain untimed near the end. Check the audio or retry with the other Whisper model.`
                    : alignment.matchedWords === alignment.totalWords
                    ? `Reference script applied; all ${alignment.totalWords} words matched to audio timings.`
                    : `Reference script applied; ${alignment.matchedWords}/${alignment.totalWords} words matched directly. Review estimated timestamps.`
                  : "Transcription complete";
                setProgress((current) => ({
                  ...current,
                  stage: cancelled ? "cancelled" : "complete",
                  progress: cancelled ? current.progress : 100,
                  message:
                    cancelled
                      ? words.length
                        ? "Stopped. Partial transcript is available."
                        : "Stopped before any speech was transcribed."
                      : recognizedWords.length
                        ? completionMessage
                        : "No speech was detected in this recording",
                }));
                finish();
              } else if (message.type === "ERROR") {
                setError(message.message);
                setProgress((current) => ({
                  ...current,
                  stage: "error",
                  message: message.message,
                }));
                const workerError = new Error(message.message);
                settled = true;
                settleRef.current = null;
                reject(workerError);
              }
            };

            activeWorker.onerror = (event) => {
              if (activeWorker !== worker) return;
              const workerError = new Error(
                event.message || "The transcription worker stopped unexpectedly.",
              );
              if (runId === runIdRef.current) {
                setError(workerError.message);
                setProgress((current) => ({
                  ...current,
                  stage: "error",
                  message: workerError.message,
                }));
              }
              settled = true;
              settleRef.current = null;
              reject(workerError);
            };
          };

          worker = createWorker();
          workerRef.current = worker;
          attachWorker(worker);

          const sampleBuffer = prepared.samples.buffer;
          let transferBuffer: ArrayBuffer;
          if (
            sampleBuffer instanceof ArrayBuffer &&
            prepared.samples.byteOffset === 0 &&
            prepared.samples.byteLength === sampleBuffer.byteLength
          ) {
            transferBuffer = sampleBuffer;
          } else {
            transferBuffer = new ArrayBuffer(prepared.samples.byteLength);
            new Float32Array(transferBuffer).set(prepared.samples);
          }
          const request: WorkerRequest = {
            type: "START",
            audio: transferBuffer,
            duration: prepared.duration,
            model,
          };
          worker.postMessage(request, [transferBuffer]);
        });
      } catch (caughtError) {
        if (runId === runIdRef.current) {
          const message = messageFromError(caughtError);
          setError(message);
          setProgress((current) => ({
            ...current,
            stage: "error",
            message,
          }));
        }
      } finally {
        if (runId === runIdRef.current) {
          workerRef.current?.terminate();
          workerRef.current = null;
          settleRef.current = null;
          busyRef.current = false;
        }
      }
    },
    [],
  );

  const cancel = useCallback(() => {
    if (!busyRef.current) return;
    cancelRequestedRef.current = true;
    workerRef.current?.postMessage({ type: "CANCEL" } satisfies WorkerRequest);
    setProgress((current) => ({ ...current, message: "Stopping after this chunk…" }));
  }, []);

  const reset = useCallback(() => {
    runIdRef.current += 1;
    cancelRequestedRef.current = true;
    workerRef.current?.terminate();
    workerRef.current = null;
    settleRef.current?.();
    settleRef.current = null;
    busyRef.current = false;
    setSegments([]);
    setError("");
    setProgress(INITIAL_PROGRESS);
  }, []);

  const updateSegment = useCallback((id: string, text: string) => {
    setSegments((current) =>
      current.map((segment) => (segment.id === id ? { ...segment, text } : segment)),
    );
  }, []);

  const deleteSegment = useCallback((id: string) => {
    setSegments((current) => current.filter((segment) => segment.id !== id));
  }, []);

  return {
    segments,
    loadSegments: setSegments,
    progress,
    error,
    isBusy: ["preparing", "loading", "transcribing"].includes(progress.stage),
    start,
    cancel,
    reset,
    updateSegment,
    deleteSegment,
  };
}
