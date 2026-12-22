import { useEffect, useState } from "react";
import { Play, Pause, Check, Clock3, Plus, Trash2 } from "lucide-react";
import { useStudy } from "../context/StudyContext";
import {
  elapsed,
  pauseTimer,
  clockText,
  minutesText,
  segmentSeconds,
  dailyMinutes,
} from "../domain/logic";
import { PageHeading, Empty, ConfirmDelete, Badge } from "../components/UI";
import { FormDialog } from "../components/FormDialog";
import type { StudySession } from "../domain/types";
function datetimeValue(d: Date) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export function Focus() {
  const { data, workspace, today, save, remove, act, repo, busy } = useStudy();
  const timer = data.active_timers[0];
  const [mode, setMode] = useState<"stopwatch" | "pomodoro">("pomodoro"),
    [subject, setSubject] = useState(data.subjects[0]?.id ?? ""),
    [chapter, setChapter] = useState(""),
    [focus, setFocus] = useState(25),
    [breakMinutes, setBreakMinutes] = useState(5),
    [now, setNow] = useState(Date.now()),
    [manual, setManual] = useState(false),
    [deleting, setDeleting] = useState<StudySession | null>(null),
    [breakUntil, setBreakUntil] = useState<number | null>(null),
    [discard, setDiscard] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const seconds = timer ? elapsed(timer, now) : 0,
    complete =
      timer?.mode === "pomodoro" && seconds >= timer.focus_minutes * 60;
  const remaining =
    timer?.mode === "pomodoro" ? timer.focus_minutes * 60 - seconds : seconds;
  const studying =
    dailyMinutes(data.study_sessions, workspace.timezone)[today] ?? 0;
  const finish = async () => {
    if (!timer) return;
    const rest = timer.mode === "pomodoro" ? timer.break_minutes : 0;
    try {
      await act(
        () => repo.finishTimer(workspace.id, timer.id, timer.version),
        "Focus session saved",
      );
      if (rest) setBreakUntil(Date.now() + rest * 60000);
    } catch {
      /* context exposes error */
    }
  };
  return (
    <>
      <PageHeading
        title="A little space to focus."
        description="One task. A clear mind. Your next step forward."
        action={
          <button className="button" onClick={() => setManual(true)}>
            <Plus size={17} />
            Log study time
          </button>
        }
      />
      <div className="focus-layout">
        <section className="timer-panel">
          <div className="timer-tabs">
            <button
              className={(timer?.mode ?? mode) === "pomodoro" ? "active" : ""}
              disabled={!!timer}
              onClick={() => setMode("pomodoro")}
            >
              Pomodoro
            </button>
            <button
              className={(timer?.mode ?? mode) === "stopwatch" ? "active" : ""}
              disabled={!!timer}
              onClick={() => setMode("stopwatch")}
            >
              Stopwatch
            </button>
          </div>
          <div className="timer-label">
            <span
              className={
                timer?.running_since && !complete ? "live-dot" : "idle-dot"
              }
            />
            {complete
              ? "Focus complete. Take a breath."
              : timer?.running_since
                ? "Your focus time is growing"
                : timer
                  ? "Paused. Come back when you’re ready."
                  : "Make this time yours."}
          </div>
          <div className="timer-digits" role="timer" aria-label="Focus timer">
            {timer
              ? clockText(remaining)
              : mode === "pomodoro"
                ? clockText(focus * 60)
                : "00:00"}
          </div>
          <p className="timer-caption">
            {timer
              ? (data.subjects.find((s) => s.id === timer.subject_id)?.name ??
                "General study")
              : "A small commitment. A meaningful step."}
          </p>
          <div className="timer-selectors">
            <label className="field">
              <span>Subject</span>
              <select
                disabled={!!timer}
                value={timer?.subject_id ?? subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setChapter("");
                }}
              >
                <option value="">General study</option>
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Chapter</span>
              <select
                disabled={!!timer}
                value={timer?.chapter_id ?? chapter}
                onChange={(e) => setChapter(e.target.value)}
              >
                <option value="">Choose a chapter (optional)</option>
                {data.chapters
                  .filter(
                    (c) => c.subject_id === (timer?.subject_id ?? subject),
                  )
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          {!timer && mode === "pomodoro" && (
            <>
              <div className="quick-chips spaced-chips" aria-label="Focus presets">
                {[
                  { f: 25, b: 5, label: "25 / 5 classic" },
                  { f: 45, b: 10, label: "45 / 10 deep" },
                  { f: 60, b: 15, label: "60 / 15 marathon" },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className={`quick-chip ${focus === preset.f && breakMinutes === preset.b ? "active" : ""}`}
                    onClick={() => {
                      setFocus(preset.f);
                      setBreakMinutes(preset.b);
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="timer-lengths">
                <label>
                  Focus{" "}
                  <input
                    aria-label="Focus minutes"
                    type="number"
                    min={1}
                    max={180}
                    value={focus}
                    onChange={(e) => setFocus(Number(e.target.value))}
                  />{" "}
                  min
                </label>
                <label>
                  Break{" "}
                  <input
                    aria-label="Break minutes"
                    type="number"
                    min={1}
                    max={60}
                    value={breakMinutes}
                    onChange={(e) => setBreakMinutes(Number(e.target.value))}
                  />{" "}
                  min
                </label>
              </div>
            </>
          )}
          <div className="timer-actions">
            {!timer ? (
              <button
                className="button primary large"
                disabled={
                  busy ||
                  focus < 1 ||
                  focus > 180 ||
                  breakMinutes < 1 ||
                  breakMinutes > 60
                }
                onClick={() => {
                  setBreakUntil(null);
                  void save("active_timers", {
                    subject_id: subject || null,
                    chapter_id: chapter || null,
                    segments: [],
                    running_since: new Date().toISOString(),
                    mode,
                    focus_minutes: focus,
                    break_minutes: breakMinutes,
                  }).catch(() => {});
                }}
              >
                <Play size={19} fill="currentColor" />
                Start focus
              </button>
            ) : (
              <>
                {!complete && (
                  <button
                    className="button large"
                    disabled={busy}
                    onClick={() =>
                      void save(
                        "active_timers",
                        timer.running_since
                          ? { ...pauseTimer(timer) }
                          : {
                              ...timer,
                              running_since: new Date().toISOString(),
                            },
                      ).catch(() => {})
                    }
                  >
                    {timer.running_since ? (
                      <>
                        <Pause size={18} />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play size={18} />
                        Resume
                      </>
                    )}
                  </button>
                )}
                <button
                  className="button primary large"
                  disabled={busy || seconds < 1}
                  onClick={() => void finish()}
                >
                  <Check size={18} />
                  Finish &amp; save
                </button>
              </>
            )}
          </div>
          {breakUntil && breakUntil > now && (
            <div className="break-notice">
              <strong>
                Take a break · {clockText((breakUntil - now) / 1000)}
              </strong>
              <span>
                Stretch, drink some water. Breaks don’t count as study time.
              </span>
              <button
                className="text-button"
                onClick={() => setBreakUntil(null)}
              >
                End break
              </button>
            </div>
          )}
          {timer && (
            <button
              className="text-button danger-text"
              onClick={() => setDiscard(true)}
            >
              Discard timer
            </button>
          )}
          <p className="timer-footnote">
            {timer
              ? "Saved timer state · safe to refresh. Finish to add it to your daily total."
              : "Focus sessions are shared across your workspace."}
          </p>
        </section>
        <aside className="focus-aside">
          <section className="panel">
            <Clock3 size={24} />
            <h2>You showed up.</h2>
            <p className="large-number">{minutesText(studying)}</p>
            <p>of focused study saved today.</p>
            <div className="quick-log-box">
              <small>Studied without the timer?</small>
              <div className="quick-chips">
                {[15, 25, 45].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    className="quick-chip"
                    disabled={busy}
                    onClick={() => {
                      const end = Date.now() - 1000;
                      void save("study_sessions", {
                        subject_id: subject || null,
                        chapter_id: chapter || null,
                        segments: [
                          {
                            start: new Date(end - mins * 60000).toISOString(),
                            end: new Date(end).toISOString(),
                          },
                        ],
                        notes: `Quick ${mins}m study log`,
                      }).catch(() => {});
                    }}
                  >
                    +{mins}m
                  </button>
                ))}
              </div>
            </div>
          </section>
          <section className="focus-tips">
            <h3>A gentle reminder</h3>
            <p>
              Keep one chapter open. Put your phone aside. If your mind wanders,
              just bring it back.
            </p>
            <p>You don’t need a perfect session to make progress.</p>
          </section>
        </aside>
      </div>
      <section className="panel session-list">
        <div className="section-title">
          <h2>Recent sessions</h2>
          <span className="muted">
            Latest 10 of {data.study_sessions.length} · open History for every
            day
          </span>
        </div>
        {!data.study_sessions.length ? (
          <Empty
            title="Your first session is waiting"
            description="Start the timer or log a session you studied offline."
          />
        ) : (
          [...data.study_sessions]
            .sort(
              (a, b) =>
                Date.parse(b.segments[0]?.start ?? "") -
                Date.parse(a.segments[0]?.start ?? ""),
            )
            .slice(0, 10)
            .map((s) => (
              <div className="session-row" key={s.id}>
                <div className="session-icon">
                  <Clock3 size={18} />
                </div>
                <div>
                  <strong>{s.notes || "Study session"}</strong>
                  <p>
                    {data.subjects.find((x) => x.id === s.subject_id)?.name ??
                      "General study"}
                    {s.chapter_id &&
                      ` · ${data.chapters.find((c) => c.id === s.chapter_id)?.title ?? "Chapter"}`}{" "}
                    ·{" "}
                    {new Date(s.segments[0].start).toLocaleString("en-IN", {
                      timeZone: workspace.timezone,
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>
                <Badge color="green">
                  {minutesText(segmentSeconds(s.segments) / 60)}
                </Badge>
                <button
                  className="icon-button"
                  aria-label="Delete study session"
                  onClick={() => setDeleting(s)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
        )}
      </section>
      {manual && (
        <FormDialog
          title="Log study time"
          saveLabel="Save session"
          initial={{
            subject_id: data.subjects[0]?.id ?? null,
            chapter_id: null,
            start: datetimeValue(new Date(Date.now() - 30 * 60000)),
            end: datetimeValue(new Date()),
            notes: "",
          }}
          fields={[
            {
              key: "subject_id",
              label: "Subject",
              type: "select",
              nullable: true,
              options: [
                { value: "", label: "General study" },
                ...data.subjects.map((s) => ({ value: s.id, label: s.name })),
              ],
            },
            {
              key: "chapter_id",
              label: "Chapter",
              type: "select",
              nullable: true,
              options: (values) => {
                const sid = values.subject_id;
                const filtered = sid
                  ? data.chapters.filter((c) => c.subject_id === sid)
                  : data.chapters;
                return [
                  { value: "", label: "None" },
                  ...filtered.map((c) => ({ value: c.id, label: c.title })),
                ];
              },
            },
            {
              key: "start",
              label: "Start time",
              type: "datetime-local",
              required: true,
              hint: `Times use this device's timezone: ${Intl.DateTimeFormat().resolvedOptions().timeZone}`,
            },
            {
              key: "end",
              label: "End time",
              type: "datetime-local",
              required: true,
            },
            { key: "notes", label: "Session notes", type: "textarea" },
          ]}
          onClose={() => setManual(false)}
          onSave={(v) =>
            save("study_sessions", {
              subject_id: v.subject_id,
              chapter_id: v.chapter_id,
              segments: [
                {
                  start: new Date(String(v.start)).toISOString(),
                  end: new Date(String(v.end)).toISOString(),
                },
              ],
              notes: v.notes,
            })
          }
        />
      )}
      {discard && timer && (
        <ConfirmDelete
          onClose={() => setDiscard(false)}
          onConfirm={() => remove("active_timers", timer)}
        />
      )}
      {deleting && (
        <ConfirmDelete
          onClose={() => setDeleting(null)}
          onConfirm={() => remove("study_sessions", deleting)}
        />
      )}
    </>
  );
}
