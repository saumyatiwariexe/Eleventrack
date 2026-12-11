import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { useStudy } from "../context/StudyContext";
import { dailyMinutes, goalFor, metGoal, minutesText } from "../domain/logic";

const SLEEP_KEY = "eleventrack.pet.sleeping";
const PET_CHANNEL = "eleventrack.pet.sync";

type MessageKind = "reminder" | "praise" | "tip";

interface PetMessage {
  kind: MessageKind;
  text: string;
}

const EXPRESSIONS = [
  "happy",
  "wink",
  "sparkle",
  "determined",
  "blush",
  "kissy",
] as const;

type PetExpression = (typeof EXPRESSIONS)[number];

interface UiTargetSpec {
  selector: string;
  expression: PetExpression;
  messages: PetMessage[];
}

const UI_TARGETS: UiTargetSpec[] = [
  {
    selector: ".focus-card",
    expression: "determined",
    messages: [
      {
        kind: "reminder",
        text: "Ooh focus spotlight!! Wanna lock in for 25 mins right here? 🔥",
      },
      {
        kind: "praise",
        text: "Checking out your focus zone — future top scorer vibes ✨",
      },
    ],
  },
  {
    selector: ".streak-card",
    expression: "sparkle",
    messages: [
      {
        kind: "praise",
        text: "Peeping your streak card!! Yellow for 1h+, red for goal ❤️💛",
      },
      {
        kind: "reminder",
        text: "Don’t let this streak ghost us today bestie, keep stacking days 🔥",
      },
    ],
  },
  {
    selector: ".daily-summary",
    expression: "blush",
    messages: [
      {
        kind: "praise",
        text: "Look at today’s progress bar slowly eating!! Proud of u 💅",
      },
      {
        kind: "reminder",
        text: "Checking your daily mins — quick water sip & one more block 💧",
      },
    ],
  },
  {
    selector: ".task-panel",
    expression: "wink",
    messages: [
      {
        kind: "reminder",
        text: "Inspecting today’s plan 👀 pick one tiny task & conquer it!",
      },
      {
        kind: "praise",
        text: "Checklist era looks SO good on you, check off another one ✨",
      },
    ],
  },
  {
    selector: ".subject-summary, .syllabus-subject",
    expression: "sparkle",
    messages: [
      {
        kind: "tip",
        text: "Poking your syllabus cards 📖 NCERT summary + PYQs = cheat code!",
      },
      {
        kind: "praise",
        text: "Subject mastery loading... every revised chapter counts bestie 🎀",
      },
    ],
  },
  {
    selector: ".mock-goal, .mock-card",
    expression: "determined",
    messages: [
      {
        kind: "tip",
        text: "Visiting mock tracker 📝 log wrong Qs so they never flop twice!",
      },
      {
        kind: "praise",
        text: "Mock grind = confidence boost, you’re getting sharper every test ⭐",
      },
    ],
  },
  {
    selector: ".suggestions",
    expression: "happy",
    messages: [
      {
        kind: "reminder",
        text: "Found chapter recs here!! Pick one & go main-character mode 💅",
      },
    ],
  },
  {
    selector: ".button.primary",
    expression: "kissy",
    messages: [
      {
        kind: "reminder",
        text: "Booping the main button ✨ hydration + posture check while u study!",
      },
    ],
  },
  {
    selector: ".panel",
    expression: "happy",
    messages: [
      {
        kind: "praise",
        text: "Just doing my little NPC patrol around your workspace 🐇💖",
      },
      {
        kind: "reminder",
        text: "Patrolling the UI!! Take a sip of water before scrolling bestie 💧",
      },
    ],
  },
];

