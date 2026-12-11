import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PictureInPicture2, Sparkles, X } from "lucide-react";
import { useStudy } from "../context/StudyContext";
import { dailyMinutes, goalFor, metGoal, minutesText } from "../domain/logic";

const SLEEP_KEY = "eleventrack.pet.sleeping";
const PET_CHANNEL = "eleventrack.pet.sync";

const STATIC_MESSAGES = [
  {
    tag: "water",
    text: "Hydration check bestie, go sip some water rn 💧",
  },
  {
    tag: "water",
    text: "No thoughts just H2O — take a quick water break queen ✨",
  },
  {
    tag: "focus",
    text: "Lock in era starts now, don’t let distractions win 🔒",
  },
  {
    tag: "focus",
    text: "Main character energy = finishing one chapter before scrolling 💅",
  },
  {
    tag: "tip",
    text: "NCERT lines are literally the blueprint, don’t sleep on summary boxes 📖",
  },
  {
    tag: "tip",
    text: "Wrong mock Q? Log it in mistakes so it never catches u lacking again 📝",
  },
  {
    tag: "motivation",
    text: "25 mins on the timer > doomscrolling for 2 hrs, trust the process 💖",
  },
  {
    tag: "motivation",
    text: "Delulu is NOT the solulu — tiny daily study blocks ARE ✨",
  },
  {
    tag: "tip",
    text: "Posture check!! Unclench your jaw, drop your shoulders & focus 🎀",
  },
];

function isFullscreenActive(): boolean {
  if (document.fullscreenElement) return true;
  if (window.matchMedia?.("(display-mode: fullscreen)").matches) return true;
  if (navigator.webdriver) return false;
  return (
    typeof window.screen?.width === "number" &&
    typeof window.screen?.height === "number" &&
    window.innerWidth >= window.screen.width - 2 &&
    window.innerHeight >= window.screen.height - 2
  );
}

function PixelBunny({
  sleeping,
  facingLeft,
  step,
}: {
  sleeping: boolean;
  facingLeft: boolean;
  step: number;
}) {
  return (
    <svg
      width="60"
      height="60"
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      style={{
        transform: `scaleX(${facingLeft ? -1 : 1}) translateY(${sleeping ? 2 : step % 2 === 0 ? 0 : -1}px)`,
      }}
    >
      {/* Ears */}
      <rect x="4" y="1" width="2" height="4" fill="#fbcfe8" />
      <rect x="5" y="2" width="1" height="3" fill="#f472b6" />
      <rect x="10" y="1" width="2" height="4" fill="#fbcfe8" />
      <rect x="10" y="2" width="1" height="3" fill="#f472b6" />

      {/* Cute magenta bow */}
      <rect x="9" y="3" width="1" height="2" fill="#db2777" />
      <rect x="10" y="3" width="2" height="1" fill="#ec4899" />
      <rect x="12" y="3" width="1" height="2" fill="#db2777" />
      <rect x="10" y="4" width="2" height="1" fill="#be185d" />

      {/* Head */}
      <rect x="3" y="5" width="10" height="6" fill="#fff1f5" />
      <rect x="4" y="4" width="8" height="1" fill="#fff1f5" />
      <rect x="2" y="6" width="1" height="4" fill="#fbcfe8" />
      <rect x="13" y="6" width="1" height="4" fill="#fbcfe8" />

      {/* Eyes & cheeks */}
      {sleeping ? (
        <>
          <rect x="5" y="7" width="2" height="1" fill="#500724" />
          <rect x="9" y="7" width="2" height="1" fill="#500724" />
          <rect x="4" y="8" width="2" height="1" fill="#f9a8d4" />
          <rect x="10" y="8" width="2" height="1" fill="#f9a8d4" />
        </>
      ) : (
        <>
          <rect x="5" y="7" width="1" height="2" fill="#381b2d" />
          <rect x="5" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="10" y="7" width="1" height="2" fill="#381b2d" />
          <rect x="10" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="4" y="9" width="2" height="1" fill="#f9a8d4" />
          <rect x="10" y="9" width="2" height="1" fill="#f9a8d4" />
          <rect x="7" y="9" width="2" height="1" fill="#ec4899" />
        </>
      )}

      {/* Body & dress */}
      <rect x="4" y="11" width="8" height="3" fill="#f472b6" />
      <rect x="5" y="11" width="6" height="1" fill="#fbcfe8" />
      <rect x="3" y="12" width="1" height="2" fill="#fff1f5" />
      <rect x="12" y="12" width="1" height="2" fill="#fff1f5" />

      {/* Pixel feet */}
      {sleeping ? (
        <>
          <rect x="4" y="14" width="3" height="1" fill="#f9a8d4" />
          <rect x="9" y="14" width="3" height="1" fill="#f9a8d4" />
        </>
      ) : step % 2 === 0 ? (
        <>
          <rect x="5" y="14" width="2" height="1" fill="#fbcfe8" />
          <rect x="9" y="14" width="2" height="1" fill="#fbcfe8" />
        </>
      ) : (
        <>
          <rect x="4" y="14" width="2" height="1" fill="#fbcfe8" />
          <rect x="10" y="14" width="2" height="1" fill="#fbcfe8" />
        </>
      )}
    </svg>
  );
}

