import { useState } from "react";
import { RotateCcw, Pencil, Trash2, Check } from "lucide-react";
import { useStudy } from "../context/StudyContext";
import { addDays } from "../domain/logic";
import {
  PageHeading,
  AddButton,
  Badge,
  Empty,
  ConfirmDelete,
} from "../components/UI";
import { FormDialog } from "../components/FormDialog";
import type { Editing } from "../components/EntityEditor";
import type { Chapter, Mistake } from "../domain/types";
export function Revision({ edit }: { edit: (e: Editing) => void }) {
  const { data, today, workspace, repo, act, remove } = useStudy();
  const [show, setShow] = useState("due"),
    [review, setReview] = useState<{
      kind: "chapters" | "mistakes";
      row: Chapter | Mistake;
    } | null>(null),
    [deleting, setDeleting] = useState<Mistake | null>(null);
  const mistakes = [...data.mistakes]
    .filter((m) => show === "all" || (!m.resolved && m.next_review <= today))
    .sort((a, b) => a.next_review.localeCompare(b.next_review));
  const chapters = [...data.chapters]
    .filter((c) => c.next_review && (show === "all" || c.next_review <= today))
    .sort((a, b) => (a.next_review ?? "").localeCompare(b.next_review ?? ""));
  const reviews = [...data.revision_reviews].sort(
    (a, b) =>
      b.reviewed_date.localeCompare(a.reviewed_date) ||
      (b.updated_at ?? "").localeCompare(a.updated_at ?? ""),
  );
  const quickComplete = (
    kind: "chapters" | "mistakes",
    row: Chapter | Mistake,
    nextDate: string | null,
    resolved: boolean,
  ) => {
    void act(
      () =>
        repo.completeReview(
          workspace.id,
          kind,
          row.id,
          row.version,
          nextDate,
          "",
          resolved,
        ),
      resolved ? "Marked resolved" : "Review scheduled",
    ).catch(() => {});
  };
  return (
    <>
      <PageHeading
        title="Make it stick."
        description="Return to the tricky bits. Turn yesterday’s mistakes into tomorrow’s confidence."
        action={
          <AddButton onClick={() => edit({ kind: "mistakes" })}>
            Add mistake
          </AddButton>
        }
      />
      <div className="revision-summary">
        <RotateCcw size={25} />
        <div>
          <strong>
            {data.mistakes.filter((m) => !m.resolved && m.next_review <= today)
              .length +
              data.chapters.filter(
                (c) => c.next_review && c.next_review <= today,
              ).length}{" "}
            reviews waiting for you
          </strong>
          <p>A few thoughtful minutes now can make a difference later.</p>
        </div>
        <Badge color="green">
          {data.mistakes.filter((m) => m.resolved).length} mistakes resolved
        </Badge>
      </div>
      <div className="tabs spaced">
        <button
          className={show === "due" ? "active" : ""}
          onClick={() => setShow("due")}
        >
          Due now
        </button>
        <button
          className={show === "all" ? "active" : ""}
          onClick={() => setShow("all")}
        >
          All revision
        </button>
      </div>
      <section className="panel spaced">
        <h2>Chapter revisits</h2>
        {!chapters.length ? (
          <div className="inline-empty">
            No chapter revisions {show === "due" ? "due today" : "scheduled"}.
            Set a revision date in the syllabus.
          </div>
        ) : (
          chapters.map((c) => (
            <div className="review-row" key={c.id}>
              <div className="review-icon">
                <RotateCcw size={19} />
              </div>
              <div>
                <h3>{c.title}</h3>
                <p>
                  Due {c.next_review} · last revised{" "}
                  {c.last_revised ?? "not yet"}
                </p>
              </div>
              <div className="row-actions wrap-actions">
                <div className="quick-chips">
                  {[1, 3, 7].map((d) => (
                    <button
                      key={d}
                      type="button"
                      className="quick-chip"
                      onClick={() =>
                        quickComplete("chapters", c, addDays(today, d), false)
                      }
                    >
                      +{d}d
                    </button>
                  ))}
                  <button
                    type="button"
                    className="quick-chip accent"
                    onClick={() => quickComplete("chapters", c, null, false)}
                  >
                    Done
                  </button>
                </div>
                <button
                  className="button"
                  onClick={() => setReview({ kind: "chapters", row: c })}
                >
                  Notes
                </button>
              </div>
            </div>
          ))
        )}
      </section>
      <section className="panel spaced">
        <h2>Mistake notebook</h2>
        {!mistakes.length ? (
          <Empty
            title="Nothing to revisit right now"
            description="Add mistakes from your mocks so you know what to practise next."
          />
        ) : (
          mistakes.map((m) => (
            <article className="mistake-entry" key={m.id}>
              <div className="section-title">
                <Badge color={m.resolved ? "green" : "amber"}>
                  {m.resolved ? "Resolved" : m.category}
                </Badge>
                <div className="row-actions">
                  <button
                    className="icon-button"
                    aria-label="Edit mistake"
                    onClick={() => edit({ kind: "mistakes", value: { ...m } })}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    className="icon-button"
                    aria-label="Delete mistake"
                    onClick={() => setDeleting(m)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              <h3>{m.question}</h3>
              {m.explanation && <p>{m.explanation}</p>}
              <div className="mistake-bottom">
                <span>
                  {data.chapters.find((c) => c.id === m.chapter_id)?.title ??
                    "General practice"}{" "}
                  · Review {m.next_review}
                </span>
                <div className="row-actions wrap-actions">
                  <div className="quick-chips">
                    {[1, 3, 7].map((d) => (
                      <button
                        key={d}
                        type="button"
                        className="quick-chip"
                        onClick={() =>
                          quickComplete(
                            "mistakes",
                            m,
                            addDays(today, d),
                            false,
                          )
                        }
                      >
                        +{d}d
                      </button>
                    ))}
                    <button
                      type="button"
                      className="quick-chip accent"
                      onClick={() =>
                        quickComplete("mistakes", m, m.next_review, true)
                      }
                    >
                      Solved ✓
                    </button>
                  </div>
                  <button
                    className="button"
                    onClick={() => setReview({ kind: "mistakes", row: m })}
                  >
                    <Check size={16} />
                    Record review
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </section>
      {reviews.length > 0 && (
        <section className="panel spaced">
          <h2>Review history</h2>
          {reviews.slice(0, 20).map((r) => (
            <div className="history-row" key={r.id}>
              <Check size={16} />
              <span>
                {r.chapter_id
                  ? data.chapters.find((c) => c.id === r.chapter_id)?.title
                  : data.mistakes.find((m) => m.id === r.mistake_id)?.question}
                {r.notes && ` — ${r.notes}`}
              </span>
              <small>{r.reviewed_date}</small>
            </div>
          ))}
        </section>
      )}
      {review && (
        <FormDialog
          title="Record a review"
          saveLabel="Save review"
          initial={{
            next_review: addDays(today, 3),
            notes: "",
            resolved:
              review.kind === "mistakes" && "resolved" in review.row
                ? review.row.resolved
                : false,
          }}
          fields={[
            {
              key: "next_review",
              label: "Next review date",
              type: "date",
              required: review.kind === "mistakes",
              nullable: review.kind === "chapters",
              hint: `Suggested: tomorrow (${addDays(today, 1)}), in 3 days (${addDays(today, 3)}), or in a week (${addDays(today, 7)}).`,
            },
            { key: "notes", label: "What did you learn?", type: "textarea" },
            ...(review.kind === "mistakes"
              ? [
                  {
                    key: "resolved",
                    label: "I can solve this confidently now",
                    type: "checkbox" as const,
                  },
                ]
              : []),
          ]}
          onClose={() => setReview(null)}
          onSave={(v) =>
            act(
              () =>
                repo.completeReview(
                  workspace.id,
                  review.kind,
                  review.row.id,
                  review.row.version,
                  v.next_review as string | null,
                  String(v.notes),
                  Boolean(v.resolved),
                ),
              "Review recorded",
            )
          }
        />
      )}
      {deleting && (
        <ConfirmDelete
          onClose={() => setDeleting(null)}
          onConfirm={() => remove("mistakes", deleting)}
        />
      )}
    </>
  );
}
