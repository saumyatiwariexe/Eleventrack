import { useEffect, useMemo, useState, Component, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, supabaseConfigError } from "./data/supabase";
import { Repository } from "./data/repository";
import { StudyProvider, useStudy } from "./context/StudyContext";
import { Shell, type Page } from "./components/Shell";
import { EntityEditor, type Editing } from "./components/EntityEditor";
import { StudyPet } from "./components/StudyPet";
import { Auth } from "./pages/Auth";
import { Setup } from "./pages/Setup";
import { Today } from "./pages/Today";
import { Syllabus } from "./pages/Syllabus";
import { History } from "./pages/History";
import { Focus } from "./pages/Focus";
import { Mocks } from "./pages/Mocks";
import { Revision } from "./pages/Revision";
import { Shortlist } from "./pages/Shortlist";
import { Settings } from "./pages/Settings";
import type { Workspace } from "./domain/types";

const pages: Page[] = [
  "Today",
  "History",
  "Syllabus",
  "Focus",
  "Mocks",
  "Revision",
  "DU shortlist",
  "Settings",
];

function WorkspaceApp({
  exit,
  newWorkspace,
  userEmail,
}: {
  exit: () => void;
  newWorkspace: () => void;
  userEmail?: string;
}) {
  const { workspace } = useStudy();
  const [page, setPage] = useState<Page>(() => {
      const p = sessionStorage.getItem("eleventrack.page") as Page;
      return pages.includes(p) ? p : "Today";
    }),
    [editing, setEditing] = useState<Editing | null>(null);
  const navigate = (p: Page) => {
    setPage(p);
    sessionStorage.setItem("eleventrack.page", p);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  useEffect(() => {
    setEditing(null);
  }, [workspace.id]);
  return (
    <Shell
      page={page}
      onNavigate={navigate}
      onExit={exit}
      onNewWorkspace={newWorkspace}
      userEmail={userEmail}
    >
      <div key={workspace.id}>
        {page === "Today" ? (
          <Today edit={setEditing} navigate={navigate} />
        ) : page === "History" ? (
          <History />
        ) : page === "Syllabus" ? (
          <Syllabus edit={setEditing} />
        ) : page === "Focus" ? (
          <Focus />
        ) : page === "Mocks" ? (
          <Mocks edit={setEditing} />
        ) : page === "Revision" ? (
          <Revision edit={setEditing} />
        ) : page === "DU shortlist" ? (
          <Shortlist edit={setEditing} />
        ) : (
          <Settings onNewWorkspace={newWorkspace} />
        )}
      </div>
      {editing && (
        <EntityEditor editing={editing} onClose={() => setEditing(null)} />
      )}
      <StudyPet />
    </Shell>
  );
}

function Application() {
  const [session, setSession] = useState<Session | null>(null),
    [authReady, setAuthReady] = useState(!supabase),
    [recovery, setRecovery] = useState(false),
    [workspaces, setWorkspaces] = useState<Workspace[] | null>(null),
    [error, setError] = useState(""),
    [creating, setCreating] = useState(false),
    [reload, setReload] = useState(0),
    [online, setOnline] = useState(navigator.onLine);
  const repo = useMemo(() => new Repository(), []);

  useEffect(() => {
    const url = new URL(location.href);
    const invite = url.searchParams.get("invite");
    if (invite) {
      sessionStorage.setItem("eleventrack.invite", invite.trim());
      url.searchParams.delete("invite");
      history.replaceState(null, "", url);
    }
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (alive) {
        setSession(data.session);
        setAuthReady(true);
        if (error) setError(error.message);
      }
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setAuthReady(true);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    setWorkspaces(null);
    setError("");
    if (session) {
      repo
        .workspaces()
        .then((ws) => {
          if (alive) setWorkspaces(ws);
        })
        .catch((e) => {
          if (alive) setError(e.message);
        });
    }
    return () => {
      alive = false;
    };
  }, [repo, session?.user.id, reload]);

  const exit = async () => {
    sessionStorage.removeItem("eleventrack.page");
    sessionStorage.removeItem("eleventrack.workspace");
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) setError(error.message);
    }
    setCreating(false);
  };

  if (supabaseConfigError)
    return (
      <div className="setup-page">
        <section className="panel">
          <h1>Supabase configuration needs attention.</h1>
          <p className="error" role="alert">
            {supabaseConfigError}
          </p>
          <p>
            Update <code>VITE_SUPABASE_URL</code> and{" "}
            <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in your deployment
            environment and redeploy.
          </p>
        </section>
      </div>
    );
  if (!authReady)
    return <div className="loading-screen">Opening your study space…</div>;
  if (recovery || !session)
    return (
      <Auth
        recovery={recovery}
        onRecovered={() => setRecovery(false)}
      />
    );
  if (error)
    return (
      <div className="setup-page">
        <section className="panel">
          <h1>We couldn’t open your workspace.</h1>
          <p className="error" role="alert">
            {error}
          </p>
          <p>
            Check your connection and that the Supabase migrations have been
            applied.
          </p>
          <div className="form-actions">
            <button
              className="button primary"
              onClick={() => setReload((x) => x + 1)}
            >
              Try again
            </button>
            <button className="button" onClick={() => void exit()}>
              Back to sign in
            </button>
          </div>
        </section>
      </div>
    );
  if (!workspaces)
    return <div className="loading-screen">Loading your workspaces…</div>;
  if (!workspaces.length || creating)
    return (
      <Setup
        onCreated={(workspaceId) => {
          if (workspaceId) {
            sessionStorage.setItem("eleventrack.workspace", workspaceId);
          }
          setCreating(false);
          setReload((x) => x + 1);
        }}
        allowCancel={workspaces.length > 0}
        onCancel={() => setCreating(false)}
      />
    );
  return (
    <>
      {!online && (
        <div className="offline-banner" role="status">
          You’re offline. Cloud changes cannot sync until your connection
          returns.
        </div>
      )}
      <StudyProvider
        key={session.user.id}
        repo={repo}
        workspaces={workspaces}
      >
        <WorkspaceApp
          exit={() => void exit()}
          newWorkspace={() => setCreating(true)}
          userEmail={session.user.email}
        />
      </StudyProvider>
    </>
  );
}

class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="setup-page">
        <section className="panel">
          <h1>Something interrupted your study space.</h1>
          <p>Your saved data is still there. Reload to try again.</p>
          <button className="button primary" onClick={() => location.reload()}>
            Reload app
          </button>
        </section>
      </div>
    ) : (
      this.props.children
    );
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <Application />
    </ErrorBoundary>
  );
}
