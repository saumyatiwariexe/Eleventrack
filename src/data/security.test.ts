import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
const a = "11111111-1111-4111-8111-111111111111",
  b = "22222222-2222-4222-8222-222222222222",
  c = "33333333-3333-4333-8333-333333333333";
let db: PGlite, w: string, other: string;
async function as(user: string) {
  await db.exec(
    `reset role; set role authenticated; select set_config('request.jwt.claim.sub','${user}',false);`,
  );
}
async function scalar(sql: string, params?: unknown[]) {
  const result = await db.query<Record<string, any>>(sql, params);
  return Object.values(result.rows[0] ?? {})[0];
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated; insert into auth.users values ('${a}','a@example.com',now()),('${b}','b@example.com',now()),('${c}','c@example.com',now());`,
  );
  await db.exec(readFileSync("supabase/migrations/001_initial.sql", "utf8"));
  await db.exec(
    readFileSync("supabase/migrations/002_production_hardening.sql", "utf8"),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/003_english_and_weightage_percent.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/004_history_and_anon_hardening.sql",
      "utf8",
    ),
  );
  await as(a);
  w = await scalar(`select public.create_workspace('Learner',2027,90)`);
  await as(c);
  other = await scalar(`select public.create_workspace('Other',2027,60)`);
}, 30000);
afterAll(async () => {
  await db?.close();
});
describe("database security", () => {
  it("does not expose another workspace to an unrelated account", async () => {
    await as(b);
    expect(await scalar("select count(*)::int from public.workspaces")).toBe(0);
    expect(await scalar("select count(*)::int from public.subjects")).toBe(0);
  });
  it("blocks membership self-grants and cross-workspace inserts", async () => {
    await as(b);
    await expect(
      db.query("insert into public.workspace_members values($1,$2,$3)", [
        w,
        b,
        "b@example.com",
      ]),
    ).rejects.toThrow();
    await expect(
      db.query(
        "insert into public.subjects(id,workspace_id,name,color) values(gen_random_uuid(),$1,'Intrusion','green')",
        [w],
      ),
    ).rejects.toThrow();
  });
  it("requires the invited email and accepts each token only once", async () => {
    await as(a);
    const token = await scalar("select public.create_invite($1,$2)", [
      w,
      "b@example.com",
    ]);
    await as(c);
    await expect(
      db.query("select public.accept_invite($1)", [token]),
    ).rejects.toThrow();
    await as(b);
    expect(await scalar("select public.accept_invite($1)", [token])).toBe(w);
    await expect(
      db.query("select public.accept_invite($1)", [token]),
    ).rejects.toThrow();
    expect(await scalar("select count(*)::int from public.subjects")).toBe(4);
  });
  it("allows either member to edit while enforcing composite foreign keys", async () => {
    await as(c);
    const foreignSubject = await scalar(
      "select id from public.subjects limit 1",
    );
    await as(b);
    await expect(
      db.query(
        "insert into public.chapters(id,workspace_id,subject_id,title) values(gen_random_uuid(),$1,$2,'Wrong workspace')",
        [w, foreignSubject],
      ),
    ).rejects.toThrow();
    const subject = await scalar("select id from public.subjects limit 1");
    await db.query(
      "update public.subjects set name='Biology edited' where id=$1",
      [subject],
    );
    await as(a);
    expect(
      await scalar("select version from public.subjects where id=$1", [
        subject,
      ]),
    ).toBe(2);
  });
  it("does not allow clients to forge audit records", async () => {
    await as(a);
    await expect(
      db.query(
        "insert into public.activity_log(workspace_id,entity,action,actor_id) values($1,'fake','INSERT',$2)",
        [w, b],
      ),
    ).rejects.toThrow();
  });
  it("rejects a chapter paired with a different subject in the same workspace", async () => {
    await as(a);
    const subjects = await db.query<{ id: string }>(
      "select id from public.subjects order by id",
    );
    const ch = crypto.randomUUID();
    await db.query(
      "insert into public.chapters(id,workspace_id,subject_id,title) values($1,$2,$3,'Biology chapter')",
      [ch, w, subjects.rows[0].id],
    );
    await expect(
      db.query(
        "insert into public.tasks(id,workspace_id,title,subject_id,chapter_id,due_date,minutes) values(gen_random_uuid(),$1,'Mismatch',$2,$3,current_date,30)",
        [w, subjects.rows[1].id, ch],
      ),
    ).rejects.toThrow();
  });
  it("rejects future timer start times", async () => {
    await as(a);
    await expect(
      db.query(
        "insert into public.active_timers(id,workspace_id,running_since,mode) values(gen_random_uuid(),$1,now()+interval '2 days','stopwatch')",
        [w],
      ),
    ).rejects.toThrow();
  });
  it("prevents deleting the final member", async () => {
    await as(c);
    await expect(
      db.query("select public.remove_member($1,$2)", [other, c]),
    ).rejects.toThrow(/at least one/);
  });
  it("saves a timer exactly once even when completion is retried", async () => {
    await as(a);
    const timer = crypto.randomUUID();
    await db.query(
      "insert into public.active_timers(id,workspace_id,segments,running_since,mode,focus_minutes,break_minutes) values($1,$2,'[]',now()-interval '1 minute','stopwatch',25,5)",
      [timer, w],
    );
    await db.query("select public.finish_timer($1,$2,1)", [w, timer]);
    await db.query("select public.finish_timer($1,$2,1)", [w, timer]);
    expect(
      await scalar(
        "select count(*)::int from public.study_sessions where id=$1",
        [timer],
      ),
    ).toBe(1);
    expect(await scalar("select count(*)::int from public.active_timers")).toBe(
      0,
    );
  });
  it("revokes access immediately after removing a member", async () => {
    await as(a);
    await db.query("select public.remove_member($1,$2)", [w, b]);
    await as(b);
    expect(await scalar("select count(*)::int from public.subjects")).toBe(0);
    await expect(
      db.query("select public.create_invite($1,$2)", [w, "c@example.com"]),
    ).rejects.toThrow();
  });
  it("supports 100-char learner names, trimmed invites, and invite revocation", async () => {
    await as(a);
    const longName = "A".repeat(100);
    const wLong = await scalar("select public.create_workspace($1,2027,90)", [
      longName,
    ]);
    expect(wLong).toBeTruthy();
    const token = await scalar("select public.create_invite($1,$2)", [
      wLong,
      "b@example.com",
    ]);
    const pending = await db.query<{ id: string; email: string }>(
      "select id, email from public.get_pending_invites($1)",
      [wLong],
    );
    expect(pending.rows).toHaveLength(1);
    expect(pending.rows[0].email).toBe("b@example.com");
    await as(b);
    await expect(
      db.query("select * from public.get_pending_invites($1)", [wLong]),
    ).rejects.toThrow();
    await expect(
      db.query("select public.revoke_invite($1,$2)", [wLong, pending.rows[0].id]),
    ).rejects.toThrow();
    await as(a);
    await db.query("select public.revoke_invite($1,$2)", [
      wLong,
      pending.rows[0].id,
    ]);
    const afterRevoke = await db.query(
      "select id from public.get_pending_invites($1)",
      [wLong],
    );
    expect(afterRevoke.rows).toHaveLength(0);
    const token2 = await scalar("select public.create_invite($1,$2)", [
      wLong,
      "b@example.com",
    ]);
    await as(b);
    expect(await scalar("select public.accept_invite($1)", [`  ${token2} \n`])).toBe(
      wLong,
    );
    await expect(
      db.query("select public.accept_invite($1)", [token]),
    ).rejects.toThrow();
  });
  it("enforces bounds and source requirement on chapter weightage_percent", async () => {
    await as(a);
    const subject = await scalar("select id from public.subjects limit 1");
    await expect(
      db.query(
        "insert into public.chapters(id,workspace_id,subject_id,title,weightage_percent) values(gen_random_uuid(),$1,$2,'Unsourced percent',10)",
        [w, subject],
      ),
    ).rejects.toThrow();
    await expect(
      db.query(
        "insert into public.chapters(id,workspace_id,subject_id,title,weightage_percent,weightage_source) values(gen_random_uuid(),$1,$2,'Out of bounds',105,'NTA')",
        [w, subject],
      ),
    ).rejects.toThrow();
    await expect(
      db.query(
        "insert into public.chapters(id,workspace_id,subject_id,title,weightage_percent,weightage_source) values(gen_random_uuid(),$1,$2,'Valid percent',12.5,'NTA CUET past-paper estimate')",
        [w, subject],
      ),
    ).resolves.toBeDefined();
  });
  it("gives the anon role no table access after 004", async () => {
    await db.exec("reset role; grant all on public.subjects to anon; set role anon;");
    await db.exec("reset role;");
    await db.exec(readFileSync("supabase/migrations/004_history_and_anon_hardening.sql", "utf8"));
    await db.exec("set role anon;");
    await expect(db.query("select count(*) from public.subjects")).rejects.toThrow();
    await as(a);
  });
});
