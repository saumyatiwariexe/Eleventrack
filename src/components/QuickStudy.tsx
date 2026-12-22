import { useEffect, useState } from "react";
import { Play, Square, Undo2 } from "lucide-react";
import { useStudy } from "../context/StudyContext";
import { clockText, elapsed, minutesText } from "../domain/logic";
import { subjectMinutes } from "../domain/history";

/**
 * One-tap study logging. Tap a subject to start its stopwatch, tap it again to
 * stop and save. Tapping another subject switches. "+15/+30/+60" logs time
 * already studied. No forms.
 */
export function QuickStudy() {
  const { data, workspace, today, repo, act, save, create, remove } =
    useStudy();
  const timer = data.active_timers[0];
  const [now, setNow] = useState(Date.now());
  const [logSubject, setLogSubject] = useState<string>("");
  const [undo, setUndo] = useState<{ id: string; label: string } | null>(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!timer?.running_since) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [timer?.running_since]);

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(t);
  }, [undo]);

  const todayBySubject = subjectMinutes(
    data.study_sessions,
    workspace.timezone,
    new Set([today]),
  );

  const startFor = (subjectId: string | null) =>
    save(
      "active_timers",
      {
        subject_id: subjectId,
        chapter_id: null,
        segments: [],
        running_since: new Date().toISOString(),
        mode: "stopwatch",
        focus_minutes: 25,
        break_minutes: 5,
      },
      "Timer started",
    );

  const stopCurrent = async () => {
    if (!timer) return;
    // Under a minute is almost always a mis-tap: drop it instead of saving noise.
    if (elapsed(timer, Date.now()) < 60) await remove("active_timers", timer);
    else
      await act(
        () => repo.finishTimer(workspace.id, timer.id, timer.version),
        "Session saved",
      );
  };

  const tap = async (subjectId: string | null) => {
    if (working) return;
    setWorking(true);
    try {
      if (timer && timer.subject_id === subjectId) {
        await stopCurrent();
      } else {
        if (timer) await stopCurrent();
        await startFor(subjectId);
      }
    } catch {
      /* the shell shows the error banner */
    } finally {
      setWorking(false);
    }
  };

  const quickLog = async (mins: number) => {
    const end = Date.now() - 1000;
    const subjectId = logSubject || null;
    const name =
      data.subjects.find((s) => s.id === subjectId)?.name ?? "General study";
    try {
      const id = await create(
        "study_sessions",
        {
          subject_id: subjectId,
          chapter_id: null,
          segments: [
            {
              start: new Date(end - mins * 60000).toISOString(),
              end: new Date(end).toISOString(),
            },
          ],
          notes: "",
        },
        `Logged ${mins}m of ${name}`,
      );
      setUndo({ id, label: `+${mins}m ${name}` });
    } catch {
      /* banner */
    }
  };

  const undoLast = async () => {
    if (!undo) return;
    const row = data.study_sessions.find((s) => s.id === undo.id);
    setUndo(null);
    if (row) await remove("study_sessions", row).catch(() => {});
  };

  const tiles: { id: string | null; name: string; color: string }[] = [
    ...data.subjects.map((s) => ({ id: s.id, name: s.name, color: s.color })),
    { id: null, name: "General", color: "neutral" },
  ];

  return (
    <section className="quick-study" aria-labelledby="quick-study-title">
      <div className="quick-study-head">
        <h2 id="quick-study-title">What are you studying?</h2>
        <p>Tap a subject to start. Tap it again to stop and save.</p>
      </div>
      <div className="subject-tiles">
        {tiles.map((t) => {
          const active = !!timer && timer.subject_id === t.id;
          const mins = todayBySubject[t.id ?? ""] ?? 0;
          return (
            <button
              key={t.id ?? "general"}
              type="button"
              className={`subject-tile ${t.color} ${active ? "running" : ""}`}
              aria-pressed={active}
              aria-label={
                active
                  ? `Stop and save ${t.name} timer`
                  : `Start studying ${t.name}`
              }
              disabled={working}
              onClick={() => void tap(t.id)}
            >
              <span className="tile-icon" aria-hidden="true">
                {active ? <Square size={16} /> : <Play size={16} />}
              </span>
              <span className="tile-name">{t.name}</span>
              <span className="tile-meta">
                {active && timer
                  ? clockText(elapsed(timer, now))
                  : mins > 0
                    ? `${minutesText(mins)} today`
                    : "Not yet today"}
              </span>
            </button>
          );
        })}
      </div>
      <div className="quick-log-row">
        <span className="quick-log-label">Forgot the timer?</span>
        <select
          aria-label="Subject for quick log"
          value={logSubject}
          onChange={(e) => setLogSubject(e.target.value)}
        >
          <option value="">General study</option>
          {data.subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        {[15, 30, 60].map((m) => (
          <button
            key={m}
            type="button"
            className="quick-chip"
            aria-label={`Log ${m} minutes just studied`}
            onClick={() => void quickLog(m)}
          >
            +{m}m
          </button>
        ))}
        {undo && (
          <button
            type="button"
            className="text-button undo-button"
            onClick={() => void undoLast()}
          >
            <Undo2 size={15} />
            Undo {undo.label}
          </button>
        )}
      </div>
    </section>
  );
}
