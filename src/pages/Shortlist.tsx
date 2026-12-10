import { useState } from "react";
import { GraduationCap, ArrowUpRight, Pencil, Trash2 } from "lucide-react";
import { useStudy } from "../context/StudyContext";
import { safeUrl } from "../domain/logic";
import {
  PageHeading,
  AddButton,
  Empty,
  Badge,
  ConfirmDelete,
} from "../components/UI";
import type { Editing } from "../components/EntityEditor";
import type { CollegeTarget } from "../domain/types";
export function Shortlist({ edit }: { edit: (e: Editing) => void }) {
  const { data, remove } = useStudy();
  const [deleting, setDeleting] = useState<CollegeTarget | null>(null);
  return (
    <>
      <PageHeading
        title="Keep your possibilities open."
        description="A place for the DU courses and colleges you’re curious about."
        action={
          <AddButton onClick={() => edit({ kind: "college_targets" })}>
            Add college
          </AddButton>
        }
      />
      <div className="shortlist-note">
        <GraduationCap size={28} />
        <div>
          <strong>Your course choice can grow with you.</strong>
          <p>
            Save official admission links and notes for the relevant year. A
            bookmark does not confirm eligibility; check the required CUET
            subjects for each course.
          </p>
        </div>
      </div>
      {!data.college_targets.length ? (
        <section className="panel spaced">
          <Empty
            title="What does your next chapter look like?"
            description="Start a shortlist of B.Sc. courses and colleges. You can decide on the order later."
            action={
              <AddButton onClick={() => edit({ kind: "college_targets" })}>
                Add your first college
              </AddButton>
            }
          />
        </section>
      ) : (
        <div className="college-grid">
          {[...data.college_targets]
            .sort((a, b) => a.preference - b.preference)
            .map((c) => (
              <article className="panel college-card" key={c.id}>
                <div className="section-title">
                  <Badge color="green">Preference {c.preference}</Badge>
                  <span className="muted">{c.year}</span>
                </div>
                <GraduationCap size={32} className="college-icon" />
                <h2>{c.college}</h2>
                <h3>{c.course}</h3>
                <p>
                  {c.notes ||
                    "Add notes about eligibility, subjects or what you like about this course."}
                </p>
                <div className="college-actions">
                  {safeUrl(c.url) && (
                    <a
                      href={safeUrl(c.url)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-button"
                    >
                      Official information
                      <ArrowUpRight size={16} />
                    </a>
                  )}
                  <div className="row-actions">
                    <button
                      className="icon-button"
                      aria-label={`Edit ${c.college}`}
                      onClick={() =>
                        edit({ kind: "college_targets", value: { ...c } })
                      }
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="icon-button"
                      aria-label={`Delete ${c.college}`}
                      onClick={() => setDeleting(c)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
        </div>
      )}
      {deleting && (
        <ConfirmDelete
          onClose={() => setDeleting(null)}
          onConfirm={() => remove("college_targets", deleting)}
        />
      )}
    </>
  );
}
