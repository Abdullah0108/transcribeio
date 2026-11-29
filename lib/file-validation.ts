const SUPPORTED_EXTENSIONS = new Set([
  "mp3",
  "wav",
  "m4a",
  "aac",
  "ogg",
  "flac",
  "webm",
]);

export const ACCEPTED_AUDIO_FILE_TYPES =
  ".mp3,.wav,.m4a,.aac,.ogg,.flac,.webm,audio/mpeg,audio/wav,audio/mp4,audio/aac,audio/ogg,audio/flac,audio/webm";

export function validateAudioFile(file: File): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!extension || !SUPPORTED_EXTENSIONS.has(extension)) {
    return "That file type is not supported. Choose an MP3, WAV, M4A, AAC, OGG, FLAC, or WebM file.";
  }
  if (file.size === 0) return "This file is empty. Choose an audio file with content.";
  if (file.size > 500 * 1024 * 1024) {
    return "This file is larger than 500 MB. Trim or compress it before importing.";
  }
  return null;
}