const STATIC_MESSAGES: PetMessage[] = [
  {
    kind: "reminder",
    text: "Hydration check bestie, go sip some water rn 💧",
  },
  {
    kind: "reminder",
    text: "No thoughts just H2O — take a quick water break queen ✨",
  },
  {
    kind: "reminder",
    text: "Lock in era starts now, don’t let distractions win 🔒",
  },
  {
    kind: "reminder",
    text: "Main character energy = finishing one chapter before scrolling 💅",
  },
  {
    kind: "reminder",
    text: "Posture check!! Unclench your jaw, drop your shoulders & sip water 🎀",
  },
  {
    kind: "reminder",
    text: "Blink + stretch break bestie, your eyes aren’t built for doom-staring 👀",
  },
  {
    kind: "praise",
    text: "Ate and left NO crumbs bestie, look at you actually showing up ✨",
  },
  {
    kind: "praise",
    text: "Excuse me?? Main character behavior!! Eleven is so proud of u fr 💖",
  },
  {
    kind: "praise",
    text: "Serving straight academic weapon energy rn, keep slayin queen 💅🔥",
  },
  {
    kind: "praise",
    text: "Lowkey obsessed with how consistent you’re being — iconic behavior ⭐",
  },
  {
    kind: "praise",
    text: "You’re literally building your dream DU era one block at a time 🏆",
  },
  {
    kind: "praise",
    text: "Not you choosing growth over excuses today?? Elite discipline bestie 🍓",
  },
  {
    kind: "tip",
    text: "NCERT lines are literally the blueprint, don’t sleep on summary boxes 📖",
  },
  {
    kind: "tip",
    text: "Wrong mock Q? Log it in mistakes so it never catches u lacking again 📝",
  },
  {
    kind: "tip",
    text: "25 mins on the timer > doomscrolling for 2 hrs, trust the process 💖",
  },
  {
    kind: "tip",
    text: "Delulu is NOT the solulu — tiny daily study blocks ARE ✨",
  },
];

function viewportBounds() {
  if (typeof window === "undefined") {
    return { minX: 246, maxX: 600, minY: 84, floorY: 500 };
  }
  const mobile = window.innerWidth < 851;
  const minX = mobile ? 16 : 246;
  const maxX = Math.max(minX + 40, window.innerWidth - 90);
  const floorY = Math.max(120, window.innerHeight - (mobile ? 148 : 88));
  return { minX, maxX, minY: 84, floorY };
}

