import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { Repository } from "../data/repository";
import { supabase } from "../data/supabase";
import {
  emptyData,
  type StudyData,
  type Workspace,
  type Kind,
  type Base,
} from "../domain/types";
import { dayKey } from "../domain/logic";

const WORKSPACE_STORAGE_KEY = "eleventrack.workspace";

interface StudyContextValue {
  repo: Repository;
  data: StudyData;
  workspace: Workspace;
  workspaces: Workspace[];
  today: string;
  busy: boolean;
  notice: string;
  error: string;
  syncVersion: number;
  refresh: () => Promise<void>;
  selectWorkspace: (id: string) => void;
  save: (
    kind: Kind,
    value: Record<string, unknown>,
    message?: string,
  ) => Promise<void>;
  create: (
    kind: Kind,
    value: Record<string, unknown>,
    message?: string,
  ) => Promise<string>;
  remove: (kind: Kind, row: Base) => Promise<void>;
  act: (fn: () => Promise<unknown>, message?: string) => Promise<void>;
}

const Context = createContext<StudyContextValue | null>(null);

export function useStudy() {
  const value = useContext(Context);
  if (!value) throw new Error("Workspace provider missing");
  return value;
}

function pickInitialWorkspace(list: Workspace[]): string {
  const saved = sessionStorage.getItem(WORKSPACE_STORAGE_KEY);
  if (saved && list.some((w) => w.id === saved)) return saved;
  return list[0].id;
}

export function StudyProvider({
  repo,
  workspaces: initial,
  children,
}: {
  repo: Repository;
  workspaces: Workspace[];
  children: ReactNode;
}) {
  const [workspaces, setWorkspaces] = useState(initial),
    [id, setId] = useState(() => pickInitialWorkspace(initial)),
    [data, setData] = useState(emptyData),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [syncVersion, setSyncVersion] = useState(0);
  const [revoked, setRevoked] = useState(false);
  const generation = useRef(0),
    activeId = useRef(id);
  activeId.current = id;

  useEffect(() => {
    setWorkspaces(initial);
    const preferred = sessionStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (preferred && initial.some((w) => w.id === preferred)) {
      setId(preferred);
    } else if (!initial.some((w) => w.id === activeId.current)) {
      setId(initial[0].id);
    }
  }, [initial]);

  const selectWorkspace = useCallback((nextId: string) => {
    sessionStorage.setItem(WORKSPACE_STORAGE_KEY, nextId);
    setId(nextId);
  }, []);

  const workspace = workspaces.find((w) => w.id === id) ?? workspaces[0];

  const refresh = useCallback(async () => {
    const request = ++generation.current;
    try {
      const [next, ws] = await Promise.all([repo.load(id), repo.workspaces()]);
      if (request !== generation.current || activeId.current !== id) return;
      if (!ws.some((w) => w.id === id)) {
        setData(emptyData());
        setRevoked(true);
        setLoading(false);
        return;
      }
      setRevoked(false);
      setData(next);
      setWorkspaces(ws);
      setError("");
      setLoading(false);
      setSyncVersion((v) => v + 1);
    } catch (e) {
      if (request === generation.current) {
        setError((e as Error).message);
        setLoading(false);
      }
    }
  }, [id, repo]);

  useEffect(() => {
    setLoading(true);
    setData(emptyData());
    void refresh();
    const onFocus = () => {
      if (navigator.onLine) void refresh();
    };
    const onPoll = () => {
      if (!document.hidden && navigator.onLine) void refresh();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onFocus);
    const poll = setInterval(onPoll, 15000);
    const channel = supabase
      ? supabase
          .channel("study-" + id)
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "activity_log",
              filter: `workspace_id=eq.${id}`,
            },
            onFocus,
          )
          .subscribe()
      : null;
    return () => {
      generation.current++;
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onFocus);
      clearInterval(poll);
      if (channel) void supabase!.removeChannel(channel);
    };
  }, [id, refresh]);

  // Mutations run one after another instead of rejecting a second tap with
  // "Another change is saving". Fast taps on quick-log chips used to be lost.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const act = (fn: () => Promise<unknown>, message = "Saved") => {
    const run = async () => {
      pending.current++;
      setBusy(true);
      setError("");
      try {
        await fn();
        await refresh();
        setNotice(message);
      } catch (e) {
        setError((e as Error).message);
        throw e;
      } finally {
        pending.current--;
        if (pending.current === 0) setBusy(false);
      }
    };
    const next = queue.current.then(run, run);
    queue.current = next.catch(() => {});
    return next;
  };

  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 3500);
      return () => clearTimeout(t);
    }
  }, [notice]);

  if (revoked)
    return (
      <div className="setup-page">
        <section className="panel">
          <h1>Workspace access has changed.</h1>
          <p>
            This workspace is no longer shared with your account. Open your
            workspace list to continue.
          </p>
          <button
            className="button primary"
            onClick={() => {
              sessionStorage.removeItem(WORKSPACE_STORAGE_KEY);
              location.reload();
            }}
          >
            Open my workspaces
          </button>
        </section>
      </div>
    );

  return (
    <Context.Provider
      value={{
        repo,
        data,
        workspace,
        workspaces,
        today: dayKey(new Date(), workspace.timezone),
        busy,
        notice,
        error,
        syncVersion,
        refresh,
        selectWorkspace,
        save: (k, v, message?: string) =>
          act(() => repo.save(k, id, v), message),
        create: async (k, v, message) => {
          let created = "";
          await act(async () => {
            created = await repo.create(k, id, v);
          }, message);
          return created;
        },
        remove: (k, r) => act(() => repo.remove(k, r), "Deleted"),
        act,
      }}
    >
      {loading ? (
        <div className="loading-screen">Loading your study space…</div>
      ) : (
        children
      )}
    </Context.Provider>
  );
}
