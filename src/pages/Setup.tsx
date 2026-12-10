import { useMemo, useState } from "react";
import { supabase } from "../data/supabase";
import { Repository } from "../data/repository";
import { supportedTimezones } from "../domain/logic";
import { Brand } from "../components/UI";
import type { Subject } from "../domain/types";

export function Setup({
  onCreated,
  allowCancel,
  onCancel,
}: {
  onCreated: (workspaceId?: string) => void;
  allowCancel?: boolean;
  onCancel?: () => void;
}) {
  const timezones = useMemo(() => supportedTimezones(), []);
  const [name, setName] = useState(""),
    [year, setYear] = useState(""),
    [minutes, setMinutes] = useState(90),
    [timezone, setTimezone] = useState("Asia/Kolkata"),
    [examDate, setExamDate] = useState(""),
    [loadSyllabus, setLoadSyllabus] = useState(true),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [invite, setInvite] = useState(
      sessionStorage.getItem("eleventrack.invite") ?? "",
    );

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setPending(true);
    try {
      const { data, error } = await supabase!.rpc("create_workspace", {
        learner: name,
        target_year: Number(year),
        daily_minutes: minutes,
        tz: timezone,
        target_date: examDate || null,
      });
      if (error) throw error;
      const wId = data ? String(data) : undefined;
      if (loadSyllabus && wId) {
        try {
          const { data: subjects, error: subjErr } = await supabase!
            .from("subjects")
            .select("id,name")
            .eq("workspace_id", wId);
          if (!subjErr && subjects) {
            await new Repository().importCuetChapters(
              wId,
              subjects as Pick<Subject, "id" | "name">[],
              [],
            );
          }
        } catch {
          /* Workspace was created; user can retry importing chapters from Syllabus */
        }
      }
      onCreated(wId);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="setup-page">
      <Brand />
      <section className="panel">
        <h1>Make this space hers.</h1>
        <p>
          Start with the learner and her target year. You can both manage the
          plan once you share an invitation.
        </p>
        <form onSubmit={create}>
          <label className="field">
            <span>Learner’s name</span>
            <input
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Target CUET year</span>
            <input
              type="number"
              required
              min={2020}
              max={2100}
              placeholder="Confirm her exam year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Daily study goal (minutes)</span>
            <input
              type="number"
              required
              min={1}
              max={1440}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            />
          </label>
          <label className="field">
            <span>Exam date (optional)</span>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Study timezone</span>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              {timezones.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <p className="muted">
            Biology, Physics, Chemistry and English will be ready to
            personalise.
          </p>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={loadSyllabus}
              onChange={(e) => setLoadSyllabus(e.target.checked)}
            />
            Add CUET UG chapters (46 chapters across PCB + English with
            past-paper weightage % &amp; difficulty estimates)
          </label>
          <button className="button primary" disabled={pending}>
            {pending ? "Creating…" : "Create study workspace"}
          </button>
        </form>
        <div className="divider">
          <span>or join an existing workspace</span>
        </div>
        <label className="field">
          <span>Invitation code</span>
          <input
            value={invite}
            onChange={(e) => setInvite(e.target.value)}
            autoComplete="off"
          />
        </label>
        <button
          className="button"
          disabled={!invite.trim() || pending}
          onClick={async () => {
            setError("");
            setPending(true);
            try {
              const { data, error } = await supabase!.rpc("accept_invite", {
                token: invite.trim(),
              });
              if (error) throw error;
              sessionStorage.removeItem("eleventrack.invite");
              onCreated(data ? String(data) : undefined);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setPending(false);
            }
          }}
        >
          Join workspace
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {allowCancel && (
          <button className="text-button" onClick={onCancel}>
            Back to workspace
          </button>
        )}
        <button
          className="text-button"
          onClick={() => void supabase!.auth.signOut()}
        >
          Sign out
        </button>
      </section>
    </div>
  );
}
