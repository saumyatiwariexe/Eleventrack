import { addDays, dayKey, dailyMinutes, mergedIntervals } from "./logic";
import type { StudySession, Subject } from "./types";

export interface DaySession {
  session: StudySession;
  start: number;
  end: number;
  /** Minutes of this session that fall on the requested local day. */
  minutes: number;
}

/** Sessions that touch a local day, with only that day's share of minutes. */
export function sessionsOnDay(
  sessions: StudySession[],
  day: string,
  timezone: string,
): DaySession[] {
  const out: DaySession[] = [];
  for (const session of sessions) {
    const share = dailyMinutes([session], timezone)[day] ?? 0;
    if (share <= 0) continue;
    const times = (session.segments ?? [])
      .flatMap((s) => [Date.parse(s.start), Date.parse(s.end)])
      .filter(Number.isFinite);
    if (!times.length) continue;
    out.push({
      session,
      start: Math.min(...times),
      end: Math.max(...times),
      minutes: share,
    });
  }
  return out.sort((a, b) => a.start - b.start);
}

/**
 * Minutes per subject (key "" = general study). Overlaps inside one subject are
 * merged; the day total from dailyMinutes stays the source of truth.
 */
export function subjectMinutes(
  sessions: StudySession[],
  timezone: string,
  days?: Set<string>,
): Record<string, number> {
  const groups = new Map<string, StudySession[]>();
  for (const s of sessions) {
    const key = s.subject_id ?? "";
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const out: Record<string, number> = {};
  for (const [key, list] of groups) {
    const totals = dailyMinutes(list, timezone);
    out[key] = Object.entries(totals)
      .filter(([d]) => !days || days.has(d))
      .reduce((n, [, m]) => n + m, 0);
  }
  return out;
}

export function lastNDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
}

/** Monday-first month grid; null cells pad the first week. */
export function monthGrid(month: string): (string | null)[] {
  const first = `${month}-01`;
  const d = new Date(`${first}T12:00:00Z`);
  const offset = (d.getUTCDay() + 6) % 7;
  const cells: (string | null)[] = Array(offset).fill(null);
  for (let day = first; day.startsWith(month); day = addDays(day, 1))
    cells.push(day);
  while (cells.length % 7) cells.push(null);
  return cells;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

/** 0..4 intensity relative to the daily goal, for heatmap shading. */
export function heatLevel(minutes: number, goal: number): number {
  if (minutes <= 0) return 0;
  const r = minutes / Math.max(1, goal);
  return r >= 1 ? 4 : r >= 0.66 ? 3 : r >= 0.33 ? 2 : 1;
}

export function timeText(ms: number, timezone: string) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  }).format(new Date(ms));
}

/** End of the most recent study interval, so a quick log can sit right before now without overlapping. */
export function latestEnd(sessions: StudySession[]): number {
  const merged = mergedIntervals(sessions);
  return merged.length ? merged[merged.length - 1][1] : 0;
}

export function subjectName(subjects: Subject[], id: string | null) {
  return subjects.find((s) => s.id === id)?.name ?? "General study";
}

export function daysUntil(today: string, date: string | null) {
  if (!date) return null;
  return Math.round(
    (Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) /
      86400000,
  );
}

export { dayKey };
