import { useState } from "react";
import { FormDialog, options, type Field } from "./FormDialog";
import { ConfirmDelete } from "./UI";
import { useStudy } from "../context/StudyContext";
import type { Kind } from "../domain/types";
export interface Editing {
  kind: Kind;
  value?: Record<string, unknown>;
}
export function EntityEditor({
  editing,
  onClose,
}: {
  editing: Editing;
  onClose: () => void;
}) {
  const { data, workspace, today, save, remove } = useStudy();
  const { kind, value } = editing;
  const [deleting, setDeleting] = useState(false);
  const subjects = data.subjects.map((s) => ({ value: s.id, label: s.name }));
  const chapters = data.chapters.map((c) => ({ value: c.id, label: c.title }));
  const none = { value: "", label: "None" };
  const subject: Field = {
    key: "subject_id",
    label: "Subject",
    type: "select",
    options: [none, ...subjects],
    nullable: true,
  };
  const chapter: Field = {
    key: "chapter_id",
    label: "Chapter",
    type: "select",
    options: (values) => {
      const sid = values.subject_id;
      const filtered = sid
        ? data.chapters.filter((c) => c.subject_id === sid)
        : data.chapters;
      return [none, ...filtered.map((c) => ({ value: c.id, label: c.title }))];
    },
    nullable: true,
  };
  const notes: Field = { key: "notes", label: "Notes", type: "textarea" };
  const title = (label: string): Field => ({
    key: "title",
    label,
    required: true,
  });
  const date = (key: string, label: string, nullable = false): Field => ({
    key,
    label,
    type: "date",
    nullable,
    required: !nullable,
  });
  const number = (key: string, label: string, min = 0, max = 1440): Field => ({
    key,
    label,
    type: "number",
    min,
    max,
    required: true,
  });
  const select = (key: string, label: string, values: string[]): Field => ({
    key,
    label,
    type: "select",
    options: options(values),
  });
  const configs: Record<
    string,
    { name: string; initial: Record<string, unknown>; fields: Field[] }
  > = {
    subjects: {
      name: "subject",
      initial: { name: "", color: "green" },
      fields: [
        { key: "name", label: "Subject name", required: true },
        select("color", "Colour", ["green", "blue", "amber", "purple"]),
      ],
    },
    chapters: {
      name: "chapter",
      initial: {
        subject_id: data.subjects[0]?.id ?? "",
        title: "",
        status: "Not started",
        difficulty: "Medium",
        confidence: 1,
        weightage: "",
        weightage_percent: null,
        weightage_kind: "estimate",
        weightage_source: "",
        weightage_year: null,
        notes: "",
        last_revised: null,
        next_review: null,
      },
      fields: [
        title("Chapter name"),
        { ...subject, required: true, nullable: false, options: subjects },
        select("status", "Status", [
          "Not started",
          "Learning",
          "Practising",
          "Revised",
        ]),
        select("difficulty", "Difficulty", ["Easy", "Medium", "Hard"]),
        number("confidence", "Confidence (1–5)", 1, 5),
        {
          key: "weightage",
          label: "Chapter weightage",
          type: "select",
          options: [
            { value: "", label: "Not sourced yet" },
            ...options(["High", "Medium", "Low"]),
          ],
        },
        {
          key: "weightage_percent",
          label: "Weightage (%)",
          type: "number",
          min: 0,
          max: 100,
          nullable: true,
          hint: "Optional estimated % of paper (0–100).",
        },
        select("weightage_kind", "Weightage basis", [
          "estimate",
          "official",
          "personal",
        ]),
        {
          key: "weightage_source",
          label: "Weightage source / explanation",
          hint: "Required when weightage is set. Include a paper, URL or your reasoning.",
        },
        {
          key: "weightage_year",
          label: "Source exam year",
          type: "number",
          min: 2020,
          max: 2100,
          nullable: true,
        },
        date("last_revised", "Last revised", true),
        date("next_review", "Next revision", true),
        notes,
      ],
    },
    topics: {
      name: "topic",
      initial: {
        chapter_id: data.chapters[0]?.id ?? "",
        title: "",
        done: false,
      },
      fields: [
        title("Topic name"),
        { ...chapter, required: true, nullable: false, options: chapters },
        { key: "done", label: "Completed", type: "checkbox" },
      ],
    },
    tasks: {
      name: "task",
      initial: {
        title: "",
        subject_id: null,
        chapter_id: null,
        due_date: today,
        minutes: 30,
        priority: "Medium",
        done: false,
      },
      fields: [
        title("Task name"),
        subject,
        chapter,
        date("due_date", "Study date"),
        number("minutes", "Planned minutes", 1),
        select("priority", "Priority", ["High", "Medium", "Low"]),
        { key: "done", label: "Completed", type: "checkbox" },
      ],
    },
    test_series: {
      name: "test series",
      initial: { title: "", planned: 20, notes: "" },
      fields: [
        title("Series name"),
        number("planned", "Planned tests", 0, 1000),
        notes,
      ],
    },
    mocks: {
      name: "mock",
      initial: {
        title: `Mock ${data.mocks.length + 1}`,
        series_id: null,
        subject_id: null,
        type: "full",
        status: "completed",
        scheduled_date: today,
        completed_date: today,
        score: null,
        max_score: 200,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        minutes: 60,
        notes: "",
      },
      fields: [
        title("Mock name"),
        {
          key: "series_id",
          label: "Test series",
          type: "select",
          options: [
            none,
            ...data.test_series.map((s) => ({ value: s.id, label: s.title })),
          ],
          nullable: true,
        },
        select("type", "Test type", ["full", "subject"]),
        subject,
        select("status", "Status", ["planned", "completed", "reviewed"]),
        date("scheduled_date", "Scheduled date"),
        date("completed_date", "Completion date", true),
        { key: "score", label: "Score", type: "number", nullable: true },
        number("max_score", "Maximum score", 1, 10000),
        number("attempted", "Attempted questions", 0, 1000),
        number("correct", "Correct answers", 0, 1000),
        number("incorrect", "Incorrect answers", 0, 1000),
        number("minutes", "Time taken (minutes)"),
        notes,
      ],
    },
    mistakes: {
      name: "mistake",
      initial: {
        mock_id: null,
        chapter_id: null,
        question: "",
        explanation: "",
        category: "concept",
        next_review: today,
        resolved: false,
      },
      fields: [
        {
          key: "question",
          label: "Question or concept",
          type: "textarea",
          required: true,
        },
        { key: "explanation", label: "What to remember", type: "textarea" },
        chapter,
        {
          key: "mock_id",
          label: "From mock",
          type: "select",
          options: [
            none,
            ...data.mocks.map((m) => ({ value: m.id, label: m.title })),
          ],
          nullable: true,
        },
        select("category", "Mistake type", ["concept", "careless", "time"]),
        date("next_review", "Review date"),
        { key: "resolved", label: "Resolved", type: "checkbox" },
      ],
    },
    college_targets: {
      name: "college",
      initial: {
        college: "",
        course: "",
        url: "",
        year: workspace.exam_year,
        notes: "",
        preference: 1,
      },
      fields: [
        { key: "college", label: "College name", required: true },
        { key: "course", label: "Course", required: true },
        {
          key: "url",
          label: "Official course / eligibility link",
          type: "url",
          hint: "Optional. Include https:// or http://.",
        },
        {
          key: "year",
          label: "Admission year",
          type: "number",
          min: 2020,
          max: 2100,
          required: true,
        },
        number("preference", "Preference order", 1, 100),
        notes,
      ],
    },
    daily_goal_history: {
      name: "goal",
      initial: { effective_date: today, minutes: 90 },
      fields: [
        date("effective_date", "Applies from"),
        number("minutes", "Daily goal (minutes)", 1),
      ],
    },
  };
  const config = configs[kind];
  if (!config) return null;
  // Only these fields show up front; everything else sits under "More details".
  const quickFields: Partial<Record<Kind, string[]>> = {
    chapters: ["title", "subject_id", "status"],
    topics: ["title", "chapter_id"],
    tasks: ["title", "subject_id", "due_date", "minutes"],
    mocks: ["title", "type", "subject_id", "status", "score", "max_score"],
    mistakes: ["question", "chapter_id", "category"],
    college_targets: ["college", "course"],
  };
  const quick = quickFields[kind];
  const fields = quick
    ? config.fields.map((f) => ({ ...f, advanced: !quick.includes(f.key) }))
    : config.fields;
  if (deleting && value?.id)
    return (
      <ConfirmDelete
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          await remove(
            kind,
            value as unknown as import("../domain/types").Base,
          );
          onClose();
        }}
      />
    );
  return (
    <FormDialog
      title={`${value?.id ? "Edit" : "Add"} ${config.name}`}
      initial={{
        ...config.initial,
        ...value,
        ...(kind === "mocks" && value?.id && value.status === "planned"
          ? { completed_date: null }
          : {}),
      }}
      fields={fields}
      saveLabel={`Save ${config.name}`}
      onClose={onClose}
      onDelete={value?.id ? () => setDeleting(true) : undefined}
      onSave={(v) =>
        save(
          kind,
          kind === "mocks"
            ? {
                ...v,
                completed_date:
                  v.status === "planned" ? null : (v.completed_date ?? today),
              }
            : v,
        )
      }
    />
  );
}
