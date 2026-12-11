import { useState } from "react";
import {
  Flame,
  Clock3,
  ArrowUpRight,
  Play,
  Check,
  ArrowRight,
  MoreHorizontal,
  BookOpen,
  Target,
} from "lucide-react";
import { useStudy } from "../context/StudyContext";
import {
  addDays,
  dailyMinutes,
  goalFor,
  metGoal,
  streak,
  hourStreak,
  bestStreak,
  mockStats,
  chapterPriority,
  minutesText,
} from "../domain/logic";
import {
  AddButton,
  Badge,
  Empty,
  Progress,
  SectionTitle,
  LinkButton,
} from "../components/UI";
import type { Editing } from "../components/EntityEditor";
import type { Page } from "../components/Shell";
export function Today({
  edit,
  navigate,
}: {
  edit: (e: Editing) => void;
  navigate: (p: Page) => void;
}) {
  const { data, workspace, today, save, busy } = useStudy();
  const [taskView, setTaskView] = useState<"today" | "upcoming">("today");
  const totals = dailyMinutes(data.study_sessions, workspace.timezone),
    goal = goalFor(data.daily_goal_history, today),
    studied = totals[today] ?? 0,
    goalMetToday = metGoal(totals, data.daily_goal_history, today),
    days = streak(totals, data.daily_goal_history, today),
    hourDays = hourStreak(totals, today, 60),
    best = bestStreak(totals, data.daily_goal_history),
    streakTier = days > 0 ? "red" : hourDays > 0 ? "yellow" : "none",
    displayDays = days > 0 ? days : hourDays,
    mocks = mockStats(data.mocks, workspace);
  const priorityRank = { High: 0, Medium: 1, Low: 2 };
  const sortTasks = (list: typeof data.tasks) =>
    [...list].sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        a.due_date.localeCompare(b.due_date) ||
        priorityRank[a.priority] - priorityRank[b.priority],
    );
  const todayTasks = sortTasks(
    data.tasks.filter(
      (t) => t.due_date <= today && (!t.done || t.due_date === today),
    ),
  );
  const upcomingTasks = sortTasks(
    data.tasks.filter((t) => t.due_date > today),
  );
  const tasks = taskView === "today" ? todayTasks : upcomingTasks;
  const suggestions = [...data.chapters]
    .filter(
      (c) =>
        c.status !== "Revised" || (c.next_review && c.next_review <= today),
    )
    .filter((c) => !data.tasks.some((t) => !t.done && t.chapter_id === c.id))
    .sort((a, b) => chapterPriority(b, today) - chapterPriority(a, today))
    .slice(0, 3);
  const due =
    data.mistakes.filter((m) => !m.resolved && m.next_review <= today).length +
    data.chapters.filter((c) => c.next_review && c.next_review <= today).length;
  return (
    <>
      <div className="page-heading home-heading">
        <div>
          <p className="date-line">
            {new Intl.DateTimeFormat("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: workspace.timezone,
            }).format(new Date())}
          </p>
          <h1>
            Let’s make today count<span className="heading-dot">.</span>
          </h1>
          <p>A little more confident. A little closer to your goal.</p>
        </div>
        <button className="button primary" onClick={() => navigate("Focus")}>
          <Play size={17} />
          Start studying
        </button>
      </div>
      <div className="home-grid">
        <div className="home-main">
          <section className="daily-summary">
            <div className="summary-label">
              <Clock3 size={18} />
              <span>Today’s focus</span>
              <Badge color="green">
                {metGoal(totals, data.daily_goal_history, today)
                  ? "Goal reached"
                  : "Keep going"}
              </Badge>
            </div>
            <div className="study-total">
              {minutesText(studied)}
              <span> / {minutesText(goal)} goal</span>
            </div>
            <Progress
              value={(studied / goal) * 100}
              label="Today's study goal"
            />
            <p>
              {metGoal(totals, data.daily_goal_history, today)
                ? "You showed up for yourself today. Well done."
                : `${minutesText(Math.max(0, goal - studied))} more to meet your daily goal.`}
            </p>
            <div className="week-activity">
              {Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map(
                (day) => {
                  const dayStudied = totals[day] ?? 0;
                  const isGoalMet = metGoal(
                    totals,
                    data.daily_goal_history,
                    day,
                  );
                  const isHourMet = dayStudied + 1e-9 >= 60;
                  return (
                    <div key={day} className={day === today ? "today" : ""}>
                      <span>
                        {new Date(day + "T12:00:00Z").toLocaleDateString(
                          "en-IN",
                          { weekday: "short", timeZone: "UTC" },
                        )}
                      </span>
                      <div
                        className={
                          isGoalMet
                            ? "day-dot met"
                            : isHourMet
                              ? "day-dot yellow"
                              : dayStudied > 0
                                ? "day-dot partial"
                                : "day-dot"
                        }
                        title={`${day}: ${minutesText(dayStudied)}`}
                      >
                        {isGoalMet || isHourMet ? (
                          <Check size={14} />
                        ) : (
                          new Date(day + "T12:00:00Z").getUTCDate()
                        )}
                      </div>
                    </div>
                  );
                },
              )}
            </div>
            <div className="streak-legend">
              <span>
                <i className="legend-dot yellow" /> 1h+ studied
              </span>
              <span>
                <i className="legend-dot red" /> Daily goal ({minutesText(goal)})
              </span>
            </div>
          </section>
          <section className="panel task-panel">
            <SectionTitle
              title={
                taskView === "today" ? "Your plan for today" : "Upcoming plan"
              }
              action={
                <div className="row-actions">
                  <div className="tabs">
                    <button
                      className={taskView === "today" ? "active" : ""}
                      onClick={() => setTaskView("today")}
                    >
                      Today ({todayTasks.length})
                    </button>
                    <button
                      className={taskView === "upcoming" ? "active" : ""}
                      onClick={() => setTaskView("upcoming")}
                    >
                      Upcoming ({upcomingTasks.length})
                    </button>
                  </div>
                  <AddButton onClick={() => edit({ kind: "tasks" })}>
                    Add task
                  </AddButton>
                </div>
              }
            />
            <p className="section-description">
              Keep it realistic. Give the important things your best attention.
            </p>
            {tasks.length === 0 ? (
              <Empty
                title={
                  taskView === "today"
                    ? "A fresh page for today"
                    : "No upcoming tasks scheduled"
                }
                description={
                  taskView === "today"
                    ? "Add your first task or choose a suggested chapter below."
                    : "Schedule future tasks with a later study date to see them here."
                }
              />
            ) : (
              <div className="task-list">
                {tasks.map((t) => {
                  const subject = data.subjects.find(
                    (s) => s.id === t.subject_id,
                  );
                  return (
                    <div
                      className={`task-row ${t.done ? "done" : ""}`}
                      key={t.id}
                    >
                      <button
                        className="task-check"
                        aria-label={`${t.done ? "Reopen" : "Complete"} ${t.title}`}
                        aria-pressed={t.done}
                        disabled={busy}
                        onClick={() =>
                          void save("tasks", { ...t, done: !t.done }).catch(
                            () => {},
                          )
                        }
                      >
                        {t.done && <Check size={15} />}
                      </button>
                      <div className="task-copy">
                        <strong>{t.title}</strong>
                        <div>
                          {subject && (
                            <span className={`subject-text ${subject.color}`}>
                              {subject.name}
                            </span>
                          )}
                          <span>
                            <Clock3 size={12} />
                            {t.minutes} min
                          </span>
                          {t.due_date < today && (
                            <span className="overdue">
                              Overdue · {t.due_date}
                            </span>
                          )}
                          {t.due_date > today && <span>Due {t.due_date}</span>}
                        </div>
                      </div>
                      <Badge
                        color={t.priority === "High" ? "amber" : "neutral"}
                      >
                        {t.priority}
                      </Badge>
                      <button
                        className="icon-button"
                        aria-label={`Edit ${t.title}`}
                        onClick={() => edit({ kind: "tasks", value: { ...t } })}
                      >
                        <MoreHorizontal size={19} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="task-footer">
              <span>
                {tasks.filter((t) => t.done).length} of {tasks.length} tasks
                completed
              </span>
              <span>One thing at a time.</span>
            </div>
          </section>
          <section className="panel">
            <SectionTitle
              title="Your subjects"
              action={
                <LinkButton onClick={() => navigate("Syllabus")}>
                  View syllabus
                </LinkButton>
              }
            />
            <div className="subject-overview">
              {data.subjects.map((s) => {
                const chapters = data.chapters.filter(
                    (c) => c.subject_id === s.id,
                  ),
                  done = chapters.filter((c) => c.status === "Revised").length;
                return (
                  <button
                    key={s.id}
                    className={`subject-summary ${s.color}`}
                    onClick={() => navigate("Syllabus")}
                  >
                    <div className="subject-summary-title">
                      <span className="subject-icon">
                        <BookOpen size={19} />
                      </span>
                      <ArrowUpRight size={17} />
                    </div>
                    <h3>{s.name}</h3>
                    <p>
                      {done} / {chapters.length} chapters revised
                    </p>
                    <Progress
                      value={
                        chapters.length ? (done / chapters.length) * 100 : 0
                      }
                      label={`${s.name} revised chapters`}
                    />
                  </button>
                );
              })}
            </div>
          </section>
          {suggestions.length > 0 && (
            <section className="suggestions">
              <SectionTitle title="A good place to start" />
              <div className="suggestion-list">
                {suggestions.map((c) => (
                  <div key={c.id}>
                    <div>
                      <strong>{c.title}</strong>
                      <p>
                        {c.next_review && c.next_review <= today
                          ? "Revision is due"
                          : `${c.difficulty} chapter · confidence ${c.confidence}/5`}
                        {c.weightage &&
                          ` · ${c.weightage.toLowerCase()} weightage${c.weightage_percent != null ? ` (~${c.weightage_percent}%)` : ""}`}
                        {!c.weightage &&
                          c.weightage_percent != null &&
                          ` · ~${c.weightage_percent}% weightage`}
                      </p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() =>
                        edit({
                          kind: "tasks",
                          value: {
                            title: `Study ${c.title}`,
                            subject_id: c.subject_id,
                            chapter_id: c.id,
                            priority: "High",
                          },
                        })
                      }
                    >
                      Add to plan
                      <ArrowRight size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
        <aside className="home-aside">
          <section className="focus-card">
            <div className="focus-card-top">
              <span>
                <span className="live-dot" /> A moment of focus
              </span>
              <LeafDrawing />
            </div>
            <h2>
              Just you.
              <br />
              One chapter.
              <br />A fresh start.
            </h2>
            <p>
              Put distractions aside.
              <br />
              Your next 25 minutes are yours.
            </p>
            <button onClick={() => navigate("Focus")}>
              <Play size={17} fill="currentColor" />
              Let’s focus
              <ArrowUpRight size={18} />
            </button>
          </section>
          <section className={`streak-card ${streakTier}`}>
            <div className="streak-icon">
              <Flame size={26} />
            </div>
            <div>
              <strong>
                {displayDays} day{displayDays !== 1 ? "s" : ""}
              </strong>
              <span>
                {streakTier === "red"
                  ? "Goal streak"
                  : streakTier === "yellow"
                    ? "1h+ study streak"
                    : "Current study streak"}
                {best > days ? ` · Best goal ${best}d` : ""}
              </span>
            </div>
            <p>
              {goalMetToday
                ? "Daily goal reached — red streak locked in."
                : streakTier === "red"
                  ? `${minutesText(Math.max(0, goal - studied))} left today to keep your red goal streak.`
                  : streakTier === "yellow"
                    ? `${studied + 1e-9 >= 60 ? "1h+ reached today (yellow streak)" : `${minutesText(Math.max(0, 60 - studied))} for 1h+ today`} · ${minutesText(Math.max(0, goal - studied))} more for your ${minutesText(goal)} red goal.`
                    : studied > 0
                      ? `Studied ${minutesText(studied)} today · ${minutesText(Math.max(0, 60 - studied))} to earn a 1h+ yellow streak, or ${minutesText(Math.max(0, goal - studied))} for red goal.`
                      : `Study 1h for a yellow streak, or ${minutesText(goal)} for a red goal streak.`}
              {streakTier === "red" && hourDays > days && (
                <>
                  {" "}
                  (1h+ yellow streak: {hourDays}d)
                </>
              )}
            </p>
          </section>
          <section className="panel mock-goal">
            <div className="section-title">
              <h2>April mock challenge</h2>
              <Target size={21} />
            </div>
            <p>Practice. Reflect. Improve.</p>
            <div className="mock-count">
              <strong>{mocks.completed}</strong>
              <span>/ {workspace.mock_target} mocks</span>
            </div>
            <Progress
              value={(mocks.completed / workspace.mock_target) * 100}
              label="April mock goal"
            />
            <div className="mock-grid" aria-hidden="true">
              {Array.from(
                { length: Math.min(workspace.mock_target, 30) },
                (_, i) => (
                  <span key={i} className={i < mocks.completed ? "filled" : ""}>
                    {i < mocks.completed ? <Check size={12} /> : null}
                  </span>
                ),
              )}
            </div>
            <small>
              April {workspace.exam_year} · {mocks.reviewed} reviewed
            </small>
            <LinkButton onClick={() => navigate("Mocks")}>
              Open mock tracker
            </LinkButton>
          </section>
          <button
            className="revision-nudge"
            onClick={() => navigate("Revision")}
          >
            <span>
              <strong>
                {due} revision{due !== 1 ? "s" : ""} due
              </strong>
              <small>A quick revisit goes a long way.</small>
            </span>
            <ArrowRight size={20} />
          </button>
        </aside>
      </div>
    </>
  );
}
function LeafDrawing() {
  return (
    <svg
      width="86"
      height="86"
      viewBox="0 0 86 86"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M44 10L49.5 29.5L69 35L49.5 40.5L44 60L38.5 40.5L19 35L38.5 29.5L44 10Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M66 56L68.2 63.8L76 66L68.2 68.2L66 76L63.8 68.2L56 66L63.8 63.8L66 56Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="23" cy="60" r="3" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
