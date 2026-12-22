import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  BookOpen,
  Timer,
  ClipboardCheck,
  RotateCcw,
  GraduationCap,
  Settings,
  ChevronDown,
  LogOut,
  Users,
  MoreHorizontal,
  Sparkles,
  Cloud,
  Flame,
  Moon,
  CalendarDays,
  Sun,
} from "lucide-react";
import { Brand } from "./UI";
import { useStudy } from "../context/StudyContext";
import { supabase } from "../data/supabase";

export type Page =
  | "Today"
  | "History"
  | "Syllabus"
  | "Focus"
  | "Mocks"
  | "Revision"
  | "DU shortlist"
  | "Settings";

const nav = [
  { name: "Today", icon: LayoutDashboard },
  { name: "History", icon: CalendarDays },
  { name: "Syllabus", icon: BookOpen },
  { name: "Mocks", icon: ClipboardCheck },
  { name: "Focus", icon: Timer },
  { name: "Revision", icon: RotateCcw },
  { name: "DU shortlist", icon: GraduationCap },
] as const;

export function Shell({
  page,
  onNavigate,
  onExit,
  onNewWorkspace,
  userEmail,
  children,
}: {
  page: Page;
  onNavigate: (p: Page) => void;
  onExit: () => void;
  onNewWorkspace: () => void;
  userEmail?: string;
  children: ReactNode;
}) {
  const {
    workspace,
    workspaces,
    selectWorkspace,
    busy,
    notice,
    error,
    refresh,
    act,
  } = useStudy();
  const [more, setMore] = useState(false);
  const [dark, setDark] = useState(
    () => document.documentElement.dataset.theme === "dark",
  );
  const [pendingInvite, setPendingInvite] = useState(
    () => sessionStorage.getItem("eleventrack.invite") ?? "",
  );
  const toggleTheme = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("eleventrack.theme", next);
    setDark(next === "dark");
  };
  const navigate = (p: Page) => {
    onNavigate(p);
    setMore(false);
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar">
        <Brand />
        <div className="workspace-switch">
          <span className="workspace-avatar">
            {workspace.learner_name[0]?.toUpperCase()}
          </span>
          <div>
            <strong>{workspace.learner_name}’s space</strong>
            <span>CUET {workspace.exam_year}</span>
          </div>
          <ChevronDown size={15} />
          {workspaces.length > 1 && (
            <select
              aria-label="Switch workspace"
              value={workspace.id}
              disabled={busy}
              onChange={(e) => selectWorkspace(e.target.value)}
            >
              {workspaces.map((w) => (
                <option value={w.id} key={w.id}>
                  {w.learner_name}
                </option>
              ))}
            </select>
          )}
        </div>
        <nav aria-label="Main navigation">
          {nav.map((item) => (
            <button
              key={item.name}
              className={page === item.name ? "nav-item active" : "nav-item"}
              onClick={() => navigate(item.name)}
            >
              <item.icon size={19} />
              {item.name}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="journey-note">
            <Sparkles size={22} />
            <strong>One chapter closer.</strong>
            <p>
              Small steps count.
              <br />
              Keep showing up.
            </p>
          </div>
          <button
            className={page === "Settings" ? "nav-item active" : "nav-item"}
            onClick={() => navigate("Settings")}
          >
            <Settings size={19} />
            Workspace settings
          </button>
          <button className="nav-item" onClick={onExit}>
            <LogOut size={19} />
            Sign out
          </button>
          <div className="profile">
            <div className="profile-icon">
              <Users size={18} />
            </div>
            <div>
              <strong>{userEmail || "Shared study space"}</strong>
              <span>Shared workspace · Equal access</span>
            </div>
          </div>
        </div>
      </aside>
      <div className="main-wrap">
        <header className="topbar">
          <div className="breadcrumb">
            <span>My workspace</span>
            <span>/</span>
            <strong>{page}</strong>
          </div>
          <div className="topbar-right">
            <span className="sync-status">
              <Cloud size={15} />
              {busy ? "Saving…" : "Connected"}
            </span>
            <button
              type="button"
              className="icon-button theme-toggle"
              aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
              title={dark ? "Light theme" : "Dark theme"}
              onClick={toggleTheme}
            >
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              className="avatar"
              aria-label="Open workspace settings"
              onClick={() => navigate("Settings")}
            >
              {workspace.learner_name[0]?.toUpperCase()}
            </button>
          </div>
          <div className="mobile-brand">
            <Sparkles size={21} />
            eleventrack.
          </div>
        </header>
        <main id="main">
          {pendingInvite && (
            <div className="setup-note" role="status">
              <div>
                <strong>You have a pending workspace invitation.</strong>{" "}
                <button
                  type="button"
                  className="text-button"
                  disabled={busy}
                  onClick={() =>
                    void act(async () => {
                      const { data, error } = await supabase!.rpc(
                        "accept_invite",
                        { token: pendingInvite.trim() },
                      );
                      if (error) throw error;
                      sessionStorage.removeItem("eleventrack.invite");
                      setPendingInvite("");
                      if (data) selectWorkspace(String(data));
                    }, "Workspace joined").catch(() => {})
                  }
                >
                  Accept invitation
                </button>{" "}
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    sessionStorage.removeItem("eleventrack.invite");
                    setPendingInvite("");
                  }}
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
          {error && (
            <div className="error global-error" role="alert">
              {error}
              <button className="text-button" onClick={() => void refresh()}>
                Reload data
              </button>
            </div>
          )}
          {children}
        </main>
        <footer className="page-footer">
          <span>Progress over perfection.</span>
          <span>
            <Flame size={13} /> A little, every day.
          </span>
        </footer>
      </div>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {nav.slice(0, 4).map((n) => (
          <button
            className={page === n.name ? "active" : ""}
            key={n.name}
            onClick={() => navigate(n.name)}
          >
            <n.icon size={21} />
            <span>{n.name}</span>
          </button>
        ))}
        <button
          onClick={() => setMore(!more)}
          className={
            more ||
            ["Focus", "Revision", "DU shortlist", "Settings"].includes(page)
              ? "active"
              : ""
          }
          aria-expanded={more}
        >
          <MoreHorizontal size={21} />
          <span>More</span>
        </button>
      </nav>
      {more && (
        <div className="more-menu">
          {(["Focus", "Revision", "DU shortlist", "Settings"] as Page[]).map((p) => (
            <button key={p} onClick={() => navigate(p)}>
              {p}
            </button>
          ))}
          {workspaces.length > 1 && (
            <select
              aria-label="Switch workspace"
              value={workspace.id}
              onChange={(e) => {
                selectWorkspace(e.target.value);
                setMore(false);
              }}
            >
              {workspaces.map((w) => (
                <option value={w.id} key={w.id}>
                  {w.learner_name}
                </option>
              ))}
            </select>
          )}
          <button onClick={onNewWorkspace}>New workspace</button>
          <button onClick={onExit}>Sign out</button>
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          <Cloud size={18} />
          {notice}
        </div>
      )}
    </div>
  );
}
