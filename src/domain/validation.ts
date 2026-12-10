import { z } from "zod";
import type { Kind } from "./types";
const text = z.string().trim().min(1, "Please enter a value").max(200);
const id = z.string().nullable().default(null);
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date")
  .refine(
    (v) => !isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v),
    "Choose a valid date",
  );
const nullableDate = date.nullable().default(null);
const notes = z.string().max(10000).default("");
const segment = z
  .object({
    start: z.string().datetime({ offset: true }),
    end: z.string().datetime({ offset: true }),
  })
  .refine(
    (s) =>
      Date.parse(s.end) > Date.parse(s.start) &&
      Date.parse(s.end) - Date.parse(s.start) <= 86400000 &&
      Date.parse(s.end) <= Date.now() + 60000,
    "Sessions must have a positive duration under 24 hours and end in the past",
  );
const segments = z
  .array(segment)
  .max(500)
  .refine(
    (a) =>
      a.every(
        (s, i) => i === 0 || Date.parse(s.start) >= Date.parse(a[i - 1].end),
      ),
    "Study intervals cannot overlap",
  );
const links = { subject_id: id, chapter_id: id };
const schemas: Record<Kind, z.ZodTypeAny> = {
  subjects: z.object({
    name: text,
    color: z.enum(["green", "blue", "amber", "purple"]),
  }),
  chapters: z
    .object({
      subject_id: text,
      title: text,
      status: z.enum(["Not started", "Learning", "Practising", "Revised"]),
      difficulty: z.enum(["Easy", "Medium", "Hard"]),
      confidence: z.coerce.number().int().min(1).max(5),
      weightage: z.enum(["", "High", "Medium", "Low"]),
      weightage_percent: z
        .preprocess(
          (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
          z.number().min(0).max(100).nullable(),
        )
        .default(null),
      weightage_kind: z.enum(["estimate", "official", "personal"]),
      weightage_source: notes,
      weightage_year: z
        .number()
        .int()
        .min(2020)
        .max(2100)
        .nullable()
        .default(null),
      notes,
      last_revised: nullableDate,
      next_review: nullableDate,
    })
    .refine(
      (v) =>
        (!v.weightage && v.weightage_percent === null) ||
        v.weightage_source.trim().length > 0,
      {
        message: "Add a source or explanation for this weightage",
        path: ["weightage_source"],
      },
    ),
  topics: z.object({
    chapter_id: text,
    title: text,
    done: z.boolean().default(false),
  }),
  tasks: z.object({
    title: text,
    ...links,
    due_date: date,
    minutes: z.number().int().min(1).max(1440),
    priority: z.enum(["High", "Medium", "Low"]),
    done: z.boolean(),
  }),
  study_sessions: z.object({
    ...links,
    segments: segments.refine(
      (a) => a.length > 0,
      "Record some study time first",
    ),
    notes,
  }),
  active_timers: z.object({
    ...links,
    segments,
    running_since: z.string().datetime({ offset: true }).nullable(),
    mode: z.enum(["stopwatch", "pomodoro"]),
    focus_minutes: z.number().int().min(1).max(180),
    break_minutes: z.number().int().min(1).max(60),
  }),
  daily_goal_history: z.object({
    effective_date: date,
    minutes: z.number().int().min(1).max(1440),
  }),
  test_series: z.object({
    title: text,
    planned: z.number().int().min(0).max(1000),
    notes,
  }),
  mocks: z
    .object({
      title: text,
      series_id: id,
      subject_id: id,
      type: z.enum(["full", "subject"]),
      status: z.enum(["planned", "completed", "reviewed"]),
      scheduled_date: date,
      completed_date: nullableDate,
      score: z
        .preprocess(
          (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
          z.number().nullable(),
        )
        .default(null),
      max_score: z.coerce.number().positive(),
      attempted: z.number().int().nonnegative(),
      correct: z.number().int().nonnegative(),
      incorrect: z.number().int().nonnegative(),
      minutes: z.number().int().min(0).max(1440),
      notes,
    })
    .refine((v) => v.score === null || Math.abs(v.score) <= v.max_score, {
      message: "Score must be between negative maximum and maximum score",
      path: ["score"],
    })
    .refine((v) => v.correct + v.incorrect <= v.attempted, {
      message:
        "Correct and incorrect answers cannot exceed attempted questions",
      path: ["attempted"],
    })
    .refine(
      (v) => v.status === "planned" || (v.completed_date && v.score !== null),
      {
        message: "Completed mocks need a completion date and score",
        path: ["completed_date"],
      },
    )
    .refine((v) => v.type === "full" || v.subject_id, {
      message: "Choose a subject for a subject test",
      path: ["subject_id"],
    }),
  mistakes: z.object({
    mock_id: id,
    chapter_id: id,
    question: z.string().trim().min(1).max(4000),
    explanation: notes,
    category: z.enum(["concept", "careless", "time"]),
    next_review: date,
    resolved: z.boolean(),
  }),
  revision_reviews: z
    .object({
      chapter_id: id,
      mistake_id: id,
      reviewed_date: date,
      next_review: nullableDate,
      notes,
    })
    .refine(
      (v) => Boolean(v.chapter_id) !== Boolean(v.mistake_id),
      "Choose one review target",
    ),
  college_targets: z.object({
    college: text,
    course: text,
    url: z.string().refine(
      (v) =>
        v === "" ||
        (/^https?:\/\//.test(v) &&
          (() => {
            try {
              return !!new URL(v).hostname;
            } catch {
              return false;
            }
          })()),
      "Use a full https:// or http:// link",
    ),
    year: z.number().int().min(2020).max(2100),
    notes,
    preference: z.number().int().min(1).max(100).default(1),
  }),
};
export function validateEntity(
  kind: Kind,
  value: unknown,
): Record<string, unknown> {
  const parsed = schemas[kind].safeParse(value);
  if (!parsed.success)
    throw new Error(parsed.error.issues.map((i) => i.message).join(". "));
  return parsed.data;
}
