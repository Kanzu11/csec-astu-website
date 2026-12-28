import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { CHAPTER_PHOTO, CHAPTER_PHOTO_B, CLUB_PHOTOS, MATERIAL_TEXTURES, ROOM_PLATES } from "./photos";
import type { SceneHandle } from "./scene";
import { playChapterAtmosphere, playKeyThock } from "./sound";

/** Deep cinematic studio base colours under the 3D scene while WebGL
 *  loads, matching the five lighting moods without flashing flat tan. */
const ROOM_BG = ["#15120f", "#12171e", "#0f141a", "#0c101b", "#151310"];
import {
  ArrowIcon,
  CONTACTS,
  getScroller,
  getScrollEventTarget,
  getScrollTop,
  getViewportHeight,
  isDocScroller,
  Marquee,
  MonoLabel,
  SampleBadge,
  scrollToTop,
  type Item,
  type View,
} from "./ui";

// Opening: the boot sequence performed by the real 3D scene. A
// black macro keycap in near-dark (painted by index.html before any
// JS, so the start is unmissable), backlight ignites row by row,
// the monitor flickers on to the club photo, C S E C caps press on
// the board, then the camera cranes back revealing the desk in the
// bright club room as the hero type assembles letter by letter.
// Scroll: the keyboard writes the site. Photographic room plates
// crossfade behind the PBR desk PC, each plate also lighting the
// desk through image-based lighting, while one velocity-damped
// master timeline moves the camera side to side and up and down
// through five rooms (low hero, left track, over-shoulder,
// top-down, side profile, wide reveal) and keyword keycaps lift,
// decline toward the camera and press in sequence (CSEC, ETCPC,
// BUILD, EVENTS, ASTU + ENTER). Real club photos live as polaroid
// prints on the desk and the monitor wallpaper.
// No mode switch, no frame-rate readout, one experience.

