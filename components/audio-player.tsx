"use client";

import { useState, type RefObject } from "react";
import { ChevronDown, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatClock } from "@/lib/time-formatter";

interface AudioPlayerProps {
  audioRef: RefObject<HTMLAudioElement | null>;
  audioUrl: string;
  currentTime: number;
  duration: number;
  speed: number;
  onTime: (time: number) => void;
  onDuration: (duration: number) => void;
  onSpeed: (speed: number) => void;
  compact?: boolean;
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function AudioPlayer({
  audioRef,
  audioUrl,
  currentTime,
  duration,
  speed,
  onTime,
  onDuration,
  onSpeed,
  compact = false,
}: AudioPlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [playbackError, setPlaybackError] = useState("");

  async function togglePlayback() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        await audio.play();
        setPlaybackError("");
        setPlaying(true);
      } catch {
        setPlaybackError(
          "Playback failed. This browser may not support the audio file's codec.",
        );
        setPlaying(false);
      }
    } else {
      audio.pause();
      setPlaying(false);
    }
  }

  return (
    <div
      className={`surface-raised rounded-xl border border-[var(--border)] ${
        compact ? "p-3 lg:p-2" : "p-4 lg:p-3"
      }`}
    >
      <audio
        ref={audioRef}
        onDurationChange={(event) =>
          onDuration(
            Number.isFinite(event.currentTarget.duration)
              ? event.currentTarget.duration
              : 0,
          )
        }
        onEnded={() => setPlaying(false)}
        onError={() =>
          setPlaybackError(
            "The browser could not play this file. Try another supported audio format.",
          )
        }
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        onTimeUpdate={(event) => onTime(event.currentTarget.currentTime)}
        src={audioUrl}
      />
      <div className={`flex items-center ${compact ? "gap-1.5" : "gap-3"}`}>
        <Button
          aria-label={playing ? "Pause audio" : "Play audio"}
          className={`accent-bg rounded-full ${compact ? "size-8" : "size-10"}`}
          disabled={!audioUrl}
          onClick={togglePlayback}
          size="icon"
          variant="primary"
        >
          {playing ? <Pause fill="currentColor" size={16} /> : <Play className="ml-0.5" fill="currentColor" size={16} />}
        </Button>
        <div
          className={`muted flex items-center gap-1 font-mono tabular-nums ${
            compact ? "min-w-[74px] text-[10px]" : "min-w-[92px] text-[11px]"
          }`}
        >
          <span className="text-[var(--foreground)]">{formatClock(currentTime)}</span>
          <span>/</span>
          <span>{formatClock(duration)}</span>
        </div>
        <input
          aria-label="Seek audio"
          className="range-accent h-1.5 min-w-0 flex-1 cursor-pointer"
          max={duration || 0}
          min={0}
          onChange={(event) => {
            const next = Number(event.currentTarget.value);
            if (audioRef.current) audioRef.current.currentTime = next;
            onTime(next);
          }}
          step={0.05}
          type="range"
          value={Math.min(currentTime, duration || 0)}
        />
        {compact && (
          <div className="flex shrink-0 items-center gap-1.5">
            <label className="sr-only" htmlFor="compact-volume">
              Volume
            </label>
            <button
              aria-label={volume === 0 ? "Unmute audio" : "Mute audio"}
              className="muted hover:text-[var(--foreground)]"
              onClick={() => {
                const next = volume === 0 ? 0.85 : 0;
                setVolume(next);
                if (audioRef.current) audioRef.current.volume = next;
              }}
              type="button"
            >
              {volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
            <input
              aria-label="Volume"
              className="range-accent w-8"
              id="compact-volume"
              max={1}
              min={0}
              onChange={(event) => {
                const next = Number(event.currentTarget.value);
                setVolume(next);
                if (audioRef.current) audioRef.current.volume = next;
              }}
              step={0.01}
              type="range"
              value={volume}
            />
            <label className="sr-only" htmlFor="compact-speed">
              Playback speed
            </label>
            <div className="relative shrink-0">
              <select
                aria-label="Playback speed"
                className="surface-raised h-7 appearance-none rounded-lg border border-[var(--border)] pl-1 pr-7 text-[10px] text-[var(--foreground)]"
                id="compact-speed"
                onChange={(event) => {
                  const nextSpeed = Number(event.currentTarget.value);
                  onSpeed(nextSpeed);
                  if (audioRef.current) audioRef.current.playbackRate = nextSpeed;
                }}
                value={speed}
              >
                {SPEEDS.map((option) => (
                  <option key={option} value={option}>
                    {option}×
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                size={12}
              />
            </div>
          </div>
        )}
      </div>
      {playbackError && (
        <p className="mt-3 text-xs text-rose-300" role="alert">
          {playbackError}
        </p>
      )}
      {!compact && (
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3 lg:mt-2 lg:pt-2">
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="volume">
              Volume
            </label>
            <button
              aria-label={volume === 0 ? "Unmute audio" : "Mute audio"}
              className="muted hover:text-[var(--foreground)]"
              onClick={() => {
                const next = volume === 0 ? 0.85 : 0;
                setVolume(next);
                if (audioRef.current) audioRef.current.volume = next;
              }}
              type="button"
            >
              {volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <input
              aria-label="Volume"
              className="range-accent hidden w-20 sm:block"
              id="volume"
              max={1}
              min={0}
              onChange={(event) => {
                const next = Number(event.currentTarget.value);
                setVolume(next);
                if (audioRef.current) audioRef.current.volume = next;
              }}
              step={0.01}
              type="range"
              value={volume}
            />
          </div>
          <label className="muted flex items-center gap-2 text-xs">
            Speed
            <span className="relative">
              <select
                aria-label="Playback speed"
                className="surface-raised appearance-none rounded-lg border border-[var(--border)] pl-2 pr-8 py-1.5 text-xs text-[var(--foreground)]"
                onChange={(event) => {
                  const nextSpeed = Number(event.currentTarget.value);
                  onSpeed(nextSpeed);
                  if (audioRef.current) audioRef.current.playbackRate = nextSpeed;
                }}
                value={speed}
              >
                {SPEEDS.map((option) => (
                  <option key={option} value={option}>
                    {option}×
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                size={13}
              />
            </span>
          </label>
        </div>
      )}
    </div>
  );
}
