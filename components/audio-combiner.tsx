"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AudioLines, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import { AudioPlayer } from "@/components/audio-player";
import { AudioUploader } from "@/components/audio-uploader";
import { Header } from "@/components/header";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { PreparedAudio } from "@/lib/audio-combine";
import { combineAudioFiles, prepareAudio } from "@/lib/audio-processor";
import type {
  Mp3EncoderRequest,
  Mp3EncoderResponse,
} from "@/types/mp3-encoder";

interface CombinedAudio {
  file: File;
  url: string;
  duration: number;
  prepared: PreparedAudio;
}

export function AudioCombiner() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioUrlRef = useRef("");
  const mp3WorkerRef = useRef<Worker | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [combinedAudio, setCombinedAudio] = useState<CombinedAudio | null>(null);
  const [isCombining, setIsCombining] = useState(false);
  const [combineProgress, setCombineProgress] = useState<number | null>(null);
  const [isEncodingMp3, setIsEncodingMp3] = useState(false);
  const [mp3Progress, setMp3Progress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  useEffect(
    () => () => {
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      mp3WorkerRef.current?.terminate();
    },
    [],
  );

  function clearCombinedAudio() {
    audioRef.current?.pause();
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = "";
    setCombinedAudio(null);
    setDuration(0);
    setCurrentTime(0);
  }

  function changeFiles(nextFiles: File[]) {
    setFiles(nextFiles);
    setError("");
    clearCombinedAudio();
  }

  function addFile(file: File) {
    changeFiles([...files, file]);
  }

  function removeFile(index: number) {
    changeFiles(files.filter((_, fileIndex) => fileIndex !== index));
  }

  function moveFile(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= files.length) return;
    const nextFiles = [...files];
    [nextFiles[index], nextFiles[nextIndex]] = [
      nextFiles[nextIndex],
      nextFiles[index],
    ];
    changeFiles(nextFiles);
  }

  async function combineParts() {
    if (files.length < 2 || isCombining) return;
    setIsCombining(true);
    setError("");
    setCombineProgress(0);
    try {
      const result = await combineAudioFiles(files, (completed, total) =>
        setCombineProgress(Math.round((completed / total) * 100)),
      );
      clearCombinedAudio();
      const url = URL.createObjectURL(result.file);
      audioUrlRef.current = url;
      setCombinedAudio({
        file: result.file,
        url,
        duration: result.prepared.duration,
        prepared: result.prepared,
      });
      setDuration(result.prepared.duration);
    } catch (caughtError) {
      setError(
        caughtError instanceof RangeError
          ? "The browser ran out of memory while combining these parts. Try fewer or shorter files."
          : caughtError instanceof Error
            ? caughtError.message
            : "Could not combine these audio parts. Try fewer or shorter files.",
      );
    } finally {
      setIsCombining(false);
      setCombineProgress(null);
    }
  }

  async function downloadMp3() {
    if (!combinedAudio || isEncodingMp3) return;
    setIsEncodingMp3(true);
    setMp3Progress(0);
    setError("");

    let worker: Worker | null = null;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      worker?.terminate();
      if (mp3WorkerRef.current === worker) mp3WorkerRef.current = null;
      setIsEncodingMp3(false);
      setMp3Progress(null);
    };

    try {
      let prepared = combinedAudio.prepared;
      if (!prepared.samples.length) {
        prepared = await prepareAudio(combinedAudio.file);
        setCombinedAudio((current) =>
          current?.file === combinedAudio.file
            ? { ...current, prepared }
            : current,
        );
      }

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

      worker = new Worker(
        new URL("../workers/mp3-encoder.worker.ts", import.meta.url),
        { type: "module", name: "transcribeio-mp3-encoder" },
      );
      mp3WorkerRef.current = worker;
      worker.onmessage = (event: MessageEvent<Mp3EncoderResponse>) => {
        const message = event.data;
        if (message.type === "PROGRESS") {
          setMp3Progress(message.progress);
        } else if (message.type === "ERROR") {
          setError(message.message);
          finish();
        } else {
          try {
            const mp3File = new File(
              [message.buffer],
              combinedAudio.file.name.replace(/\.wav$/i, ".mp3"),
              { type: "audio/mpeg" },
            );
            const url = URL.createObjectURL(mp3File);
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = mp3File.name;
            document.body.append(anchor);
            anchor.click();
            anchor.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          } catch {
            setError("Could not download the MP3. Try encoding it again.");
          } finally {
            finish();
          }
        }
      };
      worker.onerror = (event) => {
        setError(event.message || "The MP3 encoder stopped unexpectedly.");
        finish();
      };

      const request: Mp3EncoderRequest = {
        type: "ENCODE",
        samples: transferBuffer,
      };
      worker.postMessage(request, [transferBuffer]);
    } catch (caughtError) {
      worker?.terminate();
      if (mp3WorkerRef.current === worker) mp3WorkerRef.current = null;
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not prepare this audio for MP3 encoding.",
      );
      finish();
    }
  }

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-12">
        <section className="mb-8">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/20 bg-[var(--accent)]/[0.055] px-3 py-1.5 text-[11px] text-[var(--accent)]">
            <Sparkles size={13} />
            Lifetime access · Private · Processed on your device
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.045em] sm:text-[42px]">
            Combine audio parts
          </h1>
          <p className="muted mt-3 max-w-2xl text-sm leading-6 sm:text-[15px]">
            Add recordings one at a time in playback order, then combine them
            into one continuous WAV file. Your audio never leaves this browser.
          </p>
        </section>

        <Card>
          <CardHeader>
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">Audio parts</h2>
                <p className="muted mt-1 text-xs">
                  Add the first part, then each following part in order.
                </p>
              </div>
              <span className="surface-raised muted flex size-9 items-center justify-center rounded-xl border border-[var(--border)]">
                <AudioLines size={17} />
              </span>
            </div>
            <AudioUploader
              combinedFile={combinedAudio?.file ?? null}
              combinedDuration={combinedAudio?.duration ?? 0}
              combineProgress={combineProgress}
              combining={isCombining}
              disabled={isCombining || isEncodingMp3}
              files={files}
              mp3Encoding={isEncodingMp3}
              mp3Progress={mp3Progress}
              onAddFile={addFile}
              onCombine={() => void combineParts()}
              onDownloadMp3={() => void downloadMp3()}
              onError={setError}
              onMoveFile={moveFile}
              onRemoveFile={removeFile}
            />
          </CardHeader>

          {combinedAudio && (
            <CardContent className="pt-4">
              <AudioPlayer
                audioRef={audioRef}
                audioUrl={combinedAudio.url}
                currentTime={currentTime}
                duration={duration}
                onDuration={setDuration}
                onSpeed={setPlaybackSpeed}
                onTime={setCurrentTime}
                speed={playbackSpeed}
              />
            </CardContent>
          )}

          <CardContent className="pt-0">
            {error && (
              <p className="mb-4 text-xs leading-5 text-rose-300" role="alert">
                {error}
              </p>
            )}
            <div className="muted flex items-start gap-2 border-t border-[var(--border)] pt-4 text-xs leading-5">
              <LockKeyhole className="mt-0.5 shrink-0" size={13} />
              <span>
                Parts are joined without added silence and converted to mono
                16 kHz WAV for speech. The combined WAV can be downloaded here,
                then opened on the{" "}
                <Link className="accent-text underline underline-offset-2" href="/studio">
                  transcription page
                </Link>
                .
              </span>
            </div>
          </CardContent>
        </Card>

        <p className="muted mt-5 flex items-center justify-center gap-2 text-center text-xs">
          <ShieldCheck size={14} />
          No uploads, account, API key, or subscription required.
        </p>
      </main>
    </div>
  );
}