const CHAPTERS = ["csec", "etcpc", "build", "events", "astu-enter"];
const STUDIO_TELEMETRY = [
  "ADAMA LAB · 08:40 EAT · 5400K KEY",
  "ASTU AUDITORIUM · 11:15 EAT · 6200K",
  "SYSTEMS BAY · 14:30 EAT · 6500K",
  "SUNDAY TALKS · 18:35 EAT · 3200K DUSK",
  "PARTNER STUDIO · 10:00 EAT · FULL RIG",
];
const LAST = CHAPTERS.length - 1;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smoother01 = (v: number) => {
  const x = clamp01(v);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

function Fade({
  children,
  d = 0.3,
  className = "",
}: {
  children: ReactNode;
  d?: number;
  className?: string;
}) {
  return (
    <div className={`chapter-fade ${className}`} style={{ "--d": d } as CSSProperties}>
      {children}
    </div>
  );
}

/** Supporting line reveals smoothly via rAF when its chapter
 *  settles, then the cursor rests. Reduced motion: full line at once. */
function TypeLine({ text, active }: { text: string; active: boolean }) {
  const [shown, setShown] = useState(0);
  const done = shown >= text.length;
  useEffect(() => {
    if (!active) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(text.length);
      return;
    }
    setShown(0);
    let raf = 0;
    let start = -1;
    let lastN = 0;
    const tick = (now: number) => {
      if (start < 0) start = now;
      const n = Math.min(text.length, Math.floor((now - start) / 28));
      if (n !== lastN) {
        lastN = n;
        setShown(n);
      }
      if (n < text.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, text]);
  return (
    <p className="font-serif-it mt-1 text-[clamp(1.35rem,4.5vw,2.6rem)] leading-tight text-[var(--accent)]">
      <span aria-hidden="true">{text.slice(0, shown)}</span>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className={`type-cursor ${done ? "is-resting" : ""}`} />
    </p>
  );
}

/** Stat that counts up once when its chapter settles. */
function CountUp({ value, suffix = "", active }: { value: number; suffix?: string; active: boolean }) {
  const [display, setDisplay] = useState(0);
  const ran = useRef(false);
  useEffect(() => {
    if (!active || ran.current) return;
    ran.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(value);
      return;
    }
    let start = -1;
    let raf = 0;
    let done = false;
    const tick = (now: number) => {
      if (start < 0) start = now;
      const t = Math.min(1, Math.max(0, (now - start) / 950));
      setDisplay(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(tick);
      else done = true;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (!done) ran.current = false; // interrupted: count again next settle
    };
  }, [active, value]);
  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

/** The match-cut, alive: each title letter is a physical object synced
 *  to its keycap: rises staggered as the cap presses, and dips
 *  like a key when tapped. */
function KwTitle({
  word,
  sub,
  chapter,
  active,
  onLetter,
  center = false,
  small = false,
}: {
  word: string;
  sub: string;
  chapter: number;
  active: boolean;
  onLetter: (chapter: number, letterIndex: number) => void;
  center?: boolean;
  small?: boolean;
}) {
  return (
    <div className={center ? "text-center" : ""}>
      <h2
        aria-label={word}
        className={`display-tight mt-3 font-black uppercase leading-[0.9] ${
          small ? "text-[clamp(2.4rem,8.5vw,5.4rem)]" : "text-[clamp(3.6rem,14vw,9.5rem)]"
        }`}
      >
        {[...word].map((ch, i) =>
          active ? (
            <button
              key={i}
              type="button"
              aria-label={`Press the ${ch} key`}
              onClick={() => onLetter(chapter, i)}
              className="kw-letter"
              style={{ "--d": i * 0.13, "--depth": (i % 3) - 1 } as CSSProperties}
            >
              <span aria-hidden="true" className="kw-inner">
                {ch}
              </span>
            </button>
          ) : (
            <span
              key={i}
              aria-hidden="true"
              className="kw-letter"
              style={{ "--d": i * 0.13, "--depth": (i % 3) - 1 } as CSSProperties}
            >
              <span className="kw-inner">{ch}</span>
            </span>
          ),
        )}
      </h2>
      <TypeLine text={sub} active={active} />
    </div>
  );
}

/** Hero word with the same living letters (tap = press the cap). */
function HeroWord({
  word,
  chapter,
  onLetter,
  className = "",
}: {
  word: string;
  chapter: number;
  onLetter: (chapter: number, letterIndex: number) => void;
  className?: string;
}) {
  return (
    <span className={`whitespace-nowrap ${className}`}>
      {[...word].map((ch, i) => (
        <button
          key={i}
          type="button"
          aria-label={`Press the ${ch} key`}
          onClick={() => onLetter(chapter, i)}
          className="hero-letter"
          style={{ "--d": i * 0.13, "--depth": (i % 3) - 1 } as CSSProperties}
        >
          <span aria-hidden="true" className="kw-inner">
            {ch}
          </span>
        </button>
      ))}
    </span>
  );
}

function HeroLine({ children, d }: { children: ReactNode; d: number }) {
  return (
    <span className="hero-line">
      <span style={{ "--d": d } as CSSProperties}>{children}</span>
    </span>
  );
}


function DivisionRows({
  list,
  offset,
  open,
  setOpen,
  activeDivision,
  setActiveDivision,
  go,
  interactive,
}: {
  list: Item[];
  offset: number;
  open: number | null;
  setOpen: (i: number | null) => void;
  activeDivision: number;
  setActiveDivision: (i: number) => void;
  go: (v: View) => void;
  interactive: boolean;
}) {
  if (!interactive) {
    return (
      <ul className="mt-2 grid w-full max-w-5xl sm:grid-cols-2 sm:gap-x-8" aria-hidden="true">
        {list.map((d, k) => (
          <li key={d.id} className="hairline-t flex items-baseline gap-3 py-1.5">
            <span className="font-mono text-[11px] text-[var(--faint)]">
              {String(offset + k + 1).padStart(2, "0")}
            </span>
            <span className="display-tight truncate text-[clamp(1rem,2.1vw,1.35rem)] font-black uppercase">
              {d.title}
            </span>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="mt-2 grid w-full max-w-5xl sm:grid-cols-2 sm:gap-x-8">
      {list.map((d, k) => {
        const i = offset + k;
        const isOpen = open === i;
        const isActive = activeDivision === i;
        return (
          <li key={d.id} className="hairline-t">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveDivision(i);
                  setOpen(isOpen ? null : i);
                }}
                onMouseEnter={() => setActiveDivision(i)}
                onFocus={() => setActiveDivision(i)}
                aria-expanded={isOpen}
                aria-label={`${d.title} division, ${d.subtitle}`}
                className="group flex min-w-0 flex-1 items-center gap-3 py-1.5 text-left"
              >
                <span
                  className={`font-mono text-[11px] ${isActive ? "text-[var(--accent)]" : "text-[var(--faint)]"}`}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span aria-hidden="true" className="keycap-letter !h-7 !w-7 !text-[11px]">{d.title.charAt(0)}</span>
                <span
                  className={`display-tight truncate text-[clamp(1rem,2.1vw,1.35rem)] font-black uppercase leading-[1.05] transition-colors duration-300 ${
                    isActive ? "text-[var(--accent)]" : ""
                  }`}
                >
                  {d.title}
                </span>
              </button>
              <button
                type="button"
                onClick={() => go("work")}
                aria-label={`Open divisions and work page for ${d.title}`}
                className="flex h-8 w-8 min-h-0 shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--surface)]/80 text-[var(--dim)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <ArrowIcon className="h-4 w-4" />
              </button>
            </div>
            <div
              className="grid transition-[grid-template-rows] duration-500"
              style={{
                gridTemplateRows: isOpen ? "1fr" : "0fr",
                transitionTimingFunction: "var(--ease)",
              }}
            >
              <div className="overflow-hidden">
                <p className="max-w-md pb-3 pl-9 pr-2 text-sm leading-relaxed text-[var(--dim)]">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
                    {d.subtitle} &mdash;{" "}
                  </span>
                  {d.body}
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// The opening plays once per page load, every load, on every
// device. index.html paints the first beat before any JS runs (see
// #static-boot: black frame, one keycap ignites, letterbox), then
// the real 3D scene performs the boot and crane. Returning to Home
// inside the app does not replay it. Tap, scroll or any key skips.
let openingPlayed = false;

export function Home({
  items,
  go,
  spotlightVisible = true,
  view = "home",
}: {
  items: Item[];
  go: (v: View) => void;
  spotlightVisible?: boolean;
  view?: View;
}) {
  const activeView = view === "home";
  const isBackdrop = view === "work" || view === "events" || view === "partner";
  const heroRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const chapterRefs = useRef<Array<HTMLDivElement | null>>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barTopRef = useRef<HTMLDivElement>(null);
  const barBotRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneHandle | null>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(-1);
  const typedCmdRef = useRef(0);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [sceneState, setSceneState] = useState<"loading" | "on" | "off">("loading");
  const [active, setActive] = useState(-1);
  const [booting, setBooting] = useState(
    () =>
      !openingPlayed &&
      !!document.getElementById("static-boot") &&
      !(window as unknown as { __csecBootSkipped?: boolean }).__csecBootSkipped &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [open, setOpen] = useState(!booting);
  const [bootStarted, setBootStarted] = useState(false);
  const [activeDivision, setActiveDivision] = useState(0);
  const [openDivision, setOpenDivision] = useState<number | null>(null);
  const [photoOpen, setPhotoOpen] = useState<number | null>(null);

  const divisions = items.filter((i) => i.kind === "division");
  const achievements = items.filter((i) => i.kind === "achievement");
  const events = items.filter((i) => i.kind === "event").slice(0, 2);
  const project = items.find((i) => i.kind === "project");

  const finishBoot = useCallback(() => {
    openingPlayed = true;
    document.getElementById("static-boot")?.remove();
    sceneRef.current?.skipIntro();
    setOpen(true);
    setBooting(false);
  }, []);

  // Opening clock: starts when the scene's first frame lands and
  // the static black frame hands off to the macro keycap. Hero
  // letters assemble at 60% of the boot as the crane reveals the
  // room; the letterbox retracts with them. If the scene cannot
  // load, the hero appears at once, never a stuck black frame.
  useEffect(() => {
    if (!booting) {
      document.getElementById("static-boot")?.remove();
      return;
    }
    const skip = () => finishBoot();
    window.addEventListener("csec-boot-skip", skip);
    window.addEventListener("wheel", skip, { passive: true });
    window.addEventListener("touchmove", skip, { passive: true });
    window.addEventListener("keydown", skip);
    const failSafe = window.setTimeout(finishBoot, 6000);
    let openAt = 0;
    let doneAt = 0;
    if (bootStarted) {
      openAt = window.setTimeout(() => setOpen(true), 1800);
      doneAt = window.setTimeout(finishBoot, 3080);
    }
    return () => {
      window.clearTimeout(failSafe);
      window.clearTimeout(openAt);
      window.clearTimeout(doneAt);
      window.removeEventListener("csec-boot-skip", skip);
      window.removeEventListener("wheel", skip);
      window.removeEventListener("touchmove", skip);
      window.removeEventListener("keydown", skip);
    };
  }, [booting, bootStarted, finishBoot]);

  const onLetter = useCallback((_chapter: number, letterIndex: number) => {
    try {
      navigator.vibrate?.(8);
    } catch {
      /* not supported */
    }
    playKeyThock({ pitch: 0.94 + (letterIndex % 5) * 0.03, volume: 0.78 });
    sceneRef.current?.pressHero(letterIndex);
  }, []);

  // The three.js desk loads at once behind the static black frame;
  // its first frame starts the boot clock and hands off from the
  // painted keycap to the real macro shot. Reduced motion keeps
  // the room plate and CSS keycaps, no boot.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSceneState("off");
      return;
    }
    let cancelled = false;
    let handle: SceneHandle | null = null;
    const start = () => {
      import("./scene")
        .then(({ createDesk }) => {
          if (cancelled || !canvasRef.current) return;
          handle = createDesk(canvasRef.current, {
            photos: CLUB_PHOTOS.map((p) => ({ src: p.srcSm, caption: p.caption })),
            chapterPhoto: CHAPTER_PHOTO,
            chapterPhotoB: CHAPTER_PHOTO_B,
            spotlightVisible,
            roomPlates: ROOM_PLATES.map((plate) => plate.srcSm),
            textures: MATERIAL_TEXTURES,
            boot: !openingPlayed,
            onReady: () => {
              document.getElementById("static-boot")?.remove();
              setBootStarted(true);
            },
            onPhoto: (index) => setPhotoOpen(index),
            onKeyPress: (idx, isEnter) =>
              playKeyThock({ pitch: 0.94 + (idx % 5) * 0.03, accent: isEnter, volume: 0.72 }),
            onHoverTarget: (label) => setHoverLabel(label),
            onPaused: () => setSceneState("off"),
          });
          sceneRef.current = handle;
          handle.setProgress(progressRef.current);
          setSceneState("on");
        })
        .catch(() => {
          if (!cancelled) {
            setSceneState("off");
            finishBoot();
          }
        });
    };
    start();
    return () => {
      cancelled = true;
      handle?.dispose();
      if (sceneRef.current === handle) sceneRef.current = null;
    };
    // spotlightVisible is applied live below, not a reload trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.setSpotlight(spotlightVisible);
  }, [spotlightVisible]);

  useEffect(() => {
    sceneRef.current?.setVisible(view !== "admin");
    sceneRef.current?.setRoutePose(view);
    if (view !== "home") setHoverLabel(null);
  }, [view]);

  // Zero-re-render GPU transform tracking for contextual 3D reticle pill.
  useEffect(() => {
    if (!activeView) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !cursorRef.current) return;
      cursorRef.current.style.transform = `translate3d(${e.clientX + 18}px, ${e.clientY + 18}px, 0)`;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [activeView]);

  const pickDivision = useCallback(
    (i: number) => {
      setActiveDivision(i);
      playKeyThock({ pitch: 0.92 + (i % 6) * 0.025, volume: 0.65 });
      const title = divisions[i]?.title;
      if (title) sceneRef.current?.pressLetter(title.charAt(0));
    },
    [divisions],
  );

  useEffect(() => {
    if (active === 2) setActiveDivision(0);
  }, [active]);

  // Scroll scrub, built to feel 1:1 with the finger:
  // - native scroll only, no hijacking, no damping lag (the old
  //   damped progress trailed the finger and read as lag)
  // - rAF runs only in response to scroll/resize, then sleeps:
  //   zero JS per frame while reading, zero idle wakeups
  // - writes are transform/opacity on at most 2 plates, 2 chapters
  //   and the hero, quantized and cached so unchanged values skip
  // - no layout reads per frame (measured on resize only)
  useEffect(() => {
    if (!activeView) return;
    const wrap = wrapRef.current;
    if (!wrap) return;
    const scroller = getScroller(wrap);
    const eventTarget = getScrollEventTarget(scroller);
    let wrapTop = 0;
    let total = 1;
    const measure = () => {
      wrapTop = isDocScroller(scroller)
        ? wrap.getBoundingClientRect().top + window.scrollY
        : wrap.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top +
          scroller.scrollTop;
      total = Math.max(1, wrap.offsetHeight - getViewportHeight(scroller));
    };
    measure();

    let raf = 0;
    let lastActive = -2;
    let pos = Number.NaN;
    let targetPos = -1;
    let lastTime = 0;
    const chapterCache: string[] = [];
    let heroCache = "";
    let cineCache = "";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const readTarget = () => {
      const raw = ((getScrollTop(scroller) - wrapTop) / total) * (LAST + 1) - 1;
      targetPos = Math.max(-1, Math.min(LAST, raw));
    };

    const applyFrame = (now: number) => {
      raf = 0;
      const dt = lastTime ? Math.min(50, now - lastTime) : 16;
      lastTime = now;

      if (Number.isNaN(pos) || reduced) {
        pos = targetPos;
      } else {
        const k = 1 - Math.exp(-dt / 85);
        pos += (targetPos - pos) * k;
        if (Math.abs(targetPos - pos) < 0.00012) pos = targetPos;
      }
      const vel = targetPos - pos;
      // One unified master timeline: the exact same pos drives DOM
      // chapters, letterbox bars, vignette, and the 3D camera/caps
      // synchronously inside this single rAF tick (zero 1-frame lag).
      progressRef.current = pos;
      sceneRef.current?.setProgress(pos, vel);

      // Hero overlay lifts away as the story dives in.
      if (heroRef.current) {
        const heroAmt = clamp01(1 - (pos + 1) / 0.55);
        const op = heroAmt.toFixed(3);
        const ty = (-(1 - heroAmt) * 64).toFixed(2);
        const key = `${op}|${ty}|${pos < -0.72 ? 1 : 0}`;
        if (key !== heroCache) {
          heroCache = key;
          heroRef.current.style.opacity = op;
          heroRef.current.style.transform = `translate3d(0, ${ty}px, 0)`;
          heroRef.current.style.pointerEvents = pos < -0.72 ? "auto" : "none";
          heroRef.current.style.visibility = heroAmt <= 0.005 ? "hidden" : "visible";
        }
      }

      chapterRefs.current.forEach((el, i) => {
        if (!el) return;
        const d = pos - i;
        const ad = Math.abs(d);
        if (ad > 0.4) {
          if (chapterCache[i] !== "hidden") {
            chapterCache[i] = "hidden";
            el.style.visibility = "hidden";
            el.style.opacity = "0";
            el.style.pointerEvents = "none";
          }
          return;
        }
        // One chapter's text at a time: fully out by |d| = 0.34.
        const opVal = clamp01(1 - Math.max(0, ad - 0.2) / 0.14);
        const opacity = opVal.toFixed(3);
        const ty = (-d * 72).toFixed(2);
        // Match cut: title letters rise as the macro caps press
        // (press runs d=-0.20 to +0.20), completing under the hold.
        const enter = clamp01((pos - (i - 0.3)) / 0.42).toFixed(4);
        const key = `${opacity}|${ty}|${enter}`;
        if (chapterCache[i] === key) return;
        chapterCache[i] = key;
        el.style.visibility = opVal <= 0.005 ? "hidden" : "visible";
        el.style.opacity = opacity;
        el.style.transform = `translate3d(0, ${ty}px, 0)`;
        el.style.pointerEvents = "none";
        el.style.setProperty("--enter", enter);
      });

      // Cinematic frame on the same timeline: letterbox bars ease
      // in while travelling between chapters (when no text is on
      // screen) and retract for the macro hold, and a rack-focus
      // vignette deepens as the camera dives to the keys.
      // Transform and opacity only, subpixel-smooth.
      const frac = pos - Math.floor(pos);
      const barAmt =
        pos < -0.5 ? 0 : smoother01(1 - Math.abs(frac - 0.5) / 0.17);
      const dCenter = pos - Math.round(pos);
      const macroAmt =
        pos < -0.45
          ? 0
          : Math.min(
              smoother01((dCenter + 0.52) / 0.34),
              1 - smoother01((dCenter - 0.2) / 0.32),
            );
      const cineKey = `${barAmt.toFixed(3)}|${macroAmt.toFixed(3)}|${frac.toFixed(3)}`;
      if (cineKey !== cineCache) {
        cineCache = cineKey;
        if (barTopRef.current) {
          barTopRef.current.style.transform = `translate3d(0, ${(-100 + barAmt * 100).toFixed(2)}%, 0)`;
        }
        if (barBotRef.current) {
          barBotRef.current.style.transform = `translate3d(0, ${(100 - barAmt * 100).toFixed(2)}%, 0)`;
        }
        if (focusRef.current) {
          focusRef.current.style.opacity = (macroAmt * 0.55).toFixed(3);
        }
        // Foreground depth: soft out-of-focus shapes at the frame
        // edges slide in while travelling between chapters, so the
        // camera feels like it passes real objects, then clear for
        // the macro hold. Opacity and transform only.
        if (fgRef.current) {
          fgRef.current.style.opacity = (barAmt * 0.88).toFixed(3);
          fgRef.current.style.transform = `scale(${(1.06 - barAmt * 0.06).toFixed(4)}) translate3d(${((frac - 0.5) * -26).toFixed(2)}px, 0, 0)`;
        }
      }

      const idx = pos < -0.45 ? -1 : Math.round(pos);
      if (idx !== lastActive) {
        if (lastActive !== -2 && idx >= 0 && openingPlayed) {
          playChapterAtmosphere(idx);
        }
        lastActive = idx;
        setActive(idx);
      }

      if (Math.abs(targetPos - pos) >= 0.00012) {
        raf = requestAnimationFrame(applyFrame);
      } else {
        lastTime = 0;
      }
    };

    const schedule = () => {
      readTarget();
      if (!raf) raf = requestAnimationFrame(applyFrame);
    };
    const onResize = () => {
      measure();
      pos = Number.NaN;
      schedule();
    };
    schedule();
    eventTarget.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      eventTarget.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
    };
  }, [activeView]);

  const jumpTo = useCallback((i: number) => {
    playKeyThock({ pitch: 0.95 + i * 0.025, accent: i === LAST, volume: 0.65 });
    const wrap = wrapRef.current;
    if (!wrap) return;
    const scroller = getScroller(wrap);
    const wrapTop = isDocScroller(scroller)
      ? wrap.getBoundingClientRect().top + window.scrollY
      : wrap.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop;
    const total = wrap.offsetHeight - getViewportHeight(scroller);
    scrollToTop(scroller, wrapTop + ((i + 1) / (LAST + 1)) * total, "smooth");
  }, []);

  const diveIn = useCallback(() => jumpTo(0), [jumpTo]);

  // Arrow keys travel chapters; typing depresses keys on the live 3D board
  // and types straight into the 3D monitor terminal.
  useEffect(() => {
    if (!activeView || photoOpen !== null) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.tagName === "SELECT" ||
          t.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        jumpTo(Math.min(LAST, Math.max(0, active + 1)));
        return;
      }
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        jumpTo(Math.max(0, active - 1));
        return;
      }
      if (e.key === "Backspace" && e.target === document.body) {
        e.preventDefault();
      }
      if (e.key === " " && e.target === document.body) {
        return;
      }
      const isEnter = e.key === "Enter";
      const isPrintable = e.key.length === 1 && /^[a-zA-Z0-9 \-./_]$/.test(e.key);
      if (isPrintable || isEnter || e.key === "Backspace" || e.key === "Escape") {
        const hadTyped = typedCmdRef.current > 0;
        if (isPrintable) typedCmdRef.current += 1;
        else if (e.key === "Backspace") typedCmdRef.current = Math.max(0, typedCmdRef.current - 1);
        else typedCmdRef.current = 0;

        const route = sceneRef.current?.typeKey(e.key) ?? null;
        playKeyThock({
          pitch: isEnter ? 0.92 : 0.94 + (e.key.charCodeAt(0) % 7) * 0.025,
          accent: isEnter,
          volume: isEnter ? 0.78 : 0.62,
        });
        if (route) {
          go(route);
        } else if (isEnter && !hadTyped && active === LAST) {
          go("partner");
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeView, active, photoOpen, go, jumpTo]);
const chapterCls =
    "absolute inset-0 z-10 flex flex-col justify-end px-5 pb-16 pt-20 pointer-events-none [&_button]:pointer-events-auto [&_a]:pointer-events-auto sm:px-10 sm:pb-14 lg:px-16";
  // Every chapter starts hidden; the scroll timeline reveals
  // exactly one at a time, hero included, never two text blocks.
  const chapterStyle = (_i: number): CSSProperties => ({
    opacity: 0,
    visibility: "hidden",
  });

  const polaroidIdx =
    active >= 0
      ? (() => {
          let idx = CHAPTER_PHOTO_B[active] ?? 4;
          if (idx === 5 && !spotlightVisible) idx = 1;
          return idx;
        })()
      : -1;
  const polaroid = polaroidIdx >= 0 ? CLUB_PHOTOS[polaroidIdx] : undefined;

  return (
    <>
      {/* The keyboard writes the site: the realistic 3D desk is the
          stage, one chapter at a time, keyword keycaps pressing in
          sequence. Layers: photographic room plate, desk canvas,
          one static scrim, one chapter, hero. */}
      <div
        ref={wrapRef}
        className={isBackdrop ? "pointer-events-none fixed inset-0 z-0 h-[100dvh] overflow-hidden" : "relative"}
        style={isBackdrop ? undefined : { height: "1050dvh" }}
      >
        <div
          className="sticky top-0 h-[100dvh] overflow-hidden transition-colors duration-1000"
          style={{
            backgroundColor: ROOM_BG[Math.max(0, active)] ?? ROOM_BG[0],
            backgroundImage:
              "radial-gradient(ellipse 90% 60% at 50% 38%, rgba(255,240,210,0.14), transparent 65%), linear-gradient(to bottom, rgba(0,0,0,0.25), transparent 30%, rgba(0,0,0,0.55) 88%)",
          }}
        >
          {/* The desk & 3D architectural studio. Opaque three.js
              canvas crossfades in once the deferred scene is ready.
              Tap a polaroid print or a keyword cap on the desk. */}
          <canvas
            ref={canvasRef}
            aria-label="3D desk with monitor, keyboard and club photo prints. Tap a print to open it."
            className="absolute inset-0 z-[6] h-full w-full"
            style={{
              opacity: sceneState === "on" ? 1 : 0,
              transition: "opacity 600ms ease",
              touchAction: "pan-y",
            }}
          />
          {/* Smooth dark editorial scrim when acting as the 3D studio backdrop on subpages. */}
          {isBackdrop && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[12] transition-opacity duration-500"
              style={{
                background:
                  "linear-gradient(to bottom, rgba(5,8,13,0.72) 0%, rgba(5,8,13,0.68) 42%, rgba(5,8,13,0.88) 100%)",
              }}
            />
          )}
          <div className={isBackdrop ? "hidden" : "contents"}>
          {/* One static scrim for text legibility, plus a static
              film grain and vignette that unify plate and desk. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[7]"
            style={{
              background:
                "linear-gradient(to top, rgba(6,8,7,0.92) 0%, rgba(6,8,7,0.47) 36%, rgba(6,8,7,0.1) 60%, transparent 76%), linear-gradient(to bottom, rgba(6,8,7,0.38) 0%, transparent 22%), radial-gradient(ellipse 105% 90% at 50% 42%, transparent 58%, rgba(4,6,5,0.44) 100%)",
            }}
          />
          {/* Rack-focus vignette: deepens on the macro dive so the
              room falls off while the declined caps stay sharp. */}
          <div
            ref={focusRef}
            aria-hidden="true"
            className="focus-vignette pointer-events-none absolute inset-0 z-[8]"
            style={{ opacity: 0 }}
          />
          {/* Foreground out-of-focus shapes at the frame edges,
              present only while travelling between chapters. */}
          <div
            ref={fgRef}
            aria-hidden="true"
            className="fg-shapes pointer-events-none absolute inset-0 z-[9]"
            style={{ opacity: 0 }}
          />
          {/* Letterbox bars for chapter travel, retracting on the
              macro hold. Below the header, above the scene. */}
          <div ref={barTopRef} aria-hidden="true" className="cine-bar cine-bar-t" />
          <div ref={barBotRef} aria-hidden="true" className="cine-bar cine-bar-b" />

          {/* Boot theatre over the real scene: the room starts
              dimmed (never black, never flat) and blooms in while
              letterbox bars frame the macro shot, retracting as
              the crane reveals the hero. */}
          {booting && (
            <>
              <div
                aria-hidden="true"
                className={`boot-dim pointer-events-none absolute inset-0 z-[9] ${bootStarted ? "is-blooming" : ""}`}
              />
              <div aria-hidden="true" className={`boot-bar boot-bar-t ${open ? "is-retracted" : ""}`} />
              <div aria-hidden="true" className={`boot-bar boot-bar-b ${open ? "is-retracted" : ""}`} />
            </>
          )}

          {/* Fallback only, if the desk paused or never loaded:
              CSS keyword keycaps declining toward the camera. */}
          {sceneState === "off" && active >= 0 && (
            <div
              key={`keys-${active}`}
              aria-hidden="true"
              className="fallback-keys absolute left-5 top-[23dvh] z-10 flex gap-3 sm:left-10 sm:gap-4 lg:left-16"
            >
              {[...((CHAPTERS[active] ?? "csec").split("-")[0] ?? "").toUpperCase()].map(
                (ch, i) => (
                  <span
                    key={i}
                    className="fallback-key keycap keycap-mod flex h-11 w-11 items-center justify-center text-base font-black sm:h-14 sm:w-14 sm:text-xl"
                    style={{ "--d": i * 0.14 } as CSSProperties}
                  >
                    {ch}
                  </span>
                ),
              )}
            </div>
          )}

          {/* Fallback print, only when the 3D desk is off. On the
              desk itself the prints are physical and tappable. */}
          {sceneState === "off" && polaroid && (
            <button
              key={active}
              type="button"
              onClick={() => setPhotoOpen(polaroidIdx)}
              aria-label={`Open photo: ${polaroid.caption}`}
              className="fallback-polaroid absolute right-4 top-[21dvh] z-10 w-28 bg-[#f3efe6] p-1.5 pb-2 text-left shadow-[0_14px_36px_rgba(0,0,0,0.5)] sm:right-10 sm:w-44 sm:p-2 sm:pb-3"
              style={{ transform: `rotate(${active % 2 === 0 ? 3 : -3}deg)` }}
            >
              <img
                src={polaroid.srcSm}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full object-cover"
                style={{
                  objectPosition: `50% ${Math.round((polaroid.focusY ?? 0.5) * 100)}%`,
                }}
              />
              <span className="mt-1.5 block truncate px-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#4a554d] sm:text-[10px]">
                {polaroid.caption}
              </span>
            </button>
          )}

          {/* Front page: type over the desk in the club room */}
          <div
            ref={heroRef}
className={`pointer-events-none absolute inset-0 z-20 flex flex-col px-5 pb-24 pt-16 [&_button]:pointer-events-auto sm:px-10 sm:pb-16 sm:pt-24 lg:px-16 ${open ? "is-open" : "boot-hidden"}`}
          >
            <div
              className="hero-fade flex items-baseline justify-between gap-4 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#eef2ee]/85 sm:text-[11px]"
              style={{ "--d": 0.05 } as CSSProperties}
            >
<span>Computer Science &amp; Engineering Club, Adama, Ethiopia</span>
            </div>

            <h1
              aria-label="CSEC ASTU: Think. Create. Solve."
              className="mt-[1dvh] font-black uppercase sm:mt-[2dvh] leading-[0.82] tracking-[-0.04em]"
            >
              <HeroLine d={0.02}>
                <HeroWord
                  word="CSEC"
                  chapter={0}
                  onLetter={onLetter}
                  className="text-[clamp(3.9rem,16.5vw,9.25rem)]"
                />
              </HeroLine>
              <HeroLine d={0.3}>
                <HeroWord
                  word="ASTU"
                  chapter={4}
                  onLetter={onLetter}
                  className="text-outline-green ml-[7vw] text-[clamp(3.9rem,16.5vw,9.25rem)] sm:ml-[9rem]"
                />
              </HeroLine>
            </h1>
            <p
              className="hero-fade font-serif-it mt-3 text-[clamp(1.45rem,6vw,3.2rem)] leading-none text-[var(--accent)] [text-shadow:0_8px_30px_rgba(0,0,0,0.55)]"
              style={{ "--d": 0.5 } as CSSProperties}
            >
              Think. Create. Solve.
            </p>

            <div
              className="hero-fade mt-auto flex flex-wrap items-end justify-between gap-x-8 gap-y-6"
              style={{ "--d": 0.75 } as CSSProperties}
            >
              <dl className="flex gap-7 font-mono uppercase sm:gap-10">
                {(
                  [
                    [12, "th", "year"],
                    [140, "+", "active"],
                    [500, "+", "all-time"],
                  ] as const
                ).map(([n, suffix, label]) => (
                  <div key={label}>
                    <dt className="sr-only">{label}</dt>
                    <dd className="text-2xl font-bold tracking-tight text-[#f2f6f0] sm:text-3xl">
                      <CountUp value={n} suffix={suffix} active={open} />
                    </dd>
                    <dd className="mt-1 text-[10px] tracking-[0.22em] text-[#cfe3d4]/80">{label}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => go("partner")}
                    className="keycap keycap-enter inline-flex items-center gap-2 px-6 py-3.5 font-mono text-xs font-bold uppercase tracking-[0.18em]" data-legend="ENTER"
                  >
                    Partner with us <ArrowIcon />
                  </button>
                <button
                  type="button"
                  onClick={diveIn}
                  className="keycap keycap-mod inline-flex items-center gap-3 px-5 py-3.5 font-mono text-xs font-bold uppercase tracking-[0.18em]" data-legend="TAB"
                >
                  Scroll to press the keys
                  <span aria-hidden="true" className="scroll-hint-dot inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                </button>
              </div>
            </div>
          </div>



          {/* 00, C S E C · who we are */}
          <div
            ref={(el) => {
              chapterRefs.current[0] = el;
            }}
            className={`${chapterCls} ${active === 0 ? "is-active" : ""}`}
            style={chapterStyle(0)}
          >
            <Fade d={0.05}>
              <MonoLabel accent>01: Who we are · keys C·S·E·C</MonoLabel>
            </Fade>
            <KwTitle word="CSEC" sub="twelve years of engineers" chapter={0} active={active === 0} onLetter={onLetter} />
            <Fade d={0.4} className="w-full max-w-xl">
              <div className="mt-6">
{(
                  [
                    [140, "+ active", "members right now"],
                    [500, "+ members", "over the years"],
                  ] as const
                ).map(([n, suffix, label]) => (
                  <div key={label} className="hairline-t flex items-baseline justify-between gap-6 py-2.5">
                    <p className="font-bold uppercase tracking-tight">
                      <CountUp value={n} suffix={suffix} active={active === 0} />
                    </p>
                    <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent)]">
                      {label}
                    </p>
                  </div>
                ))}
              </div>
            </Fade>
          </div>

          {/* 01: E T C P C · the record */}
          <div
            ref={(el) => {
              chapterRefs.current[1] = el;
            }}
            className={`${chapterCls} ${active === 1 ? "is-active" : ""}`}
            style={chapterStyle(1)}
          >
            <Fade d={0.05}>
              <MonoLabel accent>02: The record · keys E·T·C·P·C</MonoLabel>
            </Fade>
            <KwTitle word="ETCPC" sub="the road to ICPC" chapter={1} active={active === 1} onLetter={onLetter} small />
            <Fade d={0.4} className="w-full max-w-xl">
              <div className="mt-6">
                {achievements.slice(0, 2).map((a) => (
                  <div key={a.id} className="hairline-t flex items-baseline justify-between gap-6 py-2.5">
                    <p className="font-bold uppercase tracking-tight">{a.title}</p>
                    <p className="shrink-0 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent)]">
                      {a.meta}
                    </p>
                  </div>
                ))}
              </div>
            </Fade>
          </div>

          {/* 02: B U I L D · divisions + work */}
          <div
            ref={(el) => {
              chapterRefs.current[2] = el;
            }}
            className={`${chapterCls} ${active === 2 ? "is-active" : ""}`}
            style={chapterStyle(2)}
          >
            <Fade d={0.05}>
              <MonoLabel accent>03: Divisions + work · tap one, its keys light</MonoLabel>
            </Fade>
            <KwTitle word="BUILD" sub="five divisions, one pipeline" chapter={2} active={active === 2} onLetter={onLetter} small />
            <Fade d={0.35} className="w-full">
              <DivisionRows
                list={divisions}
                offset={0}
                open={openDivision}
                setOpen={setOpenDivision}
                activeDivision={activeDivision}
                setActiveDivision={pickDivision}
                go={go}
                interactive={active === 2}
              />
              {project && (
                <p className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[var(--dim)]">
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent)]">
                    {project.meta}
                  </span>
                  {active === 2 ? (
                    <a
                      href={project.linkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="keycap keycap-mod keycap-mini inline-flex px-3.5 py-2 font-mono text-xs font-bold tracking-tight" data-legend="OPEN"
                    >
                      {project.subtitle}
                    </a>
                  ) : (
                    <span aria-hidden="true" className="font-extrabold tracking-tight text-[var(--text)]">
                      {project.subtitle}
                    </span>
                  )}
                  <span className="hidden max-w-md text-sm sm:inline">
                  Real systems, real users, built by club engineers.
                  </span>
                </p>
              )}
            </Fade>
          </div>

          {/* 03: E V E N T S · people */}
          <div
            ref={(el) => {
              chapterRefs.current[3] = el;
            }}
            className={`${chapterCls} ${active === 3 ? "is-active" : ""}`}
            style={chapterStyle(3)}
          >
            <Fade d={0.05}>
              <MonoLabel accent>04: People &amp; events · keys E·V·E·N·T·S</MonoLabel>
            </Fade>
            <KwTitle word="EVENTS" sub="500+ stories, told with permission" chapter={3} active={active === 3} onLetter={onLetter} small />
            <Fade d={0.4} className="w-full max-w-xl">
              <div className="mt-6">
                <ul>
                  {events.map((e) => (
                    <li key={e.id} className="hairline-t flex items-baseline justify-between gap-4 py-2.5">
                      <span className="font-bold uppercase tracking-tight">{e.title}</span>
                      <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
                        {e.meta}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--dim)]">
                  <SampleBadge /> Alumni wall: permissioned profiles
                </p>
              </div>
              {active === 3 && (
                <button
                  type="button"
                  onClick={() => go("events")}
                  className="mt-7 inline-flex w-fit items-center gap-2 keycap keycap-mod px-5 py-3 font-mono text-xs uppercase tracking-[0.18em] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  Events &amp; people <ArrowIcon />
                </button>
              )}
            </Fade>
          </div>

          {/* 04: A S T U + ENTER · partner finale */}
          <div
            ref={(el) => {
              chapterRefs.current[4] = el;
            }}
            className={`${chapterCls} items-center text-center ${active === 4 ? "is-active" : ""}`}
            style={chapterStyle(4)}
          >
            <Fade d={0.05}>
              <MonoLabel accent>05: Partner · keys A·S·T·U, then ENTER</MonoLabel>
            </Fade>
            <KwTitle word="ASTU" sub="hire the pipeline" chapter={4} active={active === 4} onLetter={onLetter} center />
            <Fade d={0.45}>
              <p className="mx-auto mt-5 max-w-xl leading-relaxed text-[var(--dim)]">
                Internships · ETCPC sponsorship · guest talks · bootcamps.
              </p>
              {active === 4 && (
                <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={() => go("partner")}
                      aria-label="Enter, partner with CSEC ASTU"
                      className="keycap keycap-enter inline-flex items-center gap-3 px-10 py-5 font-mono text-sm font-bold uppercase tracking-[0.22em]" data-legend="ENTER"
                    >
                      Enter ↵
                      <span className="text-[11px] font-medium normal-case tracking-normal text-[#0a3d1e]">
                        partner with CSEC
                      </span>
                    </button>
                  <a
                    href={`mailto:${CONTACTS.email}`}
                    className="inline-flex items-center gap-2 keycap keycap-mod px-6 py-3.5 font-mono text-xs uppercase tracking-[0.18em] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    {CONTACTS.email}
                  </a>
                </div>
              )}
            </Fade>
          </div>

          {/* Chapter rail */}
          {activeView && active >= 0 && (
          <nav
            aria-label="Chapters"
className={`absolute right-3 top-1/2 z-40 hidden -translate-y-1/2 transition-opacity duration-500 sm:block lg:right-7 ${active < 0 ? "pointer-events-none opacity-0" : "opacity-100"}`}
          >
            <div className="flex flex-col gap-1">
              {CHAPTERS.map((name, i) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => jumpTo(i)}
                  aria-label={`Go to chapter ${i + 1}: ${name.replaceAll("-", " ")}`}
                  aria-current={active === i ? "true" : undefined}
                  className={`keycap keycap-mod keycap-mini px-2.5 py-1.5 text-left font-mono text-[11px] tracking-[0.14em] ${
                    active === i
                      ? "translate-x-1 !border-[var(--accent)] text-[var(--accent)] shadow-[0_0_16px_rgba(61,255,122,0.26)]"
                      : "text-[var(--faint)] hover:text-[var(--text)]"
                  }`}
                >
                  {String(i + 1).padStart(2, "0")}
                  <span
                    className={`ml-2 hidden uppercase transition-opacity duration-500 lg:inline ${
                      active === i ? "opacity-100" : "opacity-0"
                    }`}
                  >
                    {name.replaceAll("-", " ")}
                  </span>
                </button>
              ))}
            </div>
          </nav>
          )}
          {/* Contextual 3D hover reticle pill (zero React re-renders per mouse move). */}
          {activeView && (
            <div
              ref={cursorRef}
              aria-hidden="true"
              className={`pointer-events-none fixed left-0 top-0 z-50 hidden items-center gap-2 rounded-full border border-[var(--accent)]/60 bg-[#05080d]/90 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text)] transition-opacity duration-150 lg:flex ${
                hoverLabel ? "opacity-100" : "opacity-0"
              }`}
              style={{ transform: "translate3d(-999px, -999px, 0)", willChange: "transform" }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              <span>{hoverLabel ?? ""}</span>
            </div>
          )}
          {/* Adama Campus Studio Telemetry Stamp */}
          {activeView && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-4 right-5 z-20 hidden items-center gap-3 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--faint)] sm:flex lg:right-16"
            >
              {active < 0 && (
                <span className="rounded border border-[var(--border-strong)] bg-[#05080d]/55 px-2 py-0.5 text-[9px] text-[var(--dim)]">
                  ⌨ Live keyboard
                </span>
              )}
              <span className="text-[var(--dim)]/90">
                {STUDIO_TELEMETRY[Math.max(0, active)] ?? STUDIO_TELEMETRY[0]}
              </span>
            </div>
          )}
          </div>
        </div>
      </div>

      {photoOpen !== null && CLUB_PHOTOS[photoOpen] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={CLUB_PHOTOS[photoOpen].caption}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(4,8,6,0.94)] px-5 py-10"
          onClick={() => setPhotoOpen(null)}
        >
          <figure
            className="page-enter w-full max-w-lg -rotate-1 bg-[#f3efe6] p-3 pb-5 shadow-[0_30px_80px_rgba(0,0,0,0.6)] sm:p-4 sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={CLUB_PHOTOS[photoOpen].src}
              srcSet={`${CLUB_PHOTOS[photoOpen].srcSm} 520w, ${CLUB_PHOTOS[photoOpen].src} 900w`}
              sizes="(max-width: 640px) 92vw, 512px"
              alt={CLUB_PHOTOS[photoOpen].alt}
              style={{
                objectPosition: `50% ${(CLUB_PHOTOS[photoOpen].focusY ?? 0.5) * 100}%`,
              }}
              className="max-h-[58dvh] w-full object-cover"
            />
            <figcaption className="px-1 pt-4 text-center">
              <p className="font-serif-it text-2xl text-[#26302a] sm:text-3xl">
                {CLUB_PHOTOS[photoOpen].caption}
              </p>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#4a554d]">
                {CLUB_PHOTOS[photoOpen].detail}
              </p>
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-[#7a8478]">
                Photo: {CLUB_PHOTOS[photoOpen].sourceLabel} &middot;{" "}
                <a
                  href={CLUB_PHOTOS[photoOpen].sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  original
                </a>
              </p>
            </figcaption>
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setPhotoOpen(null)}
                aria-label="Close photo"
                className="keycap keycap-mod px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.18em]"
                data-legend="ESC"
              >
                Close
              </button>
            </div>
          </figure>
        </div>
      )}

      {activeView && (
        <>
          <Marquee />

          <section aria-label="12-year timeline" className="cv-auto px-5 pt-20 sm:px-10 lg:px-16">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <MonoLabel accent>12 years in Adama</MonoLabel>
            <h2 className="display-tight mt-3 max-w-3xl text-[clamp(2rem,5.5vw,3.8rem)] font-black uppercase">
              A decade-plus engineering pipeline.
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => go("work")}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-5 py-3 font-mono text-xs uppercase tracking-[0.16em] text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              Divisions &amp; projects
            </button>
            <button
              type="button"
              onClick={() => go("partner")}
              className="keycap keycap-enter inline-flex items-center gap-2 px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.16em]"
              data-legend="ENTER"
            >
              Partner with us <ArrowIcon />
            </button>
          </div>
        </div>

        <ol className="mt-10 grid gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              year: "2015",
              label: "Founded at ASTU",
              body: "Launched under the Department of Computer Science & Engineering in Adama to build peer-led engineering culture.",
            },
            {
              year: "2021",
              label: "ICPC World Finals, Dhaka",
              body: "Team Andalus became the first Ethiopian team to reach the ICPC World Finals, alongside two ECPC gold medals.",
            },
            {
              year: "2025",
              label: "colleges.astu.edu.et",
              body: "Club engineers shipped the centralized ASTU Colleges Portal into live university-wide production.",
            },
            {
              year: "2026",
              label: "11th ETCPC & CTF Podium",
              body: "Hosted Ethiopia's 11th ICPC pathway contest at ASTU and placed 3rd in the Ethio telecom CTF (400,000 ETB prize).",
            },
          ].map((m) => (
            <li key={m.year} className="bg-[var(--bg-2)] p-6 sm:p-7">
              <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[var(--accent)]">
                {m.year}
              </p>
              <h3 className="mt-3 text-lg font-extrabold tracking-tight text-[var(--text)]">
                {m.label}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--dim)]">{m.body}</p>
            </li>
          ))}
        </ol>
      </section>
        </>
      )}
    </>
  );
}
