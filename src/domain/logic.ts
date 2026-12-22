import type {
  ActiveTimer,
  Chapter,
  Goal,
  Mock,
  Segment,
  StudySession,
  Workspace,
} from "./types";
export function dayKey(
  date: Date = new Date(),
  timezone = "Asia/Kolkata",
): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export function addDays(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
/**
 * Merge every study interval into a non-overlapping set. Two people logging the
 * same hour, or a quick "+30m" right after a timer, must not double-count.
 */
export function mergedIntervals(
  sessions: Pick<StudySession, "segments">[],
): Array<[number, number]> {
  const raw: Array<[number, number]> = [];
  for (const session of sessions)
    for (const s of session.segments ?? []) {
      const start = Date.parse(s.start);
      const end = Date.parse(s.end);
      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        end <= start ||
        end - start > 86400000
      )
        continue;
      raw.push([start, end]);
    }
  raw.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const [start, end] of raw) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}
/** Split [start, end) at local midnights and add each piece to its local day. */
function addByDay(
  msTotals: Record<string, number>,
  startMs: number,
  end: number,
  timezone: string,
) {
  let start = startMs;
  while (start < end) {
    const key = dayKey(new Date(start), timezone);
    let boundary = end;
    if (dayKey(new Date(end - 1), timezone) !== key) {
      let lo = start,
        hi = end;
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (dayKey(new Date(mid), timezone) === key) lo = mid;
        else hi = mid;
      }
      boundary = hi;
    }
    msTotals[key] = (msTotals[key] ?? 0) + (boundary - start);
    start = boundary;
  }
}
export function dailyMinutes(
  sessions: Pick<StudySession, "segments">[],
  timezone: string,
) {
  const msTotals: Record<string, number> = {};
  for (const [start, end] of mergedIntervals(sessions))
    addByDay(msTotals, start, end, timezone);
  const totals: Record<string, number> = {};
  for (const [key, ms] of Object.entries(msTotals)) totals[key] = ms / 60000;
  return totals;
}
export function goalFor(
  goals: Pick<Goal, "effective_date" | "minutes">[],
  day: string,
) {
  return (
    [...goals]
      .filter((g) => g.effective_date <= day)
      .sort((a, b) => b.effective_date.localeCompare(a.effective_date))[0]
      ?.minutes ?? 60
  );
}
export function metGoal(
  totals: Record<string, number>,
  goals: Pick<Goal, "effective_date" | "minutes">[],
  day: string,
) {
  return (totals[day] ?? 0) + 1e-9 >= goalFor(goals, day);
}
export function streak(
  totals: Record<string, number>,
  goals: Pick<Goal, "effective_date" | "minutes">[],
  today: string,
) {
  let day = today,
    count = 0;
  if (!metGoal(totals, goals, day)) day = addDays(day, -1);
  while (metGoal(totals, goals, day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}
export function bestStreak(
  totals: Record<string, number>,
  goals: Pick<Goal, "effective_date" | "minutes">[],
) {
  const qualifying = Object.keys(totals)
    .filter((d) => metGoal(totals, goals, d))
    .sort();
  let best = 0;
  let run = 0;
  let prev = "";
  for (const day of qualifying) {
    run = prev && addDays(prev, 1) === day ? run + 1 : 1;
    if (run > best) best = run;
    prev = day;
  }
  return best;
}
export function segmentSeconds(segments: Segment[]) {
  return segments.reduce(
    (n, s) => n + Math.max(0, (Date.parse(s.end) - Date.parse(s.start)) / 1000),
    0,
  );
}
export function elapsed(
  timer: Pick<ActiveTimer, "segments" | "running_since"> & Partial<ActiveTimer>,
  now = Date.now(),
) {
  const seconds =
    segmentSeconds(timer.segments) +
    (timer.running_since
      ? Math.max(0, (now - Date.parse(timer.running_since)) / 1000)
      : 0);
  return timer.mode === "pomodoro"
    ? Math.min(seconds, (timer.focus_minutes ?? 25) * 60)
    : seconds;
}
export function pauseTimer(timer: ActiveTimer, now = Date.now()): ActiveTimer {
  if (!timer.running_since) return timer;
  const end =
    timer.mode === "pomodoro"
      ? Math.min(
        now,
        Date.parse(timer.running_since) +
        Math.max(
          0,
          timer.focus_minutes * 60 - segmentSeconds(timer.segments),
        ) *
        1000,
      )
      : now;
  return {
    ...timer,
    segments:
      end > Date.parse(timer.running_since)
        ? [
          ...timer.segments,
          { start: timer.running_since, end: new Date(end).toISOString() },
        ]
        : timer.segments,
    running_since: null,
  };
}
export function mockStats(mocks: Mock[], workspace: Workspace) {
  const qualified = mocks.filter(
    (m) =>
      m.status !== "planned" &&
      m.completed_date?.startsWith(`${workspace.exam_year}-04-`) &&
      workspace.mock_types.includes(m.type),
  );
  return {
    completed: qualified.length,
    reviewed: qualified.filter((m) => m.status === "reviewed").length,
    remaining: Math.max(0, workspace.mock_target - qualified.length),
  };
}
export function chapterPriority(c: Chapter, today: string) {
  return (
    (c.next_review && c.next_review <= today ? 100 : 0) +
    { High: 30, Medium: 20, Low: 10, "": 0 }[c.weightage] +
    (c.weightage_percent ?? 0) * 0.5 +
    (6 - c.confidence) * 4 +
    { Hard: 9, Medium: 6, Easy: 3 }[c.difficulty]
  );
}
export function clockText(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
export function minutesText(minutes: number) {
  if (minutes > 0 && minutes < 1) return "< 1m";
  const m = Math.floor(minutes + 1e-9);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}
const fallbackTimezones = [
  "Asia/Kolkata",
  "UTC",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
];
export function supportedTimezones(): string[] {
  try {
    const intl = Intl as typeof Intl & {
      supportedValuesOf?: (key: string) => string[];
    };
    const list = intl.supportedValuesOf?.("timeZone");
    if (list?.length) {
      return list.includes("Asia/Kolkata")
        ? list
        : ["Asia/Kolkata", ...list];
    }
  } catch {
    /* fallback below */
  }
  return fallbackTimezones;
}
export function safeUrl(url: string) {
  try {
    const u = new URL(url);
    return ["https:", "http:"].includes(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}
export function nextInCycle<T>(items: readonly T[], current: T): T {
  const index = items.indexOf(current);
  return items[(index + 1) % items.length];
}
