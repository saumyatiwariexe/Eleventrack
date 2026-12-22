import { supabase } from "./supabase";
import { loadAll } from "./pagination";
import {
  emptyData,
  kinds,
  type Kind,
  type Base,
  type Chapter,
  type CollegeTarget,
  type EntityMap,
  type StudyData,
  type Subject,
  type Workspace,
} from "../domain/types";
import { validateEntity } from "../domain/validation";
import { CUET_PCB_CHAPTERS, buildChapterRecord } from "./cuetSyllabus";
import {
  DU_BSC_COLLEGES,
  formatCollegeNotes,
  type DuBscCollege,
} from "./duColleges";

const conflict =
  "This record changed on another device. Reload and try again; your form is still here.";

function client() {
  if (!supabase) {
    throw new Error(
      "Supabase is not configured. Check your environment variables.",
    );
  }
  return supabase;
}

function failure(error: { message: string; code?: string } | null) {
  if (error) {
    if (error.code === "23503")
      throw new Error(
        "This record is still linked to study history. Reassign or remove those links first.",
      );
    if (error.code === "23505")
      throw new Error(
        "This item already exists, or another timer is active. Reload to see the latest data.",
      );
    throw new Error(error.message);
  }
}

export class Repository {
  async workspaces(): Promise<Workspace[]> {
    const { data, error } = await client().from("workspaces").select("*");
    failure(error);
    return data ?? [];
  }

  async load(w: string): Promise<StudyData> {
    const db = client();
    const result = emptyData();
    await Promise.all(
      kinds.map(async (k) => {
        (result[k] as unknown[]) = await loadAll(async (from, to) => {
          const { data, error } = await db
            .from(k)
            .select("*")
            .eq("workspace_id", w)
            .order("id")
            .range(from, to);
          failure(error);
          return data ?? [];
        });
      }),
    );
    return result;
  }

  async save<K extends Kind>(
    kind: K,
    w: string,
    value: Partial<EntityMap[K]> & Record<string, unknown>,
  ): Promise<void> {
    const db = client();
    const clean = validateEntity(kind, value);
    const id = value.id ?? crypto.randomUUID();
    if (value.id) {
      const { data, error } = await db
        .from(kind)
        .update(clean)
        .eq("id", id)
        .eq("workspace_id", w)
        .eq("version", value.version)
        .select("id");
      failure(error);
      if (!data?.length) throw new Error(conflict);
    } else {
      const { error } = await db
        .from(kind)
        .insert({ ...clean, id, workspace_id: w });
      failure(error);
    }
  }

  /** Insert a new record and return its id (used for undo after quick logs). */
  async create<K extends Kind>(
    kind: K,
    w: string,
    value: Record<string, unknown>,
  ): Promise<string> {
    const clean = validateEntity(kind, value);
    const id = crypto.randomUUID();
    const { error } = await client()
      .from(kind)
      .insert({ ...clean, id, workspace_id: w });
    failure(error);
    return id;
  }

  async remove(kind: Kind, record: Base) {
    const { data, error } = await client()
      .from(kind)
      .delete()
      .eq("workspace_id", record.workspace_id)
      .eq("id", record.id)
      .eq("version", record.version)
      .select("id");
    failure(error);
    if (!data?.length) throw new Error(conflict);
  }

  async finishTimer(w: string, id: string, version: number) {
    const { error } = await client().rpc("finish_timer", {
      w,
      timer_id: id,
      expected_version: version,
    });
    failure(error);
  }

  async updateWorkspace(workspace: Workspace) {
    const { error } = await client().rpc("update_workspace", {
      w: workspace.id,
      expected_version: workspace.version,
      learner: workspace.learner_name,
      target_year: workspace.exam_year,
      target_date: workspace.exam_date,
      tz: workspace.timezone,
      target_mocks: workspace.mock_target,
      types: workspace.mock_types,
    });
    failure(error);
  }

  async completeReview(
    w: string,
    kind: "chapters" | "mistakes",
    id: string,
    version: number,
    next: string | null,
    notes: string,
    resolved: boolean,
  ) {
    const { error } = await client().rpc("complete_review", {
      w,
      target_kind: kind,
      target_id: id,
      expected_version: version,
      next_date: next,
      review_notes: notes,
      is_resolved: resolved,
    });
    failure(error);
  }

