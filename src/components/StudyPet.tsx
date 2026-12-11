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
  const floorY = Math.max(120, window.innerHeight - (mobile ? 152 : 94));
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

function findUiTargetAtPoint(
  cx: number,
  cy: number,
): { el: Element; spec: UiTargetSpec } | null {
  for (const spec of UI_TARGETS) {
    const nodes = document.querySelectorAll(spec.selector);
    for (const el of nodes) {
      const r = el.getBoundingClientRect();
      if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) {
        return { el, spec };
      }
    }
  }
  return null;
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

function CutePixelBunny({
  sleeping,
  facingLeft,
  expression,
}: {
  sleeping: boolean;
  facingLeft: boolean;
  expression: PetExpression;
}) {
  return (
    <svg
      className="pet-svg"
      width="64"
      height="70"
      viewBox="0 0 24 26"
      shapeRendering="crispEdges"
      aria-hidden="true"
      style={{
        transform: `scaleX(${facingLeft ? -1 : 1})`,
      }}
    >
      {/* Soft pixel ground shadow */}
      <rect className="pet-shadow-main" x="7" y="24" width="10" height="1" fill="rgba(190, 24, 93, 0.16)" />
      <rect className="pet-shadow-soft" x="6" y="25" width="12" height="1" fill="rgba(244, 114, 182, 0.1)" />

      {/* Cute floating 2D pixel accents */}
      {!sleeping && expression === "sparkle" && (
        <>
          <rect x="2" y="3" width="1" height="1" fill="#ec4899" />
          <rect x="1" y="4" width="3" height="1" fill="#f472b6" />
          <rect x="2" y="5" width="1" height="1" fill="#ec4899" />
          <rect x="21" y="2" width="1" height="1" fill="#f472b6" />
        </>
      )}
      {!sleeping && expression === "kissy" && (
        <>
          <rect x="20" y="6" width="1" height="1" fill="#ec4899" />
          <rect x="22" y="6" width="1" height="1" fill="#ec4899" />
          <rect x="20" y="7" width="3" height="1" fill="#f472b6" />
          <rect x="21" y="8" width="1" height="1" fill="#db2777" />
        </>
      )}

      <g className="pet-body-group">
        {/* Cute Bunny Ears (soft pastel outline + strawberry pink inner ear) */}
        <rect x="7" y="1" width="2" height="1" fill="#e598be" />
        <rect x="6" y="2" width="1" height="5" fill="#e598be" />
        <rect x="9" y="2" width="1" height="5" fill="#e598be" />
        <rect x="7" y="2" width="2" height="5" fill="#fff9fb" />
        <rect x="7" y="3" width="1" height="4" fill="#fbcfe8" />
        <rect x="8" y="4" width="1" height="3" fill="#f472b6" />

        <rect x="15" y="1" width="2" height="1" fill="#e598be" />
        <rect x="14" y="2" width="1" height="5" fill="#e598be" />
        <rect x="17" y="2" width="1" height="5" fill="#e598be" />
        <rect x="15" y="2" width="2" height="5" fill="#fff9fb" />
        <rect x="15" y="3" width="1" height="4" fill="#fbcfe8" />
        <rect x="16" y="4" width="1" height="3" fill="#f472b6" />

        {/* Silky magenta pixel ribbon bow */}
        <rect x="13" y="4" width="2" height="3" fill="#ec4899" />
        <rect x="14" y="5" width="1" height="1" fill="#f9a8d4" />
        <rect x="17" y="4" width="2" height="3" fill="#db2777" />
        <rect x="18" y="5" width="1" height="1" fill="#f472b6" />
        <rect x="15" y="5" width="2" height="1" fill="#fff1f5" />
        <rect x="15" y="6" width="2" height="1" fill="#be185d" />
        <rect x="14" y="7" width="1" height="1" fill="#db2777" />
        <rect x="17" y="7" width="1" height="1" fill="#be185d" />

        {/* Fluffy Chibi Pixel Head */}
        <rect x="7" y="7" width="10" height="1" fill="#e598be" />
        <rect x="5" y="8" width="2" height="1" fill="#e598be" />
        <rect x="17" y="8" width="2" height="1" fill="#e598be" />
        <rect x="4" y="9" width="1" height="6" fill="#e598be" />
        <rect x="19" y="9" width="1" height="6" fill="#e598be" />
        <rect x="5" y="15" width="2" height="1" fill="#e598be" />
        <rect x="17" y="15" width="2" height="1" fill="#e598be" />
        <rect x="7" y="16" width="10" height="1" fill="#e598be" />

        <rect x="7" y="8" width="10" height="8" fill="#fff9fb" />
        <rect x="5" y="9" width="14" height="6" fill="#fff9fb" />
        <rect x="6" y="14" width="12" height="1" fill="#ffeaf2" />
        <rect x="7" y="15" width="10" height="1" fill="#ffeaf2" />

        {/* Rosy 2D Pixel Blush */}
        <rect
          x="6"
          y="13"
          width={expression === "blush" ? 3 : 2}
          height="1"
          fill={expression === "blush" ? "#f472b6" : "#f9a8d4"}
        />
        <rect
          x={expression === "blush" ? 15 : 16}
          y="13"
          width={expression === "blush" ? 3 : 2}
          height="1"
          fill={expression === "blush" ? "#f472b6" : "#f9a8d4"}
        />

        {/* Expressive 2D Pixel Face */}
        {sleeping ? (
          <>
            <rect x="7" y="12" width="3" height="1" fill="#6b2146" />
            <rect x="14" y="12" width="3" height="1" fill="#6b2146" />
            <rect x="11" y="14" width="2" height="1" fill="#ec4899" />
          </>
        ) : expression === "wink" ? (
          <>
            <rect x="8" y="10" width="2" height="1" fill="#4a1936" />
            <rect x="7" y="11" width="1" height="1" fill="#4a1936" />
            <rect x="10" y="11" width="1" height="1" fill="#4a1936" />
            <rect x="14" y="10" width="2" height="3" fill="#4a1936" />
            <rect x="14" y="10" width="1" height="1" fill="#ffffff" />
            <rect x="15" y="12" width="1" height="1" fill="#fbcfe8" />
            <rect x="11" y="13" width="2" height="1" fill="#ec4899" />
          </>
        ) : expression === "blush" ? (
          <>
            <rect x="8" y="10" width="2" height="1" fill="#4a1936" />
            <rect x="7" y="11" width="1" height="1" fill="#4a1936" />
            <rect x="10" y="11" width="1" height="1" fill="#4a1936" />
            <rect x="14" y="10" width="2" height="1" fill="#4a1936" />
            <rect x="13" y="11" width="1" height="1" fill="#4a1936" />
            <rect x="16" y="11" width="1" height="1" fill="#4a1936" />
            <rect x="11" y="13" width="2" height="1" fill="#db2777" />
            <rect x="11" y="14" width="2" height="1" fill="#f472b6" />
          </>
        ) : expression === "determined" ? (
          <>
            <rect x="7" y="9" width="2" height="1" fill="#be185d" />
            <rect x="15" y="9" width="2" height="1" fill="#be185d" />
            <rect x="8" y="10" width="2" height="3" fill="#4a1936" />
            <rect x="8" y="10" width="1" height="1" fill="#ffffff" />
            <rect x="14" y="10" width="2" height="3" fill="#4a1936" />
            <rect x="14" y="10" width="1" height="1" fill="#ffffff" />
            <rect x="11" y="13" width="2" height="1" fill="#db2777" />
          </>
        ) : expression === "sparkle" ? (
          <>
            <rect x="8" y="10" width="2" height="3" fill="#4a1936" />
            <rect x="8" y="10" width="1" height="1" fill="#ffffff" />
            <rect x="9" y="12" width="1" height="1" fill="#f9a8d4" />
            <rect x="14" y="10" width="2" height="3" fill="#4a1936" />
            <rect x="14" y="10" width="1" height="1" fill="#ffffff" />
            <rect x="15" y="12" width="1" height="1" fill="#f9a8d4" />
            <rect x="11" y="13" width="2" height="2" fill="#f472b6" />
          </>
        ) : expression === "kissy" ? (
          <>
            <rect x="7" y="10" width="1" height="1" fill="#4a1936" />
            <rect x="8" y="11" width="1" height="1" fill="#4a1936" />
            <rect x="7" y="12" width="1" height="1" fill="#4a1936" />
            <rect x="16" y="10" width="1" height="1" fill="#4a1936" />
            <rect x="15" y="11" width="1" height="1" fill="#4a1936" />
            <rect x="16" y="12" width="1" height="1" fill="#4a1936" />
            <rect x="11" y="13" width="2" height="1" fill="#db2777" />
            <rect x="12" y="14" width="1" height="1" fill="#ec4899" />
          </>
        ) : (
          <>
            <rect x="8" y="10" width="2" height="3" fill="#4a1936" />
            <rect x="8" y="10" width="1" height="1" fill="#ffffff" />
            <rect x="9" y="12" width="1" height="1" fill="#fbcfe8" />
            <rect x="14" y="10" width="2" height="3" fill="#4a1936" />
            <rect x="14" y="10" width="1" height="1" fill="#ffffff" />
            <rect x="15" y="12" width="1" height="1" fill="#fbcfe8" />
            <rect x="11" y="13" width="2" height="1" fill="#ec4899" />
          </>
        )}

        {/* Cute fluffy tail peeking behind */}
        <rect x="5" y="19" width="2" height="2" fill="#fff9fb" />

        {/* Cozy Strawberry-Pink Pastel Dress + White Collar */}
        <rect x="7" y="17" width="10" height="4" fill="#f472b6" />
        <rect x="6" y="20" width="12" height="2" fill="#ec4899" />
        <rect x="9" y="17" width="6" height="1" fill="#fff9fb" />
        <rect x="11" y="19" width="2" height="1" fill="#fff1f5" />

        {/* Animated Pixel Paws (Arms) */}
        <g className="pet-arm-l">
          <rect x="5" y="17" width="2" height="2" fill="#fff9fb" />
          <rect x="5" y="19" width="2" height="1" fill="#e598be" />
        </g>
        <g className="pet-arm-r">
          <rect x="17" y="17" width="2" height="2" fill="#fff9fb" />
          <rect x="17" y="19" width="2" height="1" fill="#e598be" />
        </g>

        {/* Animated 2D Pixel Feet */}
        <g className="pet-foot-l">
          <rect x="8" y="22" width="3" height="2" fill="#fff9fb" />
          <rect x="8" y="23" width="3" height="1" fill="#e598be" />
        </g>
        <g className="pet-foot-r">
          <rect x="13" y="22" width="3" height="2" fill="#fff9fb" />
          <rect x="13" y="23" width="3" height="1" fill="#e598be" />
        </g>
      </g>
    </svg>
  );
}

