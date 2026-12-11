import { describe, it, expect } from "vitest";
import {
  dailyMinutes,
  streak,
  hourStreak,
  bestStreak,
  elapsed,
  mockStats,
  dayKey,
  minutesText,
  supportedTimezones,
} from "./logic";
import { validateEntity } from "./validation";
import { CUET_PCB_CHAPTERS, buildChapterRecord } from "../data/cuetSyllabus";
import { DU_BSC_COLLEGES, formatCollegeNotes } from "../data/duColleges";

describe("study accounting", () => {
  it("splits a session across midnight in Kolkata", () => {
    const result = dailyMinutes(
      [
        {
          segments: [
            { start: "2026-12-09T18:00:00Z", end: "2026-12-09T19:00:00Z" },
          ],
        },
      ] as any,
      "Asia/Kolkata",
    );
    expect(result["2026-12-09"]).toBe(30);
    expect(result["2026-12-10"]).toBe(30);
  });
  it("excludes paused intervals and counts resumed time", () => {
    expect(
      elapsed(
        {
          segments: [
            { start: "2026-12-10T10:00:00Z", end: "2026-12-10T10:10:00Z" },
          ],
          running_since: "2026-12-10T10:20:00Z",
        } as any,
        Date.parse("2026-12-10T10:25:00Z"),
      ),
    ).toBe(900);
  });
  it("preserves yesterday streak until today qualifies and honours historic goals", () => {
    const goals = [
      { effective_date: "2026-12-01", minutes: 30 },
      { effective_date: "2026-12-10", minutes: 60 },
    ];
    expect(
      streak(
        { "2026-12-08": 30, "2026-12-09": 40, "2026-12-10": 10 },
        goals as any,
        "2026-12-10",
      ),
    ).toBe(2);
    expect(
      streak(
        { "2026-12-08": 30, "2026-12-09": 40, "2026-12-10": 60 },
        goals as any,
        "2026-12-10",
      ),
    ).toBe(3);
  });
  it("avoids floating-point undercounting across multi-segment sessions and computes bestStreak", () => {
    const totals = dailyMinutes(
      [
        {
          segments: [
            { start: "2026-12-10T06:00:00Z", end: "2026-12-10T06:11:40Z" }, // 700s
            { start: "2026-12-10T07:00:00Z", end: "2026-12-10T07:18:20Z" }, // 1100s -> total exactly 30m
          ],
        },
      ] as any,
      "Asia/Kolkata",
    );
    const goals = [{ effective_date: "2026-12-01", minutes: 30 }];
    expect(minutesText(totals["2026-12-10"])).toBe("30m");
    expect(streak(totals, goals as any, "2026-12-10")).toBe(1);
    expect(
      bestStreak(
        {
          "2026-12-01": 30,
          "2026-12-02": 30,
          "2026-12-03": 30,
          "2026-12-09": 30,
        },
        goals as any,
      ),
    ).toBe(3);
    expect(
      hourStreak(
        { "2026-12-09": 65, "2026-12-10": 63, "2026-12-11": 20 },
        "2026-12-11",
        60,
      ),
    ).toBe(2);
    expect(
      streak(
        { "2026-12-09": 65, "2026-12-10": 63 },
        [{ effective_date: "2026-12-01", minutes: 240 }] as any,
        "2026-12-10",
      ),
    ).toBe(0);
  });
  it("uses local calendar dates rather than browser timezone", () =>
    expect(dayKey(new Date("2026-12-09T20:00:00Z"), "Asia/Kolkata")).toBe(
      "2026-12-10",
    ));
  it("only counts completed qualifying April mocks in the target year", () => {
    const mocks = [
      { type: "full", status: "reviewed", completed_date: "2027-04-02" },
      { type: "subject", status: "completed", completed_date: "2027-04-03" },
      { type: "full", status: "planned", completed_date: null },
      { type: "full", status: "completed", completed_date: "2026-04-03" },
    ];
    expect(
      mockStats(
        mocks as any,
        { exam_year: 2027, mock_types: ["full"], mock_target: 20 } as any,
      ),
    ).toEqual({ completed: 1, reviewed: 1, remaining: 19 });
  });
});
describe("input validation", () => {
  it("accepts timestamps with Supabase UTC offsets when pausing a timer", () => {
    expect(() =>
      validateEntity("active_timers", {
        subject_id: null,
        chapter_id: null,
        segments: [
          {
            start: "2026-01-01T10:00:00+00:00",
            end: "2026-01-01T10:05:00.000Z",
          },
        ],
        running_since: null,
        mode: "stopwatch",
        focus_minutes: 25,
        break_minutes: 5,
      }),
    ).not.toThrow();
  });
  it("rejects scores above maximum and impossible answer counts", () => {
    expect(() =>
      validateEntity("mocks", {
        title: "Mock",
        type: "full",
        status: "completed",
        scheduled_date: "2027-04-01",
        completed_date: "2027-04-01",
        score: 220,
        max_score: 200,
        attempted: 20,
        correct: 18,
        incorrect: 4,
        minutes: 60,
      }),
    ).toThrow();
  });
  it("rejects executable shortlist URLs", () =>
    expect(() =>
      validateEntity("college_targets", {
        college: "College",
        course: "BSc",
        url: "javascript:alert(1)",
        year: 2027,
        notes: "",
      }),
    ).toThrow());
  it("requires a source for weightage", () =>
    expect(() =>
      validateEntity("chapters", {
        title: "Chapter",
        subject_id: "x",
        status: "Learning",
        difficulty: "Hard",
        confidence: 2,
        weightage: "High",
        weightage_source: "",
        weightage_kind: "estimate",
        notes: "",
      }),
    ).toThrow());
  it("coerces numeric strings for mock scores and formats sub-minute study durations", () => {
    const parsed = validateEntity("mocks", {
      title: "Mock B",
      type: "full",
      status: "completed",
      scheduled_date: "2027-04-01",
      completed_date: "2027-04-01",
      score: "165.5",
      max_score: "200",
      attempted: 40,
      correct: 35,
      incorrect: 5,
      minutes: 50,
    });
    expect(parsed.score).toBe(165.5);
    expect(parsed.max_score).toBe(200);
    expect(minutesText(0)).toBe("0m");
    expect(minutesText(0.4)).toBe("< 1m");
    expect(minutesText(75)).toBe("1h 15m");
    expect(supportedTimezones()).toContain("Asia/Kolkata");
  });
  it("provides valid, source-cited CUET PCB + English starter chapters with numerical weightage", () => {
    expect(CUET_PCB_CHAPTERS).toHaveLength(46);
    const seen = new Set<string>();
    for (const item of CUET_PCB_CHAPTERS) {
      const key = `${item.subject}:${item.title.toLowerCase()}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      expect(item.weightage_percent).toBeGreaterThan(0);
      expect(item.weightage_percent).toBeLessThanOrEqual(100);
      expect(() =>
        validateEntity("chapters", buildChapterRecord("subj-1", item)),
      ).not.toThrow();
    }
    expect(
      CUET_PCB_CHAPTERS.filter((c) => c.subject === "Biology"),
    ).toHaveLength(13);
    expect(
      CUET_PCB_CHAPTERS.filter((c) => c.subject === "Physics"),
    ).toHaveLength(14);
    expect(
      CUET_PCB_CHAPTERS.filter((c) => c.subject === "Chemistry"),
    ).toHaveLength(10);
    expect(
      CUET_PCB_CHAPTERS.filter((c) => c.subject === "English"),
    ).toHaveLength(9);
  });
  it("provides valid DU B.Sc. college directory entries with multi-source expected cutoffs", () => {
    expect(DU_BSC_COLLEGES.length).toBeGreaterThanOrEqual(30);
    for (const item of DU_BSC_COLLEGES) {
      expect(item.sources.length).toBeGreaterThanOrEqual(2);
      expect(item.cutoffPcb || item.cutoffOther).toBeTruthy();
      expect(() =>
        validateEntity("college_targets", {
          college: item.college,
          course: item.pcbCourses[0] ?? item.pcmCourses[0],
          url: item.url,
          year: 2027,
          notes: formatCollegeNotes(item),
          preference: 1,
        }),
      ).not.toThrow();
    }
  });
});
