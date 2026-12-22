import { useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Plus,
  Search,
  Pencil,
  Trash2,
  Check,
  Sparkles,
} from "lucide-react";
import { useStudy } from "../context/StudyContext";
import {
  CUET_PCB_CHAPTERS,
  CUET_SYLLABUS_YEAR,
  CUET_WEIGHTAGE_SOURCE,
} from "../data/cuetSyllabus";
import { addDays, nextInCycle, minutesText } from "../domain/logic";
import { subjectMinutes } from "../domain/history";
import {
  PageHeading,
  AddButton,
  Empty,
  Progress,
  ConfirmDelete,
  Modal,
} from "../components/UI";
import type { Editing } from "../components/EntityEditor";
import type { Base, Chapter, Kind } from "../domain/types";

const STATUSES: Chapter["status"][] = [
  "Not started",
  "Learning",
  "Practising",
  "Revised",
];
const DIFFICULTIES: Chapter["difficulty"][] = ["Easy", "Medium", "Hard"];

export function Syllabus({ edit }: { edit: (e: Editing) => void }) {
  const { data, workspace, today, repo, act, save, create, remove, busy } =
    useStudy();
  const [newSubject, setNewSubject] = useState(""),
    [subjectError, setSubjectError] = useState("");
  const timeBySubject = subjectMinutes(data.study_sessions, workspace.timezone);
  const addSubject = async () => {
    const name = newSubject.trim();
    setSubjectError("");
    if (!name) return;
    if (
      data.subjects.some(
        (s) => s.name.trim().toLowerCase() === name.toLowerCase(),
      )
    ) {
      setSubjectError(`${name} is already in your subjects.`);
      return;
    }
    const palette = ["green", "blue", "amber", "purple"] as const;
    const color = palette[data.subjects.length % palette.length];
    try {
      await create("subjects", { name, color }, `${name} added`);
      setNewSubject("");
    } catch (e) {
      setSubjectError((e as Error).message);
    }
  };
  const [subject, setSubject] = useState("all"),
    [search, setSearch] = useState(""),
    [sort, setSort] = useState("difficulty"),
    [open, setOpen] = useState<string | null>(null),
    [topicTitle, setTopicTitle] = useState(""),
    [deleting, setDeleting] = useState<{ kind: Kind; row: Base } | null>(null),
    [importing, setImporting] = useState(false);

  const updateChapter = (chapter: Chapter, patch: Partial<Chapter>) => {
    const nextStatus = patch.status ?? chapter.status;
    void save("chapters", {
      ...chapter,
      ...patch,
      last_revised:
        patch.status === "Revised" && !chapter.last_revised
          ? today
          : (patch.last_revised ?? chapter.last_revised),
      status: nextStatus,
    }).catch(() => {});
  };

  const subjectIds = new Map(
    data.subjects.map((s) => [s.name.trim().toLowerCase(), s.id]),
  );
  const existingByKey = new Map(
    data.chapters.map((c) => [
      `${c.subject_id}:${c.title.trim().toLowerCase()}`,
      c,
    ]),
  );
  const missingStarter = CUET_PCB_CHAPTERS.filter((item) => {
    const sid = subjectIds.get(item.subject.toLowerCase());
    if (!sid) return true;
    const existing = existingByKey.get(
      `${sid}:${item.title.trim().toLowerCase()}`,
    );
    return !existing || existing.weightage_percent == null;
  });
  const rank = { Hard: 3, Medium: 2, Easy: 1, High: 3, Low: 1, "": 0 };
  const chapters = data.chapters
    .filter(
      (c) =>
        (subject === "all" || c.subject_id === subject) &&
        c.title.toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "difficulty"
        ? rank[b.difficulty] - rank[a.difficulty] ||
          a.title.localeCompare(b.title)
        : sort === "weightage"
          ? (b.weightage_percent ?? -1) - (a.weightage_percent ?? -1) ||
            rank[b.weightage] - rank[a.weightage] ||
            a.title.localeCompare(b.title)
          : a.title.localeCompare(b.title),
    );
  return (
    <>
      <PageHeading
        title="One chapter at a time."
        description="Know where you stand. Make room for what comes next."
        action={
          <div className="row-actions">
            {missingStarter.length > 0 && (
              <button
                className="button"
                disabled={busy}
                onClick={() => setImporting(true)}
              >
                <Sparkles size={16} />
                Load CUET syllabus ({missingStarter.length})
              </button>
            )}
            <AddButton onClick={() => edit({ kind: "chapters" })}>
              Add chapter
            </AddButton>
          </div>
        }
      />
      <div className="syllabus-subjects">
        {data.subjects.map((s) => {
          const c = data.chapters.filter((c) => c.subject_id === s.id),
            done = c.filter((c) => c.status === "Revised").length;
          return (
            <div key={s.id} className={`syllabus-subject ${s.color}`}>
              <div className="section-title">
                <BookOpen size={23} />
                <button
                  className="icon-button"
                  aria-label={`Edit ${s.name}`}
                  onClick={() => edit({ kind: "subjects", value: { ...s } })}
                >
                  <Pencil size={15} />
                </button>
              </div>
              <h2>{s.name}</h2>
              <div className="subject-numbers">
                <strong>
                  {c.length ? Math.round((done / c.length) * 100) : 0}%
                </strong>
                <span>
                  {done} of {c.length} chapters revised ·{" "}
                  {minutesText(timeBySubject[s.id] ?? 0)} studied
                </span>
              </div>
              <Progress
                value={c.length ? (done / c.length) * 100 : 0}
                label={`${s.name} completion`}
              />
            </div>
          );
        })}
        <form
          className="add-subject"
          onSubmit={(e) => {
            e.preventDefault();
            void addSubject();
          }}
        >
          <Plus size={23} />
          <input
            aria-label="New subject name"
            placeholder="Add a subject…"
            maxLength={100}
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
          />
          <button
            type="submit"
            className="button primary"
            disabled={!newSubject.trim()}
          >
            Add subject
          </button>
          {subjectError && (
            <p className="error" role="alert">
              {subjectError}
            </p>
          )}
        </form>
      </div>
      <div className="panel chapter-panel">
        <div className="filter-bar">
          <div className="tabs">
            <button
              className={subject === "all" ? "active" : ""}
              onClick={() => setSubject("all")}
            >
              All subjects
            </button>
            {data.subjects.map((s) => (
              <button
                className={subject === s.id ? "active" : ""}
                key={s.id}
                onClick={() => setSubject(s.id)}
              >
                {s.name}
              </button>
            ))}
          </div>
          <div className="search-controls">
            <label className="search-input">
              <Search size={17} />
              <input
                placeholder="Find a chapter"
                aria-label="Find a chapter"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              aria-label="Sort chapters"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="difficulty">Hard → easy</option>
              <option value="weightage">Weightage</option>
              <option value="name">Chapter name</option>
            </select>
          </div>
        </div>
        <p className="source-note">
          Weightage is shown only when you add a source. Past-paper estimates
          are guidance, not guaranteed exam distribution.
        </p>
        {chapters.length === 0 ? (
          <Empty
            title={
              data.chapters.length === 0
                ? "Your syllabus starts here"
                : "No chapters match this filter"
            }
            description={
              data.chapters.length === 0
                ? "Add chapters from the official syllabus for your exam year."
                : "Try clearing the search box or switching to all subjects."
            }
            action={
              data.chapters.length > 0 ? (
                <button
                  className="button"
                  onClick={() => {
                    setSubject("all");
                    setSearch("");
                  }}
                >
                  Show all chapters
                </button>
              ) : missingStarter.length > 0 ? (
                <button
                  className="button primary"
                  disabled={busy}
                  onClick={() => setImporting(true)}
                >
                  <Sparkles size={16} />
                  Load CUET chapters ({missingStarter.length})
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="chapter-list">
            {chapters.map((c) => {
              const sub = data.subjects.find((s) => s.id === c.subject_id),
                topics = data.topics.filter((t) => t.chapter_id === c.id);
              return (
                <div className="chapter-item" key={c.id}>
                  <div className="chapter-row">
                    <button
                      className="chapter-expand"
                      aria-expanded={open === c.id}
                      onClick={() => setOpen(open === c.id ? null : c.id)}
                    >
                      {open === c.id ? (
                        <ChevronDown size={18} />
                      ) : (
                        <ChevronRight size={18} />
                      )}
                      <div>
                        <strong>{c.title}</strong>
                        <span className={`subject-text ${sub?.color}`}>
                          {sub?.name} · confidence {c.confidence}/5
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      className={`badge clickable-badge ${c.status === "Revised" ? "green" : c.status === "Practising" ? "blue" : c.status === "Learning" ? "amber" : "neutral"}`}
                      disabled={busy}
                      title="Click to cycle status"
                      aria-label={`Status ${c.status} for ${c.title}. Click to change`}
                      onClick={() =>
                        updateChapter(c, {
                          status: nextInCycle(STATUSES, c.status),
                        })
                      }
                    >
                      {c.status}
                    </button>
                    <button
                      type="button"
                      className={`badge clickable-badge ${c.difficulty === "Hard" ? "amber" : c.difficulty === "Easy" ? "green" : "neutral"}`}
                      disabled={busy}
                      title="Click to cycle difficulty"
                      aria-label={`Difficulty ${c.difficulty} for ${c.title}. Click to change`}
                      onClick={() =>
                        updateChapter(c, {
                          difficulty: nextInCycle(DIFFICULTIES, c.difficulty),
                        })
                      }
                    >
                      {c.difficulty}
                    </button>
                    <span className="chapter-weight">
                      {c.weightage || c.weightage_percent != null
                        ? [
                            c.weightage ? `${c.weightage} weightage` : "",
                            c.weightage_percent != null
                              ? `~${c.weightage_percent}%`
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : "Weightage —"}
                    </span>
                    <button
                      className="icon-button"
                      aria-label={`Edit ${c.title}`}
                      onClick={() =>
                        edit({ kind: "chapters", value: { ...c } })
                      }
                    >
                      <Pencil size={16} />
                    </button>
                  </div>
                  {open === c.id && (
                    <div className="chapter-details">
                      <div className="inline-controls-bar">
                        <div className="inline-control-group">
                          <small>Status</small>
                          <div className="quick-chips">
                            {STATUSES.map((st) => (
                              <button
                                key={st}
                                type="button"
                                className={`quick-chip ${c.status === st ? "active" : ""}`}
                                disabled={busy}
                                onClick={() => updateChapter(c, { status: st })}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="inline-control-group">
                          <small>Difficulty</small>
                          <div className="quick-chips">
                            {DIFFICULTIES.map((df) => (
                              <button
                                key={df}
                                type="button"
                                className={`quick-chip ${c.difficulty === df ? "active" : ""}`}
                                disabled={busy}
                                onClick={() =>
                                  updateChapter(c, { difficulty: df })
                                }
                              >
                                {df}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="inline-control-group">
                          <small>Confidence</small>
                          <div className="quick-chips">
                            {[1, 2, 3, 4, 5].map((lv) => (
                              <button
                                key={lv}
                                type="button"
                                className={`quick-chip ${c.confidence === lv ? "active" : ""}`}
                                disabled={busy}
                                aria-label={`Confidence ${lv} out of 5`}
                                onClick={() =>
                                  updateChapter(c, { confidence: lv })
                                }
                              >
                                {lv}★
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="inline-control-group">
                          <small>Schedule review</small>
                          <div className="quick-chips">
                            {[1, 3, 7].map((d) => (
                              <button
                                key={d}
                                type="button"
                                className="quick-chip"
                                disabled={busy}
                                onClick={() =>
                                  updateChapter(c, {
                                    next_review: addDays(today, d),
                                  })
                                }
                              >
                                +{d}d
                              </button>
                            ))}
                            {c.next_review && (
                              <button
                                type="button"
                                className="quick-chip"
                                disabled={busy}
                                onClick={() =>
                                  updateChapter(c, { next_review: null })
                                }
                              >
                                Clear
                              </button>
                            )}
                            <button
                              type="button"
                              className="quick-chip accent"
                              disabled={busy}
                              onClick={() =>
                                void save("tasks", {
                                  title: `Study ${c.title}`,
                                  subject_id: c.subject_id,
                                  chapter_id: c.id,
                                  due_date: today,
                                  minutes: 30,
                                  priority:
                                    c.difficulty === "Hard" ? "High" : "Medium",
                                  done: false,
                                }).catch(() => {})
                              }
                            >
                              + Today’s plan
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="detail-grid">
                        <div>
                          <small>Weightage basis</small>
                          <p>
                            {c.weightage || c.weightage_percent != null
                              ? `${c.weightage_kind} · ${c.weightage_year ?? "Year not recorded"}${c.weightage_percent != null ? ` · ~${c.weightage_percent}% of paper` : ""}`
                              : "Not sourced yet"}
                          </p>
                          <p>{c.weightage_source}</p>
                        </div>
                        <div>
                          <small>Revision</small>
                          <p>
                            Last: {c.last_revised ?? "Not yet"}
                            <br />
                            Next: {c.next_review ?? "Not scheduled"}
                          </p>
                        </div>
                      </div>
                      {c.notes && <p>{c.notes}</p>}
                      <div className="section-title">
                        <h3>
                          Topics · {topics.filter((t) => t.done).length}/
                          {topics.length} complete
                        </h3>
                      </div>
                      <form
                        className="inline-quick-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const trimmed = topicTitle.trim();
                          if (!trimmed) return;
                          void save("topics", {
                            chapter_id: c.id,
                            title: trimmed,
                            done: false,
                          })
                            .then(() => setTopicTitle(""))
                            .catch(() => {});
                        }}
                      >
                        <input
                          placeholder="Quick add topic… (Enter)"
                          aria-label={`Quick add topic to ${c.title}`}
                          value={topicTitle}
                          onChange={(e) => setTopicTitle(e.target.value)}
                        />
                        <button
                          type="submit"
                          className="quick-chip accent"
                          disabled={busy || !topicTitle.trim()}
                        >
                          <Plus size={14} />
                          Add topic
                        </button>
                      </form>
                      {topics.map((t) => (
                        <div className="topic-row" key={t.id}>
                          <button
                            className={`task-check ${t.done ? "checked" : ""}`}
                            aria-label={`${t.done ? "Reopen" : "Complete"} ${t.title}`}
                            onClick={() =>
                              void save("topics", {
                                ...t,
                                done: !t.done,
                              }).catch(() => {})
                            }
                            disabled={busy}
                          >
                            {t.done && <Check size={14} />}
                          </button>
                          <span>{t.title}</span>
                          <button
                            className="icon-button"
                            aria-label={`Edit ${t.title}`}
                            onClick={() =>
                              edit({ kind: "topics", value: { ...t } })
                            }
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            className="icon-button"
                            aria-label={`Delete ${t.title}`}
                            onClick={() =>
                              setDeleting({ kind: "topics", row: t })
                            }
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                      <button
                        className="text-button danger-text"
                        onClick={() =>
                          setDeleting({ kind: "chapters", row: c })
                        }
                      >
                        <Trash2 size={14} />
                        Delete chapter
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {importing && (
        <Modal
          title="Load CUET UG syllabus?"
          onClose={() => {
            if (!busy) setImporting(false);
          }}
        >
          <p>
            Adds or updates <strong>{missingStarter.length}</strong> chapters
            across{" "}
            {(["Biology", "Physics", "Chemistry", "English"] as const)
              .map(
                (name) =>
                  `${name} (${missingStarter.filter((x) => x.subject === name).length})`,
              )
              .join(", ")}
            . Existing study status, confidence and notes are preserved.
          </p>
          <div className="setup-note spaced">
            <strong>Source &amp; estimates ({CUET_SYLLABUS_YEAR})</strong>
            <p>
              {CUET_WEIGHTAGE_SOURCE}. Weightage (% and High/Medium/Low) and
              difficulty (Easy/Medium/Hard) are editable study-guide estimates
              based on past-paper trends, not official NTA fixed mark weights.
            </p>
          </div>
          <div className="form-actions">
            <button
              className="button"
              disabled={busy}
              onClick={() => setImporting(false)}
            >
              Cancel
            </button>
            <button
              className="button primary"
              disabled={busy}
              onClick={async () => {
                try {
                  await act(
                    () =>
                      repo.importCuetChapters(
                        workspace.id,
                        data.subjects,
                        data.chapters,
                      ),
                    `CUET syllabus synced (${missingStarter.length} chapters)`,
                  );
                  setImporting(false);
                } catch {
                  /* StudyContext exposes error */
                }
              }}
            >
              {busy
                ? "Syncing chapters…"
                : `Apply ${missingStarter.length} chapters`}
            </button>
          </div>
        </Modal>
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
