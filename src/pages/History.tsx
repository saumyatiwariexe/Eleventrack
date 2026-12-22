import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Trash2,
  Plus,
  Check,
  Pencil,
} from "lucide-react";
import { useStudy } from "../context/StudyContext";
import {
  bestStreak,
  dailyMinutes,
  goalFor,
  metGoal,
  minutesText,
  streak,
} from "../domain/logic";
import {
  heatLevel,
  lastNDays,
  monthGrid,
  sessionsOnDay,
  shiftMonth,
  subjectMinutes,
  subjectName,
  timeText,
} from "../domain/history";
import { ConfirmDelete, PageHeading, Empty } from "../components/UI";
import type { StudySession } from "../domain/types";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Wall-clock time in the workspace timezone → UTC ms, for logging a past day. */
function zonedToUtc(day: string, time: string, timezone: string): number {
  const guess = Date.parse(`${day}T${time}:00Z`);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(guess));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const shown = Date.parse(
    `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:00Z`,
  );
  return guess - (shown - guess);
}

export function History() {
  const { data, workspace, today, create, save, remove } = useStudy();
  const tz = workspace.timezone;
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [deleting, setDeleting] = useState<StudySession | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [addSubject, setAddSubject] = useState(data.subjects[0]?.id ?? "");
  const [addTime, setAddTime] = useState("18:00");
  const [addMinutes, setAddMinutes] = useState(60);
  const [addError, setAddError] = useState("");

  const totals = useMemo(
    () => dailyMinutes(data.study_sessions, tz),
    [data.study_sessions, tz],
  );
  const goals = data.daily_goal_history;
  const current = streak(totals, goals, today);
  const best = bestStreak(totals, goals);
  const cells = monthGrid(month);
  const monthDays = cells.filter((d): d is string => !!d && d <= today);
  const monthTotal = monthDays.reduce((n, d) => n + (totals[d] ?? 0), 0);
  const studiedDays = monthDays.filter((d) => (totals[d] ?? 0) > 0).length;
  const goalDays = monthDays.filter((d) => metGoal(totals, goals, d)).length;

  const week = lastNDays(today, 7);
  const weekBySubject = subjectMinutes(data.study_sessions, tz, new Set(week));
  const weekMax = Math.max(1, ...Object.values(weekBySubject));
  const weekTotal = week.reduce((n, d) => n + (totals[d] ?? 0), 0);

  const daySessions = sessionsOnDay(data.study_sessions, selected, tz);
  const dayTotal = totals[selected] ?? 0;
  const dayGoal = goalFor(goals, selected);
  const dayBySubject = subjectMinutes(
    data.study_sessions,
    tz,
    new Set([selected]),
  );
  const monthLabel = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-15T12:00:00Z`));
  const dayLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${selected}T12:00:00Z`));

  const addSession = async () => {
    setAddError("");
    const start = zonedToUtc(selected, addTime, tz);
    const end = start + addMinutes * 60000;
    if (end > Date.now()) {
      setAddError(
        "That session would end in the future. Pick an earlier time.",
      );
      return;
    }
    try {
      await create(
        "study_sessions",
        {
          subject_id: addSubject || null,
          chapter_id: null,
          segments: [
            {
              start: new Date(start).toISOString(),
              end: new Date(end).toISOString(),
            },
          ],
          notes: "",
        },
        "Session added",
      );
    } catch (e) {
      setAddError((e as Error).message);
    }
  };

  const changeSubject = (s: StudySession, subjectId: string) => {
    setEditing(null);
    void save(
      "study_sessions",
      {
        ...s,
        subject_id: subjectId || null,
        // A chapter from another subject would be rejected by the database.
        chapter_id:
          s.chapter_id &&
          data.chapters.find((c) => c.id === s.chapter_id)?.subject_id ===
            subjectId
            ? s.chapter_id
            : null,
      },
      "Session updated",
    ).catch(() => {});
  };

  return (
    <>
      <PageHeading
        title="Every day you showed up."
        description="Tap any day to see what was studied, when, and for how long."
      />
      <div className="history-stats">
        <div>
          <Flame size={20} />
          <strong>{current}d</strong>
          <span>current streak</span>
        </div>
        <div>
          <strong>{best}d</strong>
          <span>best streak</span>
        </div>
        <div>
          <strong>{minutesText(weekTotal)}</strong>
          <span>last 7 days</span>
        </div>
        <div>
          <strong>{minutesText(monthTotal)}</strong>
          <span>
            in {monthLabel.split(" ")[0]} · {studiedDays} day
            {studiedDays === 1 ? "" : "s"} studied
          </span>
        </div>
      </div>
      <div className="history-layout">
        <section className="panel calendar-panel">
          <div className="calendar-head">
            <button
              className="icon-button"
              aria-label="Previous month"
              onClick={() => setMonth(shiftMonth(month, -1))}
            >
              <ChevronLeft size={18} />
            </button>
            <h2>{monthLabel}</h2>
            <button
              className="icon-button"
              aria-label="Next month"
              disabled={month >= today.slice(0, 7)}
              onClick={() => setMonth(shiftMonth(month, 1))}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="calendar-grid" role="grid" aria-label={monthLabel}>
            {WEEKDAYS.map((d) => (
              <span key={d} className="calendar-weekday" aria-hidden="true">
                {d}
              </span>
            ))}
            {cells.map((day, i) =>
              day ? (
                <button
                  key={day}
                  type="button"
                  disabled={day > today}
                  className={[
                    "calendar-day",
                    `heat-${heatLevel(totals[day] ?? 0, goalFor(goals, day))}`,
                    day === selected ? "selected" : "",
                    day === today ? "is-today" : "",
                  ].join(" ")}
                  aria-pressed={day === selected}
                  aria-label={`${day}: ${minutesText(totals[day] ?? 0)} studied${metGoal(totals, goals, day) ? ", goal met" : ""}`}
                  onClick={() => setSelected(day)}
                >
                  <span className="calendar-date">{Number(day.slice(8))}</span>
                  {(totals[day] ?? 0) > 0 && (
                    <span className="calendar-mins">
                      {minutesText(totals[day])}
                    </span>
                  )}
                  {metGoal(totals, goals, day) && (
                    <Check size={11} className="calendar-check" />
                  )}
                </button>
              ) : (
                <span key={`pad-${i}`} className="calendar-pad" />
              ),
            )}
          </div>
          <div className="heat-legend" aria-hidden="true">
            <span>Less</span>
            {[0, 1, 2, 3, 4].map((l) => (
              <i key={l} className={`heat-${l}`} />
            ))}
            <span>Goal met</span>
          </div>
          <p className="muted small-print">
            {goalDays} of {monthDays.length} days met the daily goal this month.
          </p>
        </section>

        <section className="panel day-panel" aria-live="polite">
          <div className="day-head">
            <div>
              <h2>{selected === today ? "Today" : dayLabel}</h2>
              <p>
                {minutesText(dayTotal)} of {minutesText(dayGoal)} goal
                {metGoal(totals, goals, selected) ? " · goal met" : ""}
              </p>
            </div>
          </div>
          {Object.keys(dayBySubject).length > 0 && (
            <div className="subject-bars">
              {Object.entries(dayBySubject)
                .sort((a, b) => b[1] - a[1])
                .map(([sid, mins]) => {
                  const s = data.subjects.find((x) => x.id === sid);
                  return (
                    <div key={sid || "general"} className="subject-bar">
                      <span>{s?.name ?? "General study"}</span>
                      <div className="bar-track">
                        <i
                          className={s?.color ?? "neutral"}
                          style={{
                            width: `${Math.min(100, (mins / Math.max(dayTotal, mins)) * 100)}%`,
                          }}
                        />
                      </div>
                      <strong>{minutesText(mins)}</strong>
                    </div>
                  );
                })}
            </div>
          )}
          {daySessions.length === 0 ? (
            <Empty
              title="Nothing logged this day"
              description="If you studied, add it below. It counts toward your streak."
            />
          ) : (
            <ol className="timeline">
              {daySessions.map(({ session: s, start, end, minutes }) => {
                const subject = data.subjects.find(
                  (x) => x.id === s.subject_id,
                );
                const chapter = data.chapters.find(
                  (c) => c.id === s.chapter_id,
                );
                return (
                  <li
                    key={s.id}
                    className={`timeline-item ${subject?.color ?? "neutral"}`}
                  >
                    <span className="timeline-time">
                      {timeText(start, tz)} – {timeText(end, tz)}
                    </span>
                    <div className="timeline-body">
                      {editing === s.id ? (
                        <select
                          aria-label="Change subject"
                          autoFocus
                          defaultValue={s.subject_id ?? ""}
                          onBlur={() => setEditing(null)}
                          onChange={(e) => changeSubject(s, e.target.value)}
                        >
                          <option value="">General study</option>
                          {data.subjects.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <strong>
                          {subjectName(data.subjects, s.subject_id)}
                        </strong>
                      )}
                      <span>
                        {chapter ? chapter.title : ""}
                        {chapter && s.notes ? " · " : ""}
                        {s.notes &&
                        !/^Quick \d+m study log$|^Focus session$/.test(s.notes)
                          ? s.notes
                          : ""}
                      </span>
                    </div>
                    <span className="badge green">{minutesText(minutes)}</span>
                    <button
                      className="icon-button"
                      aria-label="Change subject of this session"
                      onClick={() => setEditing(s.id)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      className="icon-button"
                      aria-label="Delete this session"
                      onClick={() => setDeleting(s)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          <div className="add-session">
            <strong>Add a session to this day</strong>
            <div className="add-session-row">
              <select
                aria-label="Subject"
                value={addSubject}
                onChange={(e) => setAddSubject(e.target.value)}
              >
                <option value="">General study</option>
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="time"
                aria-label="Start time"
                value={addTime}
                onChange={(e) => setAddTime(e.target.value)}
              />
              <div className="quick-chips" role="group" aria-label="Duration">
                {[30, 60, 90, 120].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`quick-chip ${addMinutes === m ? "active" : ""}`}
                    aria-pressed={addMinutes === m}
                    onClick={() => setAddMinutes(m)}
                  >
                    {minutesText(m)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="button primary"
                onClick={() => void addSession()}
              >
                <Plus size={16} />
                Add
              </button>
            </div>
            {addError && (
              <p className="error" role="alert">
                {addError}
              </p>
            )}
          </div>
        </section>
      </div>

      <section className="panel week-panel">
        <h2>Last 7 days by subject</h2>
        {Object.keys(weekBySubject).length === 0 ? (
          <p className="muted">No study logged in the last 7 days yet.</p>
        ) : (
          <div className="subject-bars">
            {Object.entries(weekBySubject)
              .sort((a, b) => b[1] - a[1])
              .map(([sid, mins]) => {
                const s = data.subjects.find((x) => x.id === sid);
                return (
                  <div key={sid || "general"} className="subject-bar">
                    <span>{s?.name ?? "General study"}</span>
                    <div className="bar-track">
                      <i
                        className={s?.color ?? "neutral"}
                        style={{ width: `${(mins / weekMax) * 100}%` }}
                      />
                    </div>
                    <strong>{minutesText(mins)}</strong>
                  </div>
                );
              })}
          </div>
        )}
        <div className="week-strip">
          {week.map((d) => (
            <button
              key={d}
              type="button"
              className={`week-day heat-${heatLevel(totals[d] ?? 0, goalFor(goals, d))} ${d === selected ? "selected" : ""}`}
              onClick={() => {
                setSelected(d);
                setMonth(d.slice(0, 7));
              }}
            >
              <span>
                {new Date(`${d}T12:00:00Z`).toLocaleDateString("en-IN", {
                  weekday: "short",
                  timeZone: "UTC",
                })}
              </span>
              <strong>{minutesText(totals[d] ?? 0)}</strong>
            </button>
          ))}
        </div>
      </section>

      {deleting && (
        <ConfirmDelete
          onClose={() => setDeleting(null)}
          onConfirm={() => remove("study_sessions", deleting)}
        />
      )}
    </>
  );
}
