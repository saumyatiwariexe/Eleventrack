import { useState } from "react";
import {
  Target,
  Plus,
  Pencil,
  Trash2,
  Check,
  CalendarDays,
} from "lucide-react";
import { useStudy } from "../context/StudyContext";
import { mockStats } from "../domain/logic";
import {
  PageHeading,
  AddButton,
  Empty,
  Progress,
  ConfirmDelete,
} from "../components/UI";
import type { Editing } from "../components/EntityEditor";
import type { Base, Kind } from "../domain/types";
export function Mocks({ edit }: { edit: (e: Editing) => void }) {
  const { data, workspace, today, save, remove, busy } = useStudy();
  const [filter, setFilter] = useState("all"),
    [deleting, setDeleting] = useState<{ kind: Kind; row: Base } | null>(null);
  const stats = mockStats(data.mocks, workspace);
  const mocks = [...data.mocks]
    .filter((m) => filter === "all" || m.type === filter)
    .sort((a, b) => b.scheduled_date.localeCompare(a.scheduled_date));
  const completed = mocks.filter(
    (m) => m.status !== "planned" && m.score !== null,
  );
  return (
    <>
      <PageHeading
        title="Practice with purpose."
        description="Every mock is a chance to learn something about your preparation."
        action={
          <AddButton onClick={() => edit({ kind: "mocks" })}>
            Add mock
          </AddButton>
        }
      />
      <section className="mock-challenge">
        <div>
          <div className="challenge-icon">
            <Target size={25} />
          </div>
          <h2>
            {workspace.mock_target} is the starting line.
            <br />
            Understanding is the goal.
          </h2>
          <p>
            Your April {workspace.exam_year} challenge ·{" "}
            {workspace.mock_types.join(" + ")} tests
          </p>
        </div>
        <div className="challenge-progress">
          <div>
            <strong>{stats.completed}</strong>
            <span>/ {workspace.mock_target} mocks</span>
          </div>
          <Progress
            value={(stats.completed / workspace.mock_target) * 100}
            label="April mock progress"
          />
          <p>
            {stats.remaining} to go · {stats.reviewed} reviewed
          </p>
        </div>
      </section>
      <div className="section-title spaced">
        <h2>Your test series</h2>
        <button
          className="button"
          onClick={() => edit({ kind: "test_series" })}
        >
          <Plus size={16} />
          Add series
        </button>
      </div>
      {data.test_series.length ? (
        <div className="series-grid">
          {data.test_series.map((s) => {
            const finished = data.mocks.filter(
              (m) => m.series_id === s.id && m.status !== "planned",
            ).length;
            return (
              <div className="panel" key={s.id}>
                <div className="section-title">
                  <h3>{s.title}</h3>
                  <div className="row-actions">
                    <button
                      className="icon-button"
                      aria-label={`Edit ${s.title}`}
                      onClick={() =>
                        edit({ kind: "test_series", value: { ...s } })
                      }
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="icon-button"
                      aria-label={`Delete ${s.title}`}
                      onClick={() =>
                        setDeleting({ kind: "test_series", row: s })
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <p>
                  {finished} / {s.planned} completed ·{" "}
                  {
                    data.mocks.filter(
                      (m) => m.series_id === s.id && m.status === "reviewed",
                    ).length
                  }{" "}
                  reviewed
                </p>
                <Progress
                  value={s.planned ? (finished / s.planned) * 100 : 0}
                  label={`${s.title} completion`}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="inline-empty">
          Add a series to group mocks from the same source.
        </div>
      )}
      <section className="panel spaced">
        <div className="section-title">
          <h2>Mock journal</h2>
          <div className="tabs">
            <button
              className={filter === "all" ? "active" : ""}
              onClick={() => setFilter("all")}
            >
              All
            </button>
            <button
              className={filter === "full" ? "active" : ""}
              onClick={() => setFilter("full")}
            >
              Full mocks
            </button>
            <button
              className={filter === "subject" ? "active" : ""}
              onClick={() => setFilter("subject")}
            >
              Subject tests
            </button>
          </div>
        </div>
        {!mocks.length ? (
          <Empty
            title="Make space for practice"
            description="Schedule a mock or record one you’ve already taken."
          />
        ) : (
          <div className="mock-list">
            {mocks.map((m) => (
              <article className="mock-row" key={m.id}>
                <div className="mock-date">
                  <CalendarDays size={17} />
                  <span>{m.scheduled_date.slice(5)}</span>
                </div>
                <div className="mock-copy">
                  <h3>{m.title}</h3>
                  <p>
                    {m.type === "full"
                      ? "Full mock"
                      : (data.subjects.find((s) => s.id === m.subject_id)
                          ?.name ?? "Subject test")}{" "}
                    · {m.minutes} min
                    {m.attempted > 0 &&
                      ` · ${Math.round((m.correct / m.attempted) * 100)}% accuracy`}
                  </p>
                </div>
                <div className="mock-score">
                  {m.status === "planned" ? (
                    <span>Scheduled</span>
                  ) : (
                    <>
                      <strong>{m.score}</strong>
                      <span> / {m.max_score}</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  title={
                    m.status === "planned"
                      ? "Click to log score"
                      : "Click to toggle completed / reviewed"
                  }
                  className={`badge clickable-badge ${
                    m.status === "reviewed"
                      ? "green"
                      : m.status === "planned"
                        ? "neutral"
                        : "amber"
                  }`}
                  onClick={() => {
                    if (m.status === "planned") {
                      edit({
                        kind: "mocks",
                        value: {
                          ...m,
                          status: "completed",
                          completed_date: m.completed_date ?? today,
                        },
                      });
                    } else {
                      void save("mocks", {
                        ...m,
                        status:
                          m.status === "reviewed" ? "completed" : "reviewed",
                      }).catch(() => {});
                    }
                  }}
                >
                  {m.status}
                </button>
                <div className="row-actions">
                  {m.status === "completed" && (
                    <button
                      className="icon-button"
                      aria-label={`Mark ${m.title} reviewed`}
                      disabled={busy}
                      onClick={() =>
                        void save("mocks", { ...m, status: "reviewed" }).catch(
                          () => {},
                        )
                      }
                    >
                      <Check size={17} />
                    </button>
                  )}
                  <button
                    className="icon-button"
                    aria-label={`Edit ${m.title}`}
                    onClick={() => edit({ kind: "mocks", value: { ...m } })}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`Delete ${m.title}`}
                    onClick={() => setDeleting({ kind: "mocks", row: m })}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      {completed.length > 0 && (
        <section className="panel spaced">
          <h2>Score history</h2>
          <p className="muted">
            Percent of maximum score, grouped by test type and subject. Tests
            can differ in difficulty.
          </p>
          <div className="score-history">
            {completed
              .slice()
              .sort((a, b) =>
                (a.completed_date ?? a.scheduled_date).localeCompare(
                  b.completed_date ?? b.scheduled_date,
                ),
              )
              .map((m) => (
                <div key={m.id}>
                  <div>
                    <strong>{m.title}</strong>
                    <small>
                      {m.type === "full"
                        ? "Full mock"
                        : data.subjects.find((s) => s.id === m.subject_id)
                            ?.name}{" "}
                      · {m.completed_date}
                    </small>
                  </div>
                  <Progress
                    value={((m.score ?? 0) / m.max_score) * 100}
                    label={`${m.title} score percentage`}
                  />
                  <span>
                    {Math.round(((m.score ?? 0) / m.max_score) * 100)}%
                  </span>
                </div>
              ))}
          </div>
        </section>
      )}
      {deleting && (
        <ConfirmDelete
          onClose={() => setDeleting(null)}
          onConfirm={() => remove(deleting.kind, deleting.row)}
        />
      )}
    </>
  );
}
