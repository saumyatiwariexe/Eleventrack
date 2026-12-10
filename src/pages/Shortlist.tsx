import { useState } from "react";
import {
  GraduationCap,
  ArrowUpRight,
  Pencil,
  Trash2,
  Plus,
  Check,
  Search,
} from "lucide-react";
import { useStudy } from "../context/StudyContext";
import { safeUrl } from "../domain/logic";
import {
  DU_BSC_COLLEGES,
  DU_CSAS_URL,
  formatCollegeNotes,
  type Campus,
} from "../data/duColleges";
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
  const { data, workspace, repo, act, save, remove, busy } = useStudy();
  const [deleting, setDeleting] = useState<CollegeTarget | null>(null);
  const [campus, setCampus] = useState<"all" | Campus>("all");
  const [pcbOnly, setPcbOnly] = useState(false);
  const [search, setSearch] = useState("");

  const shortlistedNames = new Set(
    data.college_targets.map((c) => c.college.trim().toLowerCase()),
  );
  const nextPref = Math.min(
    100,
    data.college_targets.reduce((m, c) => Math.max(m, c.preference), 0) + 1,
  );
  const missingPcb = DU_BSC_COLLEGES.filter(
    (c) => c.pcbEligible && !shortlistedNames.has(c.college.trim().toLowerCase()),
  );
  const directory = DU_BSC_COLLEGES.filter((c) => {
    if (campus !== "all" && c.campus !== campus) return false;
    if (pcbOnly && !c.pcbEligible) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchesCollege = c.college.toLowerCase().includes(q);
      const matchesCourse = [...c.pcbCourses, ...c.pcmCourses].some((x) =>
        x.toLowerCase().includes(q),
      );
      if (!matchesCollege && !matchesCourse) return false;
    }
    return true;
  });

  return (
    <>
      <PageHeading
        title="Keep your possibilities open."
        description="Your DU B.Sc. shortlist plus multi-source expected CUET cutoff references across DU colleges."
        action={
          <div className="row-actions">
            {missingPcb.length > 0 && (
              <button
                className="button"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      repo.importDuColleges(
                        workspace.id,
                        workspace.exam_year,
                        data.college_targets,
                        missingPcb,
                      ),
                    `Added ${missingPcb.length} PCB-eligible DU colleges`,
                  ).catch(() => {})
                }
              >
                <Plus size={16} />
                Shortlist all PCB ({missingPcb.length})
              </button>
            )}
            <AddButton onClick={() => edit({ kind: "college_targets" })}>
              Add college
            </AddButton>
          </div>
        }
      />
      <div className="shortlist-note">
        <GraduationCap size={28} />
        <div>
          <strong>Verify official eligibility &amp; round cutoffs on DU CSAS.</strong>
          <p>
            Expected cutoffs below combine General (UR) trend ranges from
            Collegedunia, Careers360, Shiksha, SciAstra, and past DU CSAS rounds
            (marked on 750 for 3 domains, 600 in older cycles, or 1000 for
            4-paper courses). Reserved categories have lower thresholds.{" "}
            <a href={DU_CSAS_URL} target="_blank" rel="noopener noreferrer">
              Official DU Admissions Portal
            </a>
          </p>
        </div>
      </div>

      {!data.college_targets.length ? (
        <section className="panel spaced">
          <Empty
            title="What does your next chapter look like?"
            description="Pick any DU college below or add a custom course target to build your preference list."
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

      <section className="panel spaced">
        <div className="section-title">
          <div>
            <h2>DU B.Sc. Colleges &amp; Multi-Source Cutoffs</h2>
            <p className="muted">
              Showing {directory.length} of {DU_BSC_COLLEGES.length} DU colleges
              offering B.Sc. courses
            </p>
          </div>
        </div>
        <div className="filter-bar">
          <div className="tabs">
            {(
              ["all", "North Campus", "South Campus", "Central", "Off-Campus"] as const
            ).map((c) => (
              <button
                key={c}
                className={campus === c ? "active" : ""}
                onClick={() => setCampus(c)}
              >
                {c === "all" ? "All campuses" : c}
              </button>
            ))}
          </div>
          <div className="search-controls">
            <label className="search-input">
              <Search size={17} />
              <input
                placeholder="Search DU college or B.Sc. course"
                aria-label="Search DU college or B.Sc. course"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <button
              type="button"
              className={`button ${pcbOnly ? "primary" : ""}`}
              onClick={() => setPcbOnly((v) => !v)}
            >
              {pcbOnly ? "PCB eligible only ✓" : "PCB eligible only"}
            </button>
          </div>
        </div>

        {directory.length === 0 ? (
          <Empty
            title="No DU B.Sc. colleges match this filter"
            description="Try clearing the search query or switching campus filters."
            action={
              <button
                className="button"
                onClick={() => {
                  setCampus("all");
                  setPcbOnly(false);
                  setSearch("");
                }}
              >
                Reset filters
              </button>
            }
          />
        ) : (
          <div className="du-directory">
            {directory.map((item) => {
              const alreadyAdded = shortlistedNames.has(
                item.college.trim().toLowerCase(),
              );
              const primaryCourse =
                item.pcbCourses[0] ?? item.pcmCourses[0] ?? "B.Sc.";
              return (
                <article className="du-card" key={item.id}>
                  <div className="section-title">
                    <div className="row-actions">
                      <Badge color={item.pcbEligible ? "green" : "neutral"}>
                        {item.pcbEligible ? "PCB eligible" : "Math / PCM required"}
                      </Badge>
                      <Badge>{item.campus}</Badge>
                      <Badge>{item.gender}</Badge>
                    </div>
                  </div>
                  <h3>{item.college}</h3>
                  {item.pcbCourses.length > 0 && (
                    <div className="du-courses">
                      <small>PCB B.Sc. courses</small>
                      <p>{item.pcbCourses.join(" · ")}</p>
                    </div>
                  )}
                  {item.pcmCourses.length > 0 && (
                    <div className="du-courses">
                      <small>Math / PCM B.Sc. courses</small>
                      <p>{item.pcmCourses.join(" · ")}</p>
                    </div>
                  )}
                  <div className="cutoff-box">
                    {item.cutoffPcb && (
                      <p>
                        <strong>Expected PCB cutoff:</strong> {item.cutoffPcb}
                      </p>
                    )}
                    {item.cutoffOther && (
                      <p>
                        <strong>Expected other B.Sc. cutoff:</strong>{" "}
                        {item.cutoffOther}
                      </p>
                    )}
                    <small>
                      Sources: {item.sources.join(", ")} · {item.eligibilityNote}
                    </small>
                  </div>
                  <div className="college-actions">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-button"
                    >
                      College website
                      <ArrowUpRight size={15} />
                    </a>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="button"
                        onClick={() =>
                          edit({
                            kind: "college_targets",
                            value: {
                              college: item.college,
                              course: primaryCourse,
                              url: item.url,
                              year: workspace.exam_year,
                              notes: formatCollegeNotes(item),
                              preference: nextPref,
                            },
                          })
                        }
                      >
                        Choose course
                      </button>
                      <button
                        type="button"
                        className="button primary"
                        disabled={busy || alreadyAdded}
                        onClick={() =>
                          void save("college_targets", {
                            college: item.college,
                            course: primaryCourse,
                            url: item.url,
                            year: workspace.exam_year,
                            notes: formatCollegeNotes(item),
                            preference: nextPref,
                          }).catch(() => {})
                        }
                      >
                        {alreadyAdded ? (
                          <>
                            <Check size={15} />
                            Shortlisted
                          </>
                        ) : (
                          <>
                            <Plus size={15} />
                            Shortlist
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {deleting && (
        <ConfirmDelete
          onClose={() => setDeleting(null)}
          onConfirm={() => remove("college_targets", deleting)}
        />
      )}
    </>
  );
}
