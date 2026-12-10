import { supabase } from "./supabase";
import { loadAll } from "./pagination";
import {
  emptyData,
  kinds,
  type Kind,
  type Base,
  type EntityMap,
  type StudyData,
  type Workspace,
} from "../domain/types";
import { validateEntity } from "../domain/validation";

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
}
