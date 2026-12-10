import { useCallback, useEffect, useMemo, useState } from "react";
import { Users, Copy, Plus, Check, Trash2 } from "lucide-react";
import { useStudy } from "../context/StudyContext";
import { supabase } from "../data/supabase";
import { goalFor, addDays, supportedTimezones } from "../domain/logic";
import { PageHeading, Badge, Modal } from "../components/UI";
import type { Activity, Member, PendingInvite } from "../domain/types";

export function Settings({ onNewWorkspace }: { onNewWorkspace: () => void }) {
  const { workspace, data, today, repo, act, busy, save, remove, syncVersion } =
    useStudy();
  const timezones = useMemo(() => supportedTimezones(), []);
  const [learner, setLearner] = useState(workspace.learner_name),
    [year, setYear] = useState(workspace.exam_year),
    [date, setDate] = useState(workspace.exam_date ?? ""),
    [timezone, setTimezone] = useState(workspace.timezone),
    [mockTarget, setMockTarget] = useState(workspace.mock_target),
    [includeSubject, setIncludeSubject] = useState(
      workspace.mock_types.includes("subject"),
    ),
    [dirty, setDirty] = useState(false),
    [baseline, setBaseline] = useState(workspace),
    [minutes, setMinutes] = useState(goalFor(data.daily_goal_history, today)),
    [effective, setEffective] = useState(addDays(today, 1)),
    [email, setEmail] = useState(""),
    [invite, setInvite] = useState(""),
    [joinCode, setJoinCode] = useState(
      sessionStorage.getItem("eleventrack.invite") ?? "",
    ),
    [error, setError] = useState(""),
    [members, setMembers] = useState<Member[]>([]),
    [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]),
    [activity, setActivity] = useState<Activity[]>([]),
    [removeMember, setRemoveMember] = useState<Member | null>(null),
    [copied, setCopied] = useState(false);

  const syncForm = useCallback((w: typeof workspace) => {
    setBaseline(w);
    setLearner(w.learner_name);
    setYear(w.exam_year);
    setDate(w.exam_date ?? "");
    setTimezone(w.timezone);
    setMockTarget(w.mock_target);
    setIncludeSubject(w.mock_types.includes("subject"));
    setDirty(false);
  }, []);

  useEffect(() => {
    if (!dirty || workspace.id !== baseline.id) {
      syncForm(workspace);
    }
  }, [workspace, dirty, baseline.id, syncForm]);

  const loadMembers = useCallback(async () => {
    if (!supabase) return;
    const [m, a, p] = await Promise.all([
      supabase
        .from("workspace_members")
        .select("*")
        .eq("workspace_id", workspace.id),
      supabase
        .from("activity_log")
        .select("*")
        .eq("workspace_id", workspace.id)
        .order("created_at", { ascending: false })
        .limit(10),
      supabase.rpc("get_pending_invites", { w: workspace.id }),
    ]);
    if (m.error || a.error) {
      setError(m.error?.message ?? a.error!.message);
      return;
    }
    setMembers(m.data ?? []);
    setActivity(a.data ?? []);
    if (!p.error) setPendingInvites((p.data as PendingInvite[]) ?? []);
  }, [workspace.id]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers, syncVersion]);

  const run = async (fn: () => Promise<unknown>, message?: string) => {
    setError("");
    try {
      await act(fn, message);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  };

  return (
    <>
      <PageHeading
        title="Your space, your pace."
        description="Set your goals and manage who you’re sharing the journey with."
      />
      <div className="settings-grid">
        <section className="panel">
          <h2>Study workspace</h2>
          {dirty && workspace.version !== baseline.version && (
            <div className="setup-note">
              Settings changed since this form was opened.{" "}
              <button
                type="button"
                className="text-button"
                onClick={() => syncForm(workspace)}
              >
                Load latest settings
              </button>
            </div>
          )}
          <p className="muted">These settings are shared with every member.</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await run(
                () =>
                  repo.updateWorkspace({
                    ...baseline,
                    learner_name: learner,
                    name: `${learner.trim()}'s preparation`,
                    exam_year: year,
                    exam_date: date || null,
                    timezone,
                    mock_target: mockTarget,
                    mock_types: includeSubject ? ["full", "subject"] : ["full"],
                  }),
                "Workspace settings saved",
              );
              if (ok) setDirty(false);
            }}
          >
            <label className="field">
              <span>Learner’s name</span>
              <input
                required
                maxLength={100}
                value={learner}
                onChange={(e) => {
                  setLearner(e.target.value);
                  setDirty(true);
                }}
              />
            </label>
            <div className="form-grid">
              <label className="field">
                <span>Target exam year</span>
                <input
                  type="number"
                  required
                  min={2020}
                  max={2100}
                  value={year}
                  onChange={(e) => {
                    setYear(Number(e.target.value));
                    setDirty(true);
                  }}
                />
              </label>
              <label className="field">
                <span>Exam date (optional)</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setDirty(true);
                  }}
                />
              </label>
            </div>
            <label className="field">
              <span>Study timezone</span>
              <select
                value={timezone}
                onChange={(e) => {
                  setTimezone(e.target.value);
                  setDirty(true);
                }}
              >
                {timezones.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <small>
                Changing timezone recalculates the calendar dates of saved study
                sessions.
              </small>
            </label>
            <label className="field">
              <span>April mock target</span>
              <input
                type="number"
                required
                min={1}
                max={365}
                value={mockTarget}
                onChange={(e) => {
                  setMockTarget(Number(e.target.value));
                  setDirty(true);
                }}
              />
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={includeSubject}
                onChange={(e) => {
                  setIncludeSubject(e.target.checked);
                  setDirty(true);
                }}
              />
              Include subject tests in the April goal
            </label>
            <button className="button primary" disabled={busy}>
              Save workspace
            </button>
          </form>
        </section>
        <div className="settings-stack">
          <section className="panel">
            <h2>A sustainable daily goal</h2>
            <p className="muted">
              Current goal: {goalFor(data.daily_goal_history, today)} minutes.
              New goals apply from a future date; past streaks keep their
              original goals.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setError("");
                if (effective <= today) {
                  setError("Choose tomorrow or a later date for a new goal.");
                  return;
                }
                const existing = data.daily_goal_history.find(
                  (g) => g.effective_date === effective,
                );
                void save("daily_goal_history", {
                  ...existing,
                  effective_date: effective,
                  minutes,
                }).catch((err) => setError((err as Error).message));
              }}
            >
              <div className="form-grid">
                <label className="field">
                  <span>Minutes per day</span>
                  <input
                    type="number"
                    min={1}
                    max={1440}
                    required
                    value={minutes}
                    onChange={(e) => setMinutes(Number(e.target.value))}
                  />
                </label>
                <label className="field">
                  <span>Applies from</span>
                  <input
                    type="date"
                    min={addDays(today, 1)}
                    required
                    value={effective}
                    onChange={(e) => setEffective(e.target.value)}
                  />
                </label>
              </div>
              <button className="button" disabled={busy}>
                Set daily goal
              </button>
            </form>
            {data.daily_goal_history
              .filter((g) => g.effective_date > today)
              .sort((a, b) => a.effective_date.localeCompare(b.effective_date))
              .map((g) => (
                <div className="history-row" key={g.id}>
                  <span>
                    {g.minutes} min from {g.effective_date}
                  </span>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Cancel scheduled goal for ${g.effective_date}`}
                    disabled={busy}
                    onClick={() =>
                      void remove("daily_goal_history", g).catch(() => {})
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
          </section>
          <section className="panel">
            <h2>Room for another journey</h2>
            <p className="muted">
              Start your own preparation later, with its own subjects, goals and
              progress.
            </p>
            <button className="button" onClick={onNewWorkspace}>
              <Plus size={16} />
              New study workspace
            </button>
          </section>
        </div>
      </div>
      <section className="panel spaced">
        <div className="section-title">
          <h2>
            <Users size={21} />
            Studying, together
          </h2>
          <Badge color="green">Equal editing access</Badge>
        </div>
        <p className="muted">
          Members can edit all study data and manage sharing. Each person keeps
          their own login and password.
        </p>
        <div className="member-list">
          {members.map((m) => (
            <div key={m.user_id}>
              <span className="avatar">
                {m.email[0]?.toUpperCase() ?? "?"}
              </span>
              <strong>{m.email}</strong>
              <Badge>Editor</Badge>
              <button
                className="icon-button"
                disabled={members.length <= 1}
                aria-label={`Remove ${m.email}`}
                onClick={() => setRemoveMember(m)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
        <form
          className="invite-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(async () => {
              const { data, error } = await supabase!.rpc("create_invite", {
                w: workspace.id,
                invite_email: email.trim(),
              });
              if (error) throw error;
              setInvite(String(data));
              setEmail("");
              setCopied(false);
            }, "Invitation created. Share it directly.");
            if (ok) await loadMembers();
          }}
        >
          <label className="field">
            <span>Invite by email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="partner@example.com"
            />
          </label>
          <button className="button primary" disabled={busy}>
            Create invitation
          </button>
        </form>
        <small className="muted">
          You’ll get a code to share yourself. It expires in 7 days and works
          only for this verified email.
        </small>
        {invite && (
          <div className="invite-result">
            <label className="field">
              <span>Invitation code</span>
              <input readOnly value={invite} />
            </label>
            <button
              className="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    `${location.origin}/?invite=${encodeURIComponent(invite)}`,
                  );
                  setCopied(true);
                } catch {
                  setError(
                    "Could not copy. Select and copy the invitation code above.",
                  );
                }
              }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? "Copied link" : "Copy invitation link"}
            </button>
          </div>
        )}
        {pendingInvites.length > 0 && (
          <div className="spaced">
            <h3>Pending invitations</h3>
            {pendingInvites.map((p) => (
              <div className="history-row" key={p.id}>
                <span>{p.email}</span>
                <small>
                  Expires{" "}
                  {new Date(p.expires_at).toLocaleDateString("en-IN", {
                    timeZone: workspace.timezone,
                  })}
                </small>
                <button
                  type="button"
                  className="text-button danger-text"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await run(async () => {
                      const { error } = await supabase!.rpc("revoke_invite", {
                        w: workspace.id,
                        invite_id: p.id,
                      });
                      if (error) throw error;
                    }, "Invitation revoked");
                    if (ok) await loadMembers();
                  }}
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        )}
        <details className="join-details">
          <summary>Have an invitation to another workspace?</summary>
          <label className="field">
            <span>Invitation code to accept</span>
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
            />
          </label>
          <button
            className="button"
            disabled={busy || !joinCode.trim()}
            onClick={() =>
              void run(async () => {
                const { error } = await supabase!.rpc("accept_invite", {
                  token: joinCode.trim(),
                });
                if (error) throw error;
                setJoinCode("");
                sessionStorage.removeItem("eleventrack.invite");
              }, "Workspace joined. Use the workspace selector to switch.")
            }
          >
            Accept invitation
          </button>
        </details>
      </section>
      {activity.length > 0 && (
        <section className="panel spaced">
          <h2>Recent changes</h2>
          {activity.map((a) => (
            <div className="history-row" key={a.id}>
              <span>
                {members.find((m) => m.user_id === a.actor_id)?.email ??
                  "Former member"}
              </span>
              <span>
                {a.action.toLowerCase()} · {a.entity.replaceAll("_", " ")}
              </span>
              <small>
                {new Date(a.created_at).toLocaleString("en-IN", {
                  timeZone: workspace.timezone,
                })}
              </small>
            </div>
          ))}
        </section>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {removeMember && (
        <Modal
          title="Remove workspace access?"
          onClose={() => setRemoveMember(null)}
        >
          <p>
            {removeMember.email} will no longer be able to read or edit this
            workspace. Their study entries remain.
          </p>
          <div className="form-actions">
            <button className="button" onClick={() => setRemoveMember(null)}>
              Cancel
            </button>
            <button
              className="button danger"
              disabled={busy}
              onClick={async () => {
                const ok = await run(async () => {
                  const { error } = await supabase!.rpc("remove_member", {
                    w: workspace.id,
                    member_id: removeMember.user_id,
                  });
                  if (error) throw error;
                }, "Member removed");
                if (ok) {
                  setRemoveMember(null);
                  await loadMembers();
                }
              }}
            >
              Remove access
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
