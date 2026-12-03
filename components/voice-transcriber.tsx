"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  FileAudio2,
  LockKeyhole,
  Pause,
  Play,
  ShieldCheck,
  Save,
  Sparkles,
} from "lucide-react";
import { AudioPlayer } from "@/components/audio-player";
import { AudioFileUploader } from "@/components/audio-file-uploader";
import { Header } from "@/components/header";
import { ReferenceScriptInput } from "@/components/reference-script-input";
import { TranscriptEditor } from "@/components/transcript-editor";
import { TranscriptionProgressView } from "@/components/transcription-progress";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useTranscription } from "@/hooks/use-transcription";
import { parseTimestampOffset } from "@/lib/time-formatter";
import type { TranscriptionSettings } from "@/types/transcription";
import { authEnabled } from "@/lib/supabase/config";

const INITIAL_SETTINGS: TranscriptionSettings = {
  interval: 2,
  includeEmpty: true,
  punctuation: true,
  allowEditing: true,
  model: "tiny",
};

export function VoiceTranscriber({initialTranscriptId}:{initialTranscriptId?:string}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [audio, setAudio] = useState<{
    file: File;
    url: string;
  } | null>(null);
  const audioUrlRef = useRef("");
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [fileError, setFileError] = useState("");
  const [useReferenceScript, setUseReferenceScript] = useState(false);
  const [referenceScript, setReferenceScript] = useState("");
  const [transcriptStartAt, setTranscriptStartAt] = useState("0:00");
  const [transcriptStartOffset, setTranscriptStartOffset] = useState(0);
  const [validTranscriptStartAt, setValidTranscriptStartAt] = useState(true);
  const transcription = useTranscription();
  const loadSegments = transcription.loadSegments;
  const [savedId,setSavedId]=useState(initialTranscriptId);
  const [savedTitle,setSavedTitle]=useState("");
  const [saveMessage,setSaveMessage]=useState("");
  const [saving,setSaving]=useState(false);
  useEffect(()=>{if(!initialTranscriptId)return;let active=true;fetch(`/api/transcripts/${initialTranscriptId}`).then(r=>{if(!r.ok)throw new Error("Could not open transcript");return r.json()}).then(data=>{if(active){loadSegments(data.segments);setSavedTitle(data.title);setTranscriptStartOffset(data.time_offset);setTranscriptStartAt(`${Math.floor(data.time_offset/60)}:${String(data.time_offset%60).padStart(2,"0")}`);}}).catch(()=>{if(active)setSaveMessage("Could not open saved transcript.")});return()=>{active=false};},[initialTranscriptId,loadSegments]);
  async function saveTranscript(){if(!transcription.segments.length)return;setSaving(true);setSaveMessage("");try{const title=savedTitle||audio?.file.name||"Untitled transcript";const response=await fetch("/api/transcripts",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:savedId,title,segments:transcription.segments,timeOffset:transcriptStartOffset})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not save transcript");setSavedId(data.id);setSavedTitle(title);setSaveMessage("Saved to your library.");}catch(error){setSaveMessage(error instanceof Error?error.message:"Could not save transcript");}finally{setSaving(false)}}
  const visibleError = fileError || transcription.error;
  const transcriptStatus =
    !transcription.isBusy &&
    !visibleError &&
    ["complete", "cancelled"].includes(transcription.progress.stage)
      ? transcription.progress.message
      : "";
  const compactSettings = transcription.isBusy || Boolean(visibleError);
  const hasReferenceWords = /[\p{L}\p{M}\p{N}]/u.test(referenceScript);

  useEffect(
    () => () => {
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    },
    [],
  );

  function clearPlayableAudio() {
    audioRef.current?.pause();
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = "";
    setAudio(null);
    setDuration(0);
    setCurrentTime(0);
  }

  function setPlayableAudio(file: File) {
    transcription.reset();
    setSavedId(undefined);setSavedTitle("");setSaveMessage("");
    clearPlayableAudio();
    const url = URL.createObjectURL(file);
    audioUrlRef.current = url;
    setFileError("");
    setAudio({ file, url });
  }

  function removeAudio() {
    transcription.reset();
    clearPlayableAudio();
    setFileError("");
  }

  function seek(time: number) {
    if (!audioRef.current) return;
    audioRef.current.currentTime = Math.min(Math.max(0, time), duration);
    setCurrentTime(audioRef.current.currentTime);
  }

  function changeTranscriptStartAt(value: string) {
    setTranscriptStartAt(value);
    const offset = parseTimestampOffset(value);
    setValidTranscriptStartAt(offset !== null);
    if (offset !== null) setTranscriptStartOffset(offset);
  }

  return (
    <div className="min-h-screen lg:h-dvh lg:overflow-hidden">
      <Header />
      <main className="mx-auto max-w-[1680px] px-4 pb-14 pt-9 sm:px-8 sm:pt-12 lg:flex lg:h-[calc(100dvh-64px)] lg:flex-col lg:overflow-hidden lg:px-6 lg:pb-3 lg:pt-3">
        <section className="mb-8 flex flex-col justify-between gap-5 md:mb-9 md:flex-row md:items-end lg:hidden">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/20 bg-[var(--accent)]/[0.055] px-3 py-1.5 text-[11px] text-[var(--accent)]">
              <Sparkles size={13} />
              Lifetime access · Private audio
            </div>
            <h1 className="max-w-3xl text-3xl font-semibold tracking-[-0.045em] sm:text-[42px] sm:leading-[1.15]">
              Every word, right on time.
            </h1>
            <p className="muted mt-3 max-w-2xl text-sm leading-6 sm:text-[15px]">
              Turn English audio into an editable transcript with
              precise 2-second timestamps — all on your device.
            </p>
          </div>
          <div className="hidden items-center gap-2 pb-1 text-xs md:flex">
            <span className="accent-text flex size-8 items-center justify-center rounded-xl bg-[var(--accent)]/10">
              <ShieldCheck size={17} />
            </span>
            <span>
              <span className="block font-medium">Your audio stays yours</span>
              <span className="muted mt-0.5 block">Audio never leaves your device.</span>
            </span>
          </div>
        </section>

        <div className="grid items-start gap-5 lg:min-h-0 lg:flex-1 lg:items-stretch lg:gap-4 lg:grid-cols-[minmax(390px,0.82fr)_minmax(0,1.18fr)]">
          <div className="space-y-5 lg:h-full lg:min-h-0 lg:overflow-hidden lg:pr-1 lg:space-y-3">
            <Card className="lg:flex lg:h-full lg:flex-col lg:overflow-hidden">
              <CardHeader className="lg:flex-none lg:px-4 lg:pt-2">
                <div className="mb-5 flex items-center justify-between gap-3 lg:mb-3">
                  <div>
                    <h2 className="text-sm font-semibold">Audio source</h2>
                    <p className="muted mt-1 text-xs lg:hidden">Choose a file to get started</p>
                  </div>
                  <span className="surface-raised muted flex size-9 items-center justify-center rounded-xl border border-[var(--border)]">
                    <FileAudio2 size={17} />
                  </span>
                </div>
                <AudioFileUploader
                  disabled={transcription.isBusy}
                  file={audio?.file ?? null}
                  onError={setFileError}
                  onRemoveFile={removeAudio}
                  onSelectFile={setPlayableAudio}
                />
              </CardHeader>
              {audio && (
                <CardContent className="pt-3 lg:px-4 lg:pb-3 lg:pt-2">
                  <AudioPlayer
                    audioRef={audioRef}
                    audioUrl={audio.url}
                    compact
                    currentTime={currentTime}
                    duration={duration}
                    onDuration={setDuration}
                    onSpeed={setPlaybackSpeed}
                    onTime={setCurrentTime}
                    speed={playbackSpeed}
                  />
                </CardContent>
              )}
              <CardContent
                className={`${audio ? "pt-0" : "pt-5"} flex-1 lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden lg:px-4 lg:pb-1 lg:pt-0`}
              >
                <div className="lg:min-h-0 lg:flex-1 lg:flex lg:flex-col lg:overflow-y-auto lg:pr-1">
                  {!compactSettings && (
                    <ReferenceScriptInput
                      enabled={useReferenceScript}
                      onEnabledChange={setUseReferenceScript}
                      onScriptChange={setReferenceScript}
                      script={referenceScript}
                    />
                  )}
                </div>
                <div className="mt-5 space-y-3 lg:mt-2 lg:space-y-1">
                  {(transcription.isBusy || visibleError) && (
                    <TranscriptionProgressView
                      compact
                      error={visibleError}
                      progress={transcription.progress}
                    />
                  )}
                  {transcription.isBusy ? (
                    <Button
                      className="w-full"
                      onClick={transcription.cancel}
                      variant="secondary"
                    >
                      <Pause size={15} />
                      Cancel transcription
                    </Button>
                  ) : (
                    <Button
                      className="w-full"
                      disabled={
                        !audio ||
                        (useReferenceScript && !hasReferenceWords) ||
                        !validTranscriptStartAt
                      }
                      onClick={() => {
                        setFileError("");
                        setSavedId(undefined);setSaveMessage("");
                        if (audio) {
                          void transcription.start(
                            audio.file,
                            settings.model,
                            settings,
                            useReferenceScript ? referenceScript : "",
                          );
                        }
                      }}
                      variant="primary"
                    >
                      <Play fill="currentColor" size={14} />
                      {transcription.progress.stage === "complete" ||
                      transcription.progress.stage === "cancelled"
                        ? "Transcribe again"
                        : "Start transcription"}
                      <ArrowUpRight className="ml-auto" size={16} />
                    </Button>
                  )}
                  <p className="muted flex items-center justify-center gap-1.5 text-[10px] lg:hidden">
                    <LockKeyhole size={11} />
                    Audio stays local · first download needs internet; offline use depends on cache
                  </p>
                  {visibleError && (
                    <button
                      className="flex w-full justify-end text-[10px] text-rose-300 hover:text-rose-200"
                      onClick={() => {
                        setFileError("");
                        if (transcription.error) transcription.reset();
                      }}
                      type="button"
                    >
                      Dismiss error
                    </button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="flex h-[min(76vh,780px)] min-h-[520px] flex-col overflow-hidden lg:h-full lg:min-h-0">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-2"><input aria-label="Transcript title" className="min-w-0 flex-1 bg-transparent text-xs outline-none" maxLength={200} onChange={e=>setSavedTitle(e.target.value)} placeholder="Transcript title" value={savedTitle||audio?.file.name||""}/><span aria-live="polite" className="muted hidden text-xs sm:block">{authEnabled ? saveMessage : "Account saving is disabled."}</span><Button disabled={!authEnabled||saving||!transcription.segments.length} onClick={()=>void saveTranscript()} variant="secondary"><Save size={14}/>{saving?"Saving...":"Save"}</Button></div>
            <TranscriptEditor
              allowEditing={settings.allowEditing}
              currentTime={currentTime}
              exportsDisabled={!validTranscriptStartAt}
              filename={audio?.file.name ?? "transcribeio-transcript"}
              compactSettings={compactSettings}
              statusMessage={transcriptStatus}
              settings={settings}
              settingsSummary={`Whisper ${settings.model === "tiny" ? "Tiny" : "Base"} · ${settings.interval}-second intervals${useReferenceScript ? " · Reference script" : ""}`}
              timeOffset={transcriptStartOffset}
              timeOffsetValid={validTranscriptStartAt}
              transcriptStartAt={transcriptStartAt}
              onSettingsChange={setSettings}
              onTranscriptStartAtChange={changeTranscriptStartAt}
              onDelete={transcription.deleteSegment}
              onSeek={seek}
              onUpdate={transcription.updateSegment}
              segments={transcription.segments}
            />
          </Card>
        </div>

        <footer className="muted mt-12 border-t border-[var(--border)] pt-5 text-center text-[10px] lg:hidden">
          Transcribeio · Audio processed locally · Transcripts saved to your account
        </footer>
      </main>
    </div>
  );
}
