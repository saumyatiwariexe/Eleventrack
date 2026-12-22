import { describe, it, expect } from "vitest";
import { dailyMinutes } from "./logic";
import {
  sessionsOnDay,
  subjectMinutes,
  monthGrid,
  shiftMonth,
  heatLevel,
  daysUntil,
} from "./history";
import type { StudySession } from "./types";

const tz = "Asia/Kolkata";
const s = (
  id: string,
  start: string,
  end: string,
  subject_id: string | null = null,
): StudySession => ({
  id,
  workspace_id: "w",
  version: 1,
  subject_id,
  chapter_id: null,
  notes: "",
  segments: [{ start, end }],
});

describe("history", () => {
  it("does not double-count overlapping sessions", () => {
    const totals = dailyMinutes(
      [
        s("a", "2027-01-10T04:00:00Z", "2027-01-10T05:00:00Z"),
        s("b", "2027-01-10T04:30:00Z", "2027-01-10T05:30:00Z"),
      ],
      tz,
    );
    expect(totals["2027-01-10"]).toBe(90);
  });
  it("lists a day's sessions in time order with that day's share only", () => {
    const list = sessionsOnDay(
      [
        s("late", "2027-01-10T12:00:00Z", "2027-01-10T13:00:00Z"),
        // 23:00–01:00 IST crosses midnight: 60m on each day
        s("cross", "2027-01-09T17:30:00Z", "2027-01-09T19:30:00Z"),
      ],
      "2027-01-10",
      tz,
    );
    expect(list.map((x) => x.session.id)).toEqual(["cross", "late"]);
    expect(Math.round(list[0].minutes)).toBe(60);
  });
  it("totals minutes per subject for chosen days", () => {
    const out = subjectMinutes(
      [
        s("1", "2027-01-10T04:00:00Z", "2027-01-10T05:00:00Z", "bio"),
        s("2", "2027-01-11T04:00:00Z", "2027-01-11T04:30:00Z", "bio"),
        s("3", "2027-01-11T05:00:00Z", "2027-01-11T05:20:00Z", null),
      ],
      tz,
      new Set(["2027-01-11"]),
    );
    expect(Math.round(out.bio)).toBe(30);
    expect(Math.round(out[""])).toBe(20);
  });
  it("builds a Monday-first month grid", () => {
    const grid = monthGrid("2027-02"); // 1 Feb 2027 is a Monday
    expect(grid[0]).toBe("2027-02-01");
    expect(grid.length % 7).toBe(0);
    expect(grid.filter(Boolean)).toHaveLength(28);
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
  });
  it("shades by share of goal and counts days to exam", () => {
    expect(heatLevel(0, 90)).toBe(0);
    expect(heatLevel(20, 90)).toBe(1);
    expect(heatLevel(95, 90)).toBe(4);
    expect(daysUntil("2027-05-01", "2027-05-11")).toBe(10);
    expect(daysUntil("2027-05-01", null)).toBeNull();
  });
});