export function StudyPet() {
  const { data, workspace, today } = useStudy();
  const [sleeping, setSleeping] = useState(
    () => localStorage.getItem(SLEEP_KEY) === "1",
  );
  const [fullscreen, setFullscreen] = useState(isFullscreenActive);
  const [x, setX] = useState(() =>
    typeof window !== "undefined"
      ? Math.max(24, Math.min(window.innerWidth - 120, 260))
      : 260,
  );
  const [facingLeft, setFacingLeft] = useState(false);
  const [step, setStep] = useState(0);
  const [bubbleOpen, setBubbleOpen] = useState(true);
  const [msgIdx, setMsgIdx] = useState(0);
  const [pipActive, setPipActive] = useState(false);
  const [hovered, setHovered] = useState(false);

  const dirRef = useRef(1);
  const tabId = useRef(Math.random().toString(36).slice(2));
  const pipWinRef = useRef<Window | null>(null);

  const totals = useMemo(
    () => dailyMinutes(data.study_sessions, workspace.timezone),
    [data.study_sessions, workspace.timezone],
  );
  const studied = totals[today] ?? 0;
  const goal = goalFor(data.daily_goal_history, today);
  const goalMet = metGoal(totals, data.daily_goal_history, today);
  const due =
    data.mistakes.filter((m) => !m.resolved && m.next_review <= today).length +
    data.chapters.filter((c) => c.next_review && c.next_review <= today).length;
  const timerRunning = Boolean(data.active_timers[0]?.running_since);

  const messages = useMemo(() => {
    const dynamic: { tag: string; text: string }[] = [];
    if (timerRunning) {
      dynamic.push({
        tag: "focus",
        text: "Timer’s ticking!! We are SO locked in rn, don’t touch that phone 🔥",
      });
    }
    if (goalMet) {
      dynamic.push({
        tag: "streak",
        text: "Daily goal devoured, zero crumbs left — red streak secured ❤️💅",
      });
    } else if (studied + 1e-9 >= 60) {
      dynamic.push({
        tag: "streak",
        text: `Yellow 1h+ streak slayed! ${minutesText(Math.max(0, goal - studied))} more for your red goal 🔥`,
      });
    } else {
      dynamic.push({
        tag: "study",
        text: `${minutesText(Math.max(0, 60 - studied))} away from your yellow 1h+ streak bestie, lock in ✨`,
      });
    }
    if (due > 0) {
      dynamic.push({
        tag: "revision",
        text: `${due} revision${due > 1 ? "s" : ""} waiting in your notebook — quick slay before they pile up 📓`,
      });
    }
    return [...dynamic, ...STATIC_MESSAGES];
  }, [timerRunning, goalMet, studied, goal, due]);

  const currentMessage = messages[msgIdx % messages.length];

  const syncSleep = useCallback((next: boolean) => {
    setSleeping(next);
    localStorage.setItem(SLEEP_KEY, next ? "1" : "0");
    if (next) setBubbleOpen(false);
    try {
      const ch = new BroadcastChannel(PET_CHANNEL);
      ch.postMessage({ type: "sleep", sleeping: next, sender: tabId.current });
      ch.close();
    } catch {
      /* BroadcastChannel optional */
    }
  }, []);

  // Hide automatically when fullscreen is entered
  useEffect(() => {
    const check = () => {
      const fs = isFullscreenActive();
      setFullscreen(fs);
      if (fs && pipWinRef.current && !pipWinRef.current.closed) {
        pipWinRef.current.close();
      }
    };
    const mq = window.matchMedia?.("(display-mode: fullscreen)");
    document.addEventListener("fullscreenchange", check);
    window.addEventListener("resize", check);
    mq?.addEventListener?.("change", check);
    return () => {
      document.removeEventListener("fullscreenchange", check);
      window.removeEventListener("resize", check);
      mq?.removeEventListener?.("change", check);
    };
  }, []);

  // Cross-tab sync via BroadcastChannel + storage
  useEffect(() => {
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel(PET_CHANNEL);
      ch.onmessage = (ev) => {
        if (ev.data?.sender === tabId.current) return;
        if (ev.data?.type === "sleep") {
          setSleeping(Boolean(ev.data.sleeping));
          if (ev.data.sleeping) setBubbleOpen(false);
        } else if (ev.data?.type === "hop" && typeof ev.data.x === "number") {
          setX(Math.max(16, Math.min(window.innerWidth - 90, ev.data.x)));
          setFacingLeft(Boolean(ev.data.facingLeft));
        }
      };
    } catch {
      /* BroadcastChannel optional */
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === SLEEP_KEY) setSleeping(e.newValue === "1");
    };
    window.addEventListener("storage", onStorage);
    return () => {
      ch?.close();
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // Roam across viewport + bounce across open tabs
  useEffect(() => {
    if (sleeping || fullscreen || hovered) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const walk = setInterval(() => {
      setStep((s) => s + 1);
      setX((prev) => {
        const minX = window.innerWidth >= 851 ? 246 : 16;
        const maxX = Math.max(minX + 20, window.innerWidth - 88);
        let next = prev + dirRef.current * 14;
        if (next >= maxX) {
          next = maxX;
          dirRef.current = -1;
          setFacingLeft(true);
          try {
            const ch = new BroadcastChannel(PET_CHANNEL);
            ch.postMessage({
              type: "hop",
              x: minX,
              facingLeft: false,
              sender: tabId.current,
            });
            ch.close();
          } catch {
            /* ignore */
          }
        } else if (next <= minX) {
          next = minX;
          dirRef.current = 1;
          setFacingLeft(false);
        }
        return next;
      });
    }, 1100);

    return () => clearInterval(walk);
  }, [sleeping, fullscreen, hovered]);

  // Periodic reminders every 90s while awake
  useEffect(() => {
    if (sleeping || fullscreen) return;
    const remind = setInterval(() => {
      setMsgIdx((i) => (i + 1) % messages.length);
      setBubbleOpen(true);
    }, 90000);
    return () => clearInterval(remind);
  }, [sleeping, fullscreen, messages.length]);

  // Update floating PiP window text whenever message or sleep changes
  useEffect(() => {
    const win = pipWinRef.current;
    if (!win || win.closed) return;
    const textEl = win.document.getElementById("pip-msg");
    if (textEl) {
      textEl.textContent = sleeping
        ? "Zzz... sleeping bestie, click to wake me up"
        : currentMessage.text;
    }
  }, [currentMessage, sleeping]);

  const openFloatingBuddy = async () => {
    if (pipWinRef.current && !pipWinRef.current.closed) {
      pipWinRef.current.focus();
      return;
    }
    const docPip = (
      window as unknown as {
        documentPictureInPicture?: {
          requestWindow: (opts: {
            width: number;
            height: number;
          }) => Promise<Window>;
        };
      }
    ).documentPictureInPicture;

    let win: Window | null = null;
    try {
      if (docPip) {
        win = await docPip.requestWindow({ width: 290, height: 170 });
      } else {
        win = window.open(
          "",
          "eleventrack-pet",
          "width=290,height=175,popup=yes,resizable=yes",
        );
      }
    } catch {
      return;
    }
    if (!win) return;
    pipWinRef.current = win;
    setPipActive(true);
    win.addEventListener("pagehide", () => setPipActive(false));
    win.document.title = "Mochi · Study Bestie";
    win.document.body.innerHTML = `
      <style>
        body { margin: 0; font-family: system-ui, sans-serif; background: linear-gradient(135deg,#fdf2f8,#f5f3ff); color: #381b2d; display: flex; flex-direction: column; justify-content: space-between; height: 100vh; padding: 12px; box-sizing: border-box; }
        .top { display: flex; align-items: center; gap: 10px; }
        .badge { font-size: 10px; font-weight: 800; color: #be185d; background: #fce7f3; padding: 3px 8px; border-radius: 999px; }
        #pip-msg { font-size: 12px; font-weight: 600; line-height: 1.45; margin: 8px 0; }
        .actions { display: flex; gap: 8px; }
        button { flex: 1; border: 1px solid #f4b6d2; background: #fff; color: #be185d; border-radius: 9px; padding: 6px 8px; font-size: 11px; font-weight: 700; cursor: pointer; }
        button.primary { background: #db2777; color: #fff; border-color: #db2777; }
      </style>
      <div class="top">
        <span class="badge">✨ Mochi · across tabs</span>
      </div>
      <div id="pip-msg"></div>
      <div class="actions">
        <button id="pip-next" class="primary">Next tip</button>
        <button id="pip-sleep">${sleeping ? "Wake up" : "Sleep"}</button>
      </div>
    `;
    win.document.getElementById("pip-msg")!.textContent = sleeping
      ? "Zzz... sleeping bestie"
      : currentMessage.text;
    win.document.getElementById("pip-next")?.addEventListener("click", () => {
      syncSleep(false);
      setMsgIdx((i) => i + 1);
    });
    win.document.getElementById("pip-sleep")?.addEventListener("click", () => {
      setSleeping((prev) => {
        const next = !prev;
        localStorage.setItem(SLEEP_KEY, next ? "1" : "0");
        const btn = win?.document.getElementById("pip-sleep");
        if (btn) btn.textContent = next ? "Wake up" : "Sleep";
        return next;
      });
    });
  };

  if (fullscreen) return null;

  const bubbleOnLeft =
    typeof window !== "undefined" && x > window.innerWidth - 280;

  return (
    <div
      className={`study-pet ${sleeping ? "sleeping" : ""}`}
      style={{ left: `${x}px` }}
      data-testid="study-pet"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {!sleeping && bubbleOpen && (
        <div
          className={`pet-bubble ${bubbleOnLeft ? "align-right" : ""}`}
          role="status"
        >
          <div className="pet-bubble-head">
            <span>
              <Sparkles size={12} /> Mochi
            </span>
            <button
              type="button"
              className="pet-close"
              aria-label="Hide pet message"
              onClick={(e) => {
                e.stopPropagation();
                setBubbleOpen(false);
              }}
            >
              <X size={13} />
            </button>
          </div>
          <p>{currentMessage.text}</p>
          <div className="pet-bubble-actions">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMsgIdx((i) => i + 1);
              }}
            >
              Next vibe
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void openFloatingBuddy();
              }}
              title="Float Mochi in a mini window across any browser tab"
            >
              <PictureInPicture2 size={12} />
              {pipActive ? "Floating" : "Float tabs"}
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        className="pet-sprite"
        aria-label={
          sleeping
            ? "Mochi is sleeping. Click to wake up"
            : "Mochi study pet. Click to make it sleep"
        }
        title={sleeping ? "Click to wake Mochi up" : "Click to put Mochi to sleep"}
        onClick={() => {
          const next = !sleeping;
          syncSleep(next);
          if (!next) setBubbleOpen(true);
        }}
      >
        {sleeping && (
          <span className="pet-zzz" aria-hidden="true">
            zZz
          </span>
        )}
        <PixelBunny
          sleeping={sleeping}
          facingLeft={facingLeft}
          step={step}
        />
      </button>
    </div>
  );
}
