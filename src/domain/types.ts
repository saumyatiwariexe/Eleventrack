export interface Base {
  id: string;
  workspace_id: string;
  version: number;
  created_by?: string;
  updated_by?: string;
  updated_at?: string;
}
export interface Workspace {
  id: string;
  name: string;
  learner_name: string;
  exam_year: number;
  exam_date: string | null;
  timezone: string;
  mock_target: number;
  mock_types: ("full" | "subject")[];
  version: number;
}
export interface Segment {
  start: string;
  end: string;
}
export interface Subject extends Base {
  name: string;
  color: string;
}
export interface Chapter extends Base {
  subject_id: string;
  title: string;
  status: "Not started" | "Learning" | "Practising" | "Revised";
  difficulty: "Easy" | "Medium" | "Hard";
  confidence: number;
  weightage: "" | "High" | "Medium" | "Low";
  weightage_percent: number | null;
  weightage_kind: "estimate" | "official" | "personal";
  weightage_source: string;
  weightage_year: number | null;
  notes: string;
  last_revised: string | null;
  next_review: string | null;
}
export interface Topic extends Base {
  chapter_id: string;
  title: string;
  done: boolean;
}
export interface Task extends Base {
  title: string;
  subject_id: string | null;
  chapter_id: string | null;
  due_date: string;
  minutes: number;
  priority: "High" | "Medium" | "Low";
  done: boolean;
}
export interface StudySession extends Base {
  subject_id: string | null;
  chapter_id: string | null;
  segments: Segment[];
  notes: string;
}
export interface ActiveTimer extends Base {
  subject_id: string | null;
  chapter_id: string | null;
  segments: Segment[];
  running_since: string | null;
  mode: "stopwatch" | "pomodoro";
  focus_minutes: number;
  break_minutes: number;
}
export interface Goal extends Base {
  effective_date: string;
  minutes: number;
}
export interface Series extends Base {
  title: string;
  planned: number;
  notes: string;
}
export interface Mock extends Base {
  title: string;
  series_id: string | null;
  subject_id: string | null;
  type: "full" | "subject";
  status: "planned" | "completed" | "reviewed";
  scheduled_date: string;
  completed_date: string | null;
  score: number | null;
  max_score: number;
  attempted: number;
  correct: number;
  incorrect: number;
  minutes: number;
  notes: string;
}
export interface Mistake extends Base {
  mock_id: string | null;
  chapter_id: string | null;
  question: string;
  explanation: string;
  category: "concept" | "careless" | "time";
  next_review: string;
  resolved: boolean;
}
export interface Review extends Base {
  chapter_id: string | null;
  mistake_id: string | null;
  reviewed_date: string;
  next_review: string | null;
  notes: string;
}
export interface CollegeTarget extends Base {
  college: string;
  course: string;
  url: string;
  year: number;
  notes: string;
  preference: number;
}
export interface EntityMap {
  subjects: Subject;
  chapters: Chapter;
  topics: Topic;
  tasks: Task;
  study_sessions: StudySession;
  active_timers: ActiveTimer;
  daily_goal_history: Goal;
  test_series: Series;
  mocks: Mock;
  mistakes: Mistake;
  revision_reviews: Review;
  college_targets: CollegeTarget;
}
export type Kind = keyof EntityMap;
export type StudyData = { [K in Kind]: EntityMap[K][] };
export const kinds: Kind[] = [
  "subjects",
  "chapters",
  "topics",
  "tasks",
  "study_sessions",
  "active_timers",
  "daily_goal_history",
  "test_series",
  "mocks",
  "mistakes",
  "revision_reviews",
  "college_targets",
];
export const emptyData = (): StudyData =>
  Object.fromEntries(kinds.map((k) => [k, []])) as unknown as StudyData;
export interface Member {
  user_id: string;
  email: string;
  workspace_id: string;
}
export interface PendingInvite {
  id: string;
  email: string;
  expires_at: string;
}
export interface Activity {
  id: number;
  entity: string;
  action: string;
  actor_id: string;
  created_at: string;
}