function findUiVisitTarget(
  lastEl: Element | null,
): { x: number; y: number; el: Element; spec: UiTargetSpec } | null {
  const { minX, maxX, minY, floorY } = viewportBounds();
  const candidates: { el: Element; spec: UiTargetSpec; x: number; y: number }[] =
    [];
  for (const spec of UI_TARGETS) {
    const nodes = document.querySelectorAll(spec.selector);
    for (const el of nodes) {
      if (el === lastEl) continue;
      const r = el.getBoundingClientRect();
      if (
        r.width < 48 ||
        r.height < 24 ||
        r.bottom < minY ||
        r.top > floorY ||
        r.right < minX ||
        r.left > maxX
      ) {
        continue;
      }
      const rawX = r.left + Math.min(r.width - 70, Math.max(12, r.width * 0.72));
      const rawY = r.top - 56;
      candidates.push({
        el,
        spec,
        x: Math.round(Math.max(minX, Math.min(maxX, rawX))),
        y: Math.round(Math.max(minY, Math.min(floorY, rawY))),
      });
    }
  }
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function pickDifferent<T>(items: readonly T[], current: T): T {
  if (items.length <= 1) return items[0];
  const pool = items.filter((item) => item !== current);
  return pool[Math.floor(Math.random() * pool.length)];
}

function pickDifferentIndex(length: number, current: number): number {
  if (length <= 1) return 0;
  const normalized = ((current % length) + length) % length;
  let next = Math.floor(Math.random() * length);
  if (next === normalized) {
    next = (normalized + 1 + Math.floor(Math.random() * (length - 1))) % length;
  }
  return next;
}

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
  expression,
}: {
  sleeping: boolean;
  facingLeft: boolean;
  step: number;
  expression: PetExpression;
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
      {/* Floating pixel accent for lively expressions */}
      {!sleeping && expression === "sparkle" && (
        <>
          <rect x="14" y="2" width="1" height="1" fill="#ec4899" />
          <rect x="13" y="3" width="3" height="1" fill="#f472b6" />
          <rect x="14" y="4" width="1" height="1" fill="#ec4899" />
        </>
      )}
      {!sleeping && expression === "kissy" && (
        <>
          <rect x="13" y="3" width="1" height="1" fill="#ec4899" />
          <rect x="15" y="3" width="1" height="1" fill="#ec4899" />
          <rect x="13" y="4" width="3" height="1" fill="#f472b6" />
          <rect x="14" y="5" width="1" height="1" fill="#db2777" />
        </>
      )}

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

      {/* Eyes, mouth & cheeks */}
      {sleeping ? (
        <>
          <rect x="5" y="7" width="2" height="1" fill="#500724" />
          <rect x="9" y="7" width="2" height="1" fill="#500724" />
          <rect x="4" y="8" width="2" height="1" fill="#f9a8d4" />
          <rect x="10" y="8" width="2" height="1" fill="#f9a8d4" />
        </>
      ) : expression === "wink" ? (
        <>
          <rect x="5" y="7" width="2" height="1" fill="#381b2d" />
          <rect x="10" y="7" width="1" height="2" fill="#381b2d" />
          <rect x="10" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="4" y="9" width="2" height="1" fill="#f9a8d4" />
          <rect x="10" y="9" width="2" height="1" fill="#f9a8d4" />
          <rect x="7" y="9" width="2" height="1" fill="#ec4899" />
        </>
      ) : expression === "blush" ? (
        <>
          <rect x="5" y="7" width="1" height="1" fill="#381b2d" />
          <rect x="6" y="8" width="1" height="1" fill="#381b2d" />
          <rect x="10" y="7" width="1" height="1" fill="#381b2d" />
          <rect x="9" y="8" width="1" height="1" fill="#381b2d" />
          <rect x="3" y="9" width="3" height="1" fill="#f472b6" />
          <rect x="10" y="9" width="3" height="1" fill="#f472b6" />
          <rect x="7" y="9" width="2" height="1" fill="#db2777" />
        </>
      ) : expression === "determined" ? (
        <>
          <rect x="5" y="6" width="2" height="1" fill="#9d174d" />
          <rect x="9" y="6" width="2" height="1" fill="#9d174d" />
          <rect x="5" y="7" width="1" height="2" fill="#381b2d" />
          <rect x="10" y="7" width="1" height="2" fill="#381b2d" />
          <rect x="4" y="9" width="2" height="1" fill="#f9a8d4" />
          <rect x="10" y="9" width="2" height="1" fill="#f9a8d4" />
          <rect x="7" y="9" width="2" height="1" fill="#be185d" />
        </>
      ) : expression === "sparkle" ? (
        <>
          <rect x="5" y="7" width="2" height="2" fill="#381b2d" />
          <rect x="5" y="7" width="1" height="1" fill="#fdf2f8" />
          <rect x="9" y="7" width="2" height="2" fill="#381b2d" />
          <rect x="10" y="7" width="1" height="1" fill="#fdf2f8" />
          <rect x="4" y="9" width="2" height="1" fill="#f9a8d4" />
          <rect x="10" y="9" width="2" height="1" fill="#f9a8d4" />
          <rect x="7" y="9" width="2" height="1" fill="#ec4899" />
          <rect x="7" y="10" width="2" height="1" fill="#f472b6" />
        </>
      ) : expression === "kissy" ? (
        <>
          <rect x="5" y="7" width="1" height="2" fill="#381b2d" />
          <rect x="5" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="10" y="7" width="2" height="1" fill="#381b2d" />
          <rect x="4" y="9" width="2" height="1" fill="#f472b6" />
          <rect x="10" y="9" width="2" height="1" fill="#f472b6" />
          <rect x="7" y="9" width="1" height="1" fill="#db2777" />
          <rect x="8" y="10" width="1" height="1" fill="#ec4899" />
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
  const [pos, setPos] = useState(() => {
    const { minX, maxX, floorY } = viewportBounds();
    return {
      x: Math.max(minX, Math.min(maxX, 260)),
      y: floorY,
    };
  });
  const [facingLeft, setFacingLeft] = useState(false);
  const [step, setStep] = useState(0);
  const [bubbleOpen, setBubbleOpen] = useState(true);
  const [msgIdx, setMsgIdx] = useState(() =>
    Math.floor(Math.random() * STATIC_MESSAGES.length),
  );
  const [interactionMsg, setInteractionMsg] = useState<PetMessage | null>(null);
  const [interacting, setInteracting] = useState(false);
  const [expression, setExpression] = useState<PetExpression>(
    () => EXPRESSIONS[Math.floor(Math.random() * EXPRESSIONS.length)],
  );
  const [hovered, setHovered] = useState(false);

  const dirRef = useRef(1);
  const posRef = useRef(pos);
  posRef.current = pos;
  const tabId = useRef(Math.random().toString(36).slice(2));
  const highlightedElRef = useRef<Element | null>(null);
  const npcStateRef = useRef<
    | { mode: "patrol"; stepsUntilVisit: number }
    | {
        mode: "visit";
        targetX: number;
        targetY: number;
        el: Element;
        spec: UiTargetSpec;
        arrived: boolean;
        pauseTicks: number;
      }
    | { mode: "return" }
  >({ mode: "patrol", stepsUntilVisit: 6 });

  const clearUiHighlight = useCallback(() => {
    if (highlightedElRef.current) {
      highlightedElRef.current.classList.remove("pet-ui-target");
      highlightedElRef.current = null;
    }
    setInteracting(false);
  }, []);

  const totals = useMemo(
    () => dailyMinutes(data.study_sessions, workspace.timezone),
    [data.study_sessions, workspace.timezone],
  );
  const studied = totals[today] ?? 0;
  const completedToday = data.tasks.filter(
    (t) => t.done && t.due_date === today,
  ).length;
  const goal = goalFor(data.daily_goal_history, today);
  const goalMet = metGoal(totals, data.daily_goal_history, today);
  const due =
    data.mistakes.filter((m) => !m.resolved && m.next_review <= today).length +
    data.chapters.filter((c) => c.next_review && c.next_review <= today).length;
  const timerRunning = Boolean(data.active_timers[0]?.running_since);

  const messages = useMemo(() => {
    const dynamic: { kind: "reminder" | "praise" | "tip"; text: string }[] = [];
    if (timerRunning) {
      dynamic.push({
        kind: "praise",
        text: "Timer’s ticking!! We are SO locked in rn, Eleven approves 🔥",
      });
    }
    if (completedToday > 0) {
      dynamic.push({
        kind: "praise",
        text: `${completedToday} task${completedToday > 1 ? "s" : ""} checked off today?! Productive icon behavior 💅✨`,
      });
    }
    if (goalMet) {
      dynamic.push({
        kind: "praise",
        text: "Daily goal devoured, zero crumbs left — red streak secured ❤️💅",
      });
    } else if (studied + 1e-9 >= 60) {
      dynamic.push({
        kind: "praise",
        text: `Yellow 1h+ streak slayed! ${minutesText(Math.max(0, goal - studied))} more for your red goal 🔥`,
      });
    } else {
      dynamic.push({
        kind: "reminder",
        text: `${minutesText(Math.max(0, 60 - studied))} away from your yellow 1h+ streak bestie, lock in ✨`,
      });
    }
    if (due > 0) {
      dynamic.push({
        kind: "reminder",
        text: `${due} revision${due > 1 ? "s" : ""} waiting in your notebook — quick slay before they pile up 📓`,
      });
    }
    return [...dynamic, ...STATIC_MESSAGES];
  }, [timerRunning, completedToday, goalMet, studied, goal, due]);

  const currentMessage = interactionMsg ?? messages[msgIdx % messages.length];

  const randomizeVibe = useCallback(
    (openBubble = false) => {
      setInteractionMsg(null);
      setMsgIdx((i) => pickDifferentIndex(messages.length, i));
      setExpression((exp) => pickDifferent(EXPRESSIONS, exp));
      if (openBubble) setBubbleOpen(true);
    },
    [messages.length],
  );

  const syncSleep = useCallback(
    (next: boolean) => {
      setSleeping(next);
      localStorage.setItem(SLEEP_KEY, next ? "1" : "0");
      if (next) {
        setBubbleOpen(false);
        clearUiHighlight();
      }
      try {
        const ch = new BroadcastChannel(PET_CHANNEL);
        ch.postMessage({ type: "sleep", sleeping: next, sender: tabId.current });
        ch.close();
      } catch {
        /* BroadcastChannel optional */
      }
    },
    [clearUiHighlight],
  );

  // Hide automatically when fullscreen is entered & clamp on resize
  useEffect(() => {
    const check = () => {
      const fs = isFullscreenActive();
      setFullscreen(fs);
      if (fs) clearUiHighlight();
      const { minX, maxX, minY, floorY } = viewportBounds();
      setPos((p) => ({
        x: Math.max(minX, Math.min(maxX, p.x)),
        y: Math.max(minY, Math.min(floorY, p.y)),
      }));
    };
    const mq = window.matchMedia?.("(display-mode: fullscreen)");
    document.addEventListener("fullscreenchange", check);
    window.addEventListener("resize", check);
    mq?.addEventListener?.("change", check);
    return () => {
      document.removeEventListener("fullscreenchange", check);
      window.removeEventListener("resize", check);
      mq?.removeEventListener?.("change", check);
      clearUiHighlight();
    };
  }, [clearUiHighlight]);

  // Cross-tab sync via BroadcastChannel + storage
  useEffect(() => {
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel(PET_CHANNEL);
      ch.onmessage = (ev) => {
        if (ev.data?.sender === tabId.current) return;
        if (ev.data?.type === "sleep") {
          setSleeping(Boolean(ev.data.sleeping));
          if (ev.data.sleeping) {
            setBubbleOpen(false);
            clearUiHighlight();
          }
        } else if (ev.data?.type === "hop" && typeof ev.data.x === "number") {
          const { minX, maxX, floorY } = viewportBounds();
          setPos({
            x: Math.max(minX, Math.min(maxX, ev.data.x)),
            y: floorY,
          });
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
  }, [clearUiHighlight]);

  // NPC patrol (one side then back again) + walk to interact with UI elements
  useEffect(() => {
    if (sleeping || fullscreen || hovered) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const tick = setInterval(() => {
      const { minX, maxX, floorY } = viewportBounds();
      const state = npcStateRef.current;
      const cur = posRef.current;

      if (state.mode === "visit") {
        if (!document.body.contains(state.el)) {
          clearUiHighlight();
          setInteractionMsg(null);
          npcStateRef.current = { mode: "return" };
          return;
        }
        const dx = state.targetX - cur.x;
        const dy = state.targetY - cur.y;
        const dist = Math.hypot(dx, dy);

        if (!state.arrived && dist > 6) {
          setStep((s) => s + 1);
          if (Math.abs(dx) > 2) setFacingLeft(dx < 0);
          const stepLen = 24;
          const ratio = Math.min(1, stepLen / dist);
          setPos({
            x: Math.round(cur.x + dx * ratio),
            y: Math.round(cur.y + dy * ratio),
          });
          return;
        }

        if (!state.arrived) {
          state.arrived = true;
          state.pauseTicks = 0;
          setPos({ x: state.targetX, y: state.targetY });
          clearUiHighlight();
          state.el.classList.add("pet-ui-target");
          highlightedElRef.current = state.el;
          setInteracting(true);
          setExpression(state.spec.expression);
          const chosen =
            state.spec.messages[
              Math.floor(Math.random() * state.spec.messages.length)
            ];
          setInteractionMsg(chosen);
          setBubbleOpen(true);
          return;
        }

        state.pauseTicks += 1;
        setStep((s) => s + 1);
        if (state.pauseTicks >= 6) {
          clearUiHighlight();
          npcStateRef.current = { mode: "return" };
        }
        return;
      }

      if (state.mode === "return") {
        const dy = floorY - cur.y;
        if (Math.abs(dy) <= 6) {
          setPos({ x: cur.x, y: floorY });
          setInteractionMsg(null);
          dirRef.current = cur.x > (minX + maxX) / 2 ? -1 : 1;
          setFacingLeft(dirRef.current < 0);
          npcStateRef.current = {
            mode: "patrol",
            stepsUntilVisit: 6 + Math.floor(Math.random() * 6),
          };
          return;
        }
        setStep((s) => s + 1);
        const stepY = Math.sign(dy) * Math.min(24, Math.abs(dy));
        const nextX = Math.max(
          minX,
          Math.min(maxX, cur.x + dirRef.current * 10),
        );
        setFacingLeft(dirRef.current < 0);
        setPos({ x: nextX, y: Math.round(cur.y + stepY) });
        return;
      }

      // Patrol side to side like a 2D NPC
      setStep((s) => s + 1);
      let nextX = cur.x + dirRef.current * 24;
      if (nextX >= maxX) {
        nextX = maxX;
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
      } else if (nextX <= minX) {
        nextX = minX;
        dirRef.current = 1;
        setFacingLeft(false);
      }
      setPos({ x: nextX, y: floorY });

      state.stepsUntilVisit -= 1;
      if (state.stepsUntilVisit <= 0) {
        const visit = findUiVisitTarget(highlightedElRef.current);
        if (visit) {
          npcStateRef.current = {
            mode: "visit",
            targetX: visit.x,
            targetY: visit.y,
            el: visit.el,
            spec: visit.spec,
            arrived: false,
            pauseTicks: 0,
          };
        } else {
          state.stepsUntilVisit = 5;
        }
      }
    }, 620);

    return () => clearInterval(tick);
  }, [sleeping, fullscreen, hovered, clearUiHighlight]);

  // Random expressions & random reminders/praise while awake
  useEffect(() => {
    if (sleeping || fullscreen) return;
    const remind = setInterval(() => {
      randomizeVibe(true);
    }, 25000);
    const express = setInterval(() => {
      setExpression((exp) => pickDifferent(EXPRESSIONS, exp));
    }, 9000);
    return () => {
      clearInterval(remind);
      clearInterval(express);
    };
  }, [sleeping, fullscreen, randomizeVibe]);

  if (fullscreen) return null;

  const bubbleWidth =
    typeof window !== "undefined" && window.innerWidth <= 850 ? 215 : 245;
  const bubbleOnLeft =
    typeof window !== "undefined" && pos.x + bubbleWidth > window.innerWidth - 16;
  const bubbleBelow = pos.y < 185;

  return (
    <div
      className={`study-pet ${sleeping ? "sleeping" : ""} ${interacting ? "interacting" : ""}`}
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
      data-testid="study-pet"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {!sleeping && bubbleOpen && (
        <div
          className={`pet-bubble ${bubbleOnLeft ? "align-right" : ""} ${bubbleBelow ? "below" : ""}`}
          role="status"
        >
          <div className="pet-bubble-head">
            <span>
              <Sparkles size={12} /> <strong>Eleven</strong>{" "}
              <em className="pet-kind">{currentMessage.kind}</em>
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
        </div>
      )}
      <button
        type="button"
        className="pet-sprite"
        aria-label={
          sleeping
            ? "Eleven is sleeping. Click to wake up"
            : "Eleven study pet. Click to make it sleep"
        }
        title={sleeping ? "Click to wake Eleven up" : "Click to put Eleven to sleep"}
        onClick={() => {
          const next = !sleeping;
          syncSleep(next);
          if (!next) randomizeVibe(true);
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
          expression={expression}
        />
      </button>
    </div>
  );
}