export function StudyPet() {
  const { data, workspace, today } = useStudy();
  const [sleeping, setSleeping] = useState(
    () => localStorage.getItem(SLEEP_KEY) === "1",
  );
  const [fullscreen, setFullscreen] = useState(isFullscreenActive);
  const [facingLeft, setFacingLeft] = useState(false);
  const [walking, setWalking] = useState(false);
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
  const [dragging, setDragging] = useState(false);
  const [bubbleLayout, setBubbleLayout] = useState({ left: false, below: false });

  const initialPos = useMemo(() => {
    const { minX, maxX, floorY } = viewportBounds();
    return {
      x: Math.max(minX, Math.min(maxX, 260)),
      y: floorY,
    };
  }, []);

  const petRef = useRef<HTMLDivElement | null>(null);
  const dirRef = useRef(1);
  const posRef = useRef(initialPos);
  const hoveredRef = useRef(false);
  const draggingRef = useRef(false);
  const dragSessionRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const interactingRef = useRef(false);
  const bubbleLayoutRef = useRef({ left: false, below: false });
  const tabId = useRef(Math.random().toString(36).slice(2));
  const highlightedElRef = useRef<Element | null>(null);
  const npcStateRef = useRef<
    | { mode: "patrol"; visitTimer: number }
    | { mode: "chill"; chillSec: number }
    | {
        mode: "visit";
        targetX: number;
        targetY: number;
        el: Element;
        spec: UiTargetSpec;
        arrived: boolean;
        pauseSec: number;
      }
    | { mode: "return" }
  >({ mode: "patrol", visitTimer: 12 });

  const syncDomPosition = useCallback((nx: number, ny: number) => {
    posRef.current = { x: nx, y: ny };
    if (petRef.current) {
      petRef.current.style.transform = `translate3d(${nx}px, ${ny}px, 0)`;
    }
    const bubbleWidth =
      typeof window !== "undefined" && window.innerWidth <= 850 ? 215 : 245;
    const nextLeft =
      typeof window !== "undefined" && nx + bubbleWidth > window.innerWidth - 16;
    const nextBelow = ny < 185;
    if (
      nextLeft !== bubbleLayoutRef.current.left ||
      nextBelow !== bubbleLayoutRef.current.below
    ) {
      bubbleLayoutRef.current = { left: nextLeft, below: nextBelow };
      setBubbleLayout({ left: nextLeft, below: nextBelow });
    }
  }, []);

  const clearUiHighlight = useCallback(() => {
    if (highlightedElRef.current) {
      highlightedElRef.current.classList.remove("pet-ui-target");
      highlightedElRef.current = null;
    }
    interactingRef.current = false;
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
      syncDomPosition(
        Math.max(minX, Math.min(maxX, posRef.current.x)),
        Math.max(minY, Math.min(floorY, posRef.current.y)),
      );
    };
    syncDomPosition(posRef.current.x, posRef.current.y);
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
  }, [clearUiHighlight, syncDomPosition]);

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
          syncDomPosition(
            Math.max(minX, Math.min(maxX, ev.data.x)),
            floorY,
          );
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
  }, [clearUiHighlight, syncDomPosition]);

  // Smooth 60fps continuous NPC patrol (side-to-side) + walk to UI elements
  useEffect(() => {
    if (sleeping || fullscreen || hovered || dragging) {
      setWalking(false);
      return;
    }
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setWalking(false);
      return;
    }

    let raf = 0;
    let lastTime = performance.now();
    setWalking(npcStateRef.current.mode !== "chill");

    const frame = (now: number) => {
      if (hoveredRef.current || draggingRef.current) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const { minX, maxX, floorY } = viewportBounds();
      const state = npcStateRef.current;
      const cur = posRef.current;

      if (state.mode === "chill") {
        state.chillSec -= dt;
        if (state.chillSec <= 0) {
          clearUiHighlight();
          setWalking(true);
          npcStateRef.current = { mode: "return" };
        }
      } else if (state.mode === "visit") {
        if (!document.body.contains(state.el)) {
          clearUiHighlight();
          setInteractionMsg(null);
          setWalking(true);
          npcStateRef.current = { mode: "return" };
          raf = requestAnimationFrame(frame);
          return;
        }
        const dx = state.targetX - cur.x;
        const dy = state.targetY - cur.y;
        const dist = Math.hypot(dx, dy);

        if (!state.arrived && dist > 2) {
          setFacingLeft(dx < 0);
          const speed = 72;
          const ratio = Math.min(1, (speed * dt) / dist);
          syncDomPosition(cur.x + dx * ratio, cur.y + dy * ratio);
        } else if (!state.arrived) {
          state.arrived = true;
          state.pauseSec = 0;
          syncDomPosition(state.targetX, state.targetY);
          clearUiHighlight();
          state.el.classList.add("pet-ui-target");
          highlightedElRef.current = state.el;
          setWalking(false);
          interactingRef.current = true;
          setInteracting(true);
          setExpression(state.spec.expression);
          const chosen =
            state.spec.messages[
              Math.floor(Math.random() * state.spec.messages.length)
            ];
          setInteractionMsg(chosen);
          setBubbleOpen(true);
        } else {
          state.pauseSec += dt;
          if (state.pauseSec >= 6.5) {
            interactingRef.current = false;
            clearUiHighlight();
            setWalking(true);
            npcStateRef.current = { mode: "return" };
          }
        }
      } else if (state.mode === "return") {
        const dy = floorY - cur.y;
        if (Math.abs(dy) <= 2) {
          syncDomPosition(cur.x, floorY);
          dirRef.current = cur.x > (minX + maxX) / 2 ? -1 : 1;
          setFacingLeft(dirRef.current < 0);
          npcStateRef.current = {
            mode: "patrol",
            visitTimer: 22 + Math.random() * 12,
          };
        } else {
          const vy = Math.sign(dy) * Math.min(68 * dt, Math.abs(dy));
          const vx = Math.max(
            minX,
            Math.min(maxX, cur.x + dirRef.current * 28 * dt),
          );
          setFacingLeft(dirRef.current < 0);
          syncDomPosition(vx, cur.y + vy);
        }
      } else {
        let nextX = cur.x + dirRef.current * 52 * dt;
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
        syncDomPosition(nextX, floorY);

        state.visitTimer -= dt;
        if (state.visitTimer <= 0) {
          const visit = findUiVisitTarget(highlightedElRef.current);
          if (visit) {
            npcStateRef.current = {
              mode: "visit",
              targetX: visit.x,
              targetY: visit.y,
              el: visit.el,
              spec: visit.spec,
              arrived: false,
              pauseSec: 0,
            };
          } else {
            state.visitTimer = 4;
          }
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [sleeping, fullscreen, hovered, dragging, clearUiHighlight, syncDomPosition]);

  // Random expressions & calm reminders/praise while awake
  useEffect(() => {
    if (sleeping || fullscreen) return;
    const remind = setInterval(() => {
      if (!interactingRef.current) randomizeVibe(true);
    }, 50000);
    const express = setInterval(() => {
      if (!interactingRef.current) {
        setExpression((exp) => pickDifferent(EXPRESSIONS, exp));
      }
    }, 14000);
    return () => {
      clearInterval(remind);
      clearInterval(express);
    };
  }, [sleeping, fullscreen, randomizeVibe]);

  if (fullscreen) return null;

  return (
    <div
      ref={petRef}
      className={`study-pet ${walking ? "walking" : ""} ${sleeping ? "sleeping" : ""} ${interacting ? "interacting" : ""} ${dragging ? "dragging" : ""}`}
      style={{
        transform: `translate3d(${posRef.current.x}px, ${posRef.current.y}px, 0)`,
      }}
      data-testid="study-pet"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") {
          hoveredRef.current = true;
          setHovered(true);
        }
      }}
      onPointerLeave={() => {
        if (!draggingRef.current) {
          hoveredRef.current = false;
          setHovered(false);
        }
      }}
    >
      {!sleeping && bubbleOpen && (
        <div
          className={`pet-bubble ${bubbleLayout.left ? "align-right" : ""} ${bubbleLayout.below ? "below" : ""}`}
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
            ? "Eleven is sleeping. Drag anywhere or click to wake up"
            : "Eleven study pet. Drag anywhere or click to make it sleep"
        }
        title={
          sleeping
            ? "Drag anywhere or click to wake Eleven up"
            : "Drag anywhere or click to put Eleven to sleep"
        }
        onPointerDown={(e) => {
          if (e.button !== 0 && e.pointerType === "mouse") return;
          dragSessionRef.current = {
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            originX: posRef.current.x,
            originY: posRef.current.y,
            moved: false,
          };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* optional */
          }
        }}
        onPointerMove={(e) => {
          const drag = dragSessionRef.current;
          if (!drag || drag.pointerId !== e.pointerId) return;
          const dx = e.clientX - drag.startX;
          const dy = e.clientY - drag.startY;
          if (!drag.moved && Math.hypot(dx, dy) > 6) {
            drag.moved = true;
            draggingRef.current = true;
            setDragging(true);
            setWalking(false);
            clearUiHighlight();
            if (!sleeping) setExpression("sparkle");
          }
          if (!drag.moved) return;
          if (Math.abs(dx) > 4) setFacingLeft(dx < 0);
          const nx = Math.max(
            8,
            Math.min(window.innerWidth - 76, drag.originX + dx),
          );
          const ny = Math.max(
            52,
            Math.min(window.innerHeight - 80, drag.originY + dy),
          );
          syncDomPosition(nx, ny);
        }}
        onPointerUp={(e) => {
          const drag = dragSessionRef.current;
          if (!drag || drag.pointerId !== e.pointerId) return;
          dragSessionRef.current = null;
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            /* optional */
          }
          if (drag.moved) {
            suppressClickRef.current = true;
            draggingRef.current = false;
            hoveredRef.current = false;
            setDragging(false);
            setHovered(false);
            if (!sleeping) {
              const droppedOn = findUiTargetAtPoint(
                posRef.current.x + 34,
                posRef.current.y + 37,
              );
              if (droppedOn) {
                droppedOn.el.classList.add("pet-ui-target");
                highlightedElRef.current = droppedOn.el;
                interactingRef.current = true;
                setInteracting(true);
                setExpression(droppedOn.spec.expression);
                const chosen =
                  droppedOn.spec.messages[
                    Math.floor(Math.random() * droppedOn.spec.messages.length)
                  ];
                setInteractionMsg(chosen);
                setBubbleOpen(true);
                npcStateRef.current = { mode: "chill", chillSec: 2.0 };
              } else {
                setInteractionMsg({
                  kind: "praise",
                  text: "Ooh new spot unlocked!! Cozy vibe check ✨",
                });
                setBubbleOpen(true);
                setWalking(true);
                npcStateRef.current = { mode: "return" };
              }
            }
          }
        }}
        onPointerCancel={(e) => {
          dragSessionRef.current = null;
          draggingRef.current = false;
          hoveredRef.current = false;
          setDragging(false);
          setHovered(false);
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            /* optional */
          }
        }}
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
          }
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
        <CutePixelBunny
          sleeping={sleeping}
          facingLeft={facingLeft}
          expression={expression}
        />
      </button>
    </div>
  );
}
