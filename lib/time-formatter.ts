export function formatClock(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

export function formatTranscriptTime(seconds: number): string {
  const wholeSeconds = Math.floor(seconds);
  const base = formatClock(wholeSeconds);
  const milliseconds = Math.round((seconds - wholeSeconds) * 1000);
  return milliseconds ? `${base}.${String(milliseconds).padStart(3, "0")}` : base;
}

export function parseTimestampOffset(value: string): number | null {
  const timestamp = value.trim();
  const short = /^(\d+):([0-5]\d)$/u.exec(timestamp);
  if (short) {
    return Number(short[1]) * 60 + Number(short[2]);
  }

  const long = /^(\d+):([0-5]\d):([0-5]\d)$/u.exec(timestamp);
  if (long) {
    return (
      Number(long[1]) * 3600 +
      Number(long[2]) * 60 +
      Number(long[3])
    );
  }

  return null;
}

export function formatSubtitleTime(seconds: number, separator: "," | "."): string {
  const milliseconds = Math.max(0, Math.round(seconds * 1000));
  const hours = Math.floor(milliseconds / 3_600_000);
  const minutes = Math.floor((milliseconds % 3_600_000) / 60_000);
  const remainderSeconds = Math.floor((milliseconds % 60_000) / 1000);
  const fraction = milliseconds % 1000;

  return [
    String(hours).padStart(2, "0"),
    String(minutes).padStart(2, "0"),
    `${String(remainderSeconds).padStart(2, "0")}${separator}${String(fraction).padStart(3, "0")}`,
  ].join(":");
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}