  async importCuetChapters(
    w: string,
    subjects: Pick<Subject, "id" | "name">[],
    existingChapters: Pick<
      Chapter,
      "id" | "subject_id" | "title" | "version" | "weightage_percent"
    >[],
  ): Promise<{ added: number; updated: number; skipped: number }> {
    const db = client();
    const subjectIds = new Map(
      subjects.map((s) => [s.name.trim().toLowerCase(), s.id]),
    );
    const subjectColors: Record<string, Subject["color"]> = {
      biology: "green",
      physics: "blue",
      chemistry: "amber",
      english: "purple",
    };
    const missingSubjects: Record<string, unknown>[] = [];
    for (const name of ["Biology", "Physics", "Chemistry", "English"] as const) {
      const key = name.toLowerCase();
      if (!subjectIds.has(key)) {
        const id = crypto.randomUUID();
        subjectIds.set(key, id);
        missingSubjects.push({
          id,
          workspace_id: w,
          name,
          color: subjectColors[key],
        });
      }
    }
    if (missingSubjects.length > 0) {
      const { error } = await db.from("subjects").insert(missingSubjects);
      failure(error);
    }

    const existingByKey = new Map(
      existingChapters.map((c) => [
        `${c.subject_id}:${c.title.trim().toLowerCase()}`,
        c,
      ]),
    );
    const rows: Record<string, unknown>[] = [];
    const updates: Array<{
      id: string;
      version: number;
      patch: Record<string, unknown>;
    }> = [];
    let skipped = 0;

    for (const item of CUET_PCB_CHAPTERS) {
      const subjectId = subjectIds.get(item.subject.toLowerCase());
      if (!subjectId) {
        skipped++;
        continue;
      }
      const key = `${subjectId}:${item.title.trim().toLowerCase()}`;
      const existing = existingByKey.get(key);
      if (existing) {
        if (existing.weightage_percent == null) {
          const built = buildChapterRecord(subjectId, item);
          updates.push({
            id: existing.id,
            version: existing.version,
            patch: {
              weightage: built.weightage,
              weightage_percent: built.weightage_percent,
              weightage_kind: built.weightage_kind,
              weightage_source: built.weightage_source,
              weightage_year: built.weightage_year,
            },
          });
        } else {
          skipped++;
        }
        continue;
      }
      const clean = validateEntity(
        "chapters",
        buildChapterRecord(subjectId, item),
      );
      rows.push({
        ...clean,
        id: crypto.randomUUID(),
        workspace_id: w,
      });
      existingByKey.set(key, {
        id: "",
        subject_id: subjectId,
        title: item.title,
        version: 1,
        weightage_percent: item.weightage_percent,
      });
    }

    if (rows.length > 0) {
      const { error } = await db.from("chapters").insert(rows);
      failure(error);
    }
    for (const u of updates) {
      const { error } = await db
        .from("chapters")
        .update(u.patch)
        .eq("id", u.id)
        .eq("workspace_id", w)
        .eq("version", u.version);
      failure(error);
    }

    return { added: rows.length, updated: updates.length, skipped };
  }

  async importDuColleges(
    w: string,
    examYear: number,
    existing: Pick<CollegeTarget, "college" | "preference">[],
    colleges: DuBscCollege[] = DU_BSC_COLLEGES.filter((c) => c.pcbEligible),
  ): Promise<number> {
    const db = client();
    const existingNames = new Set(
      existing.map((c) => c.college.trim().toLowerCase()),
    );
    let nextPref = existing.reduce(
      (max, c) => Math.max(max, c.preference),
      0,
    );
    const rows: Record<string, unknown>[] = [];
    for (const item of colleges) {
      if (existingNames.has(item.college.trim().toLowerCase())) continue;
      nextPref = Math.min(100, nextPref + 1);
      const primaryCourse =
        item.pcbCourses[0] ?? item.pcmCourses[0] ?? "B.Sc.";
      const clean = validateEntity("college_targets", {
        college: item.college,
        course: primaryCourse,
        url: item.url,
        year: examYear,
        notes: formatCollegeNotes(item),
        preference: nextPref,
      });
      rows.push({
        ...clean,
        id: crypto.randomUUID(),
        workspace_id: w,
      });
      existingNames.add(item.college.trim().toLowerCase());
    }
    if (rows.length > 0) {
      const { error } = await db.from("college_targets").insert(rows);
      failure(error);
    }
    return rows.length;
  }
}
