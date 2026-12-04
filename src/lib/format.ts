/** 75 → "1:15" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** 75 → "1 minute 15 seconds" (for screen readers) */
export function formatSpokenDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  const mins = m ? `${m} minute${m === 1 ? "" : "s"}` : "";
  const secs = r || !m ? `${r} second${r === 1 ? "" : "s"}` : "";
  return [mins, secs].filter(Boolean).join(" ");
}

/** 5 → "5 min" */
export const formatMinutes = (minutes: number) => `${minutes} min`;
