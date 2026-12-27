import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  CHAPTER_PHOTO,
  CHAPTER_PHOTO_B,
  CLUB_PHOTOS,
  CLUB_TIMELINE,
  MATERIAL_TEXTURES,
} from "./photos";
import type { SceneHandle } from "./scene";
import {
  ArrowIcon,
  CONTACTS,
  ExternalIcon,
  Marquee,
  MonoLabel,
  Reveal,
  SampleBadge,
  getScroller,
  type Item,
  type View,
} from "./ui";

const CHAPTERS = ["csec", "etcpc", "build", "events", "astu-enter"];
const LAST = CHAPTERS.length - 1;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function Fade({
  children,
  d = 0.25,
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

function CountUp({ value, suffix = "", active }: { value: number; suffix?: string; active: boolean }) {
  const [display, setDisplay] = useState(value);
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
    const tick = (now: number) => {
      if (start < 0) start = now;
      const t = Math.min(1, (now - start) / 800);
      setDisplay(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, value]);
  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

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
        className={`display-tight mt-2 font-black uppercase leading-[0.9] ${
          small ? "text-[clamp(2.8rem,9.5vw,6.4rem)]" : "text-[clamp(3.4rem,12vw,8.4rem)]"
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
            >
              {ch}
            </button>
          ) : (
            <span key={i} aria-hidden="true" className="kw-letter">
              {ch}
            </span>
          ),
        )}
      </h2>
      <p className="mt-2 font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent)] sm:text-sm">
        {sub}
      </p>
    </div>
  );
}

function DivisionRows({
  list,
  open,
  setOpen,
  setActiveDivision,
  go,
  interactive,
}: {
  list: Item[];
  open: number | null;
  setOpen: (i: number | null) => void;
  setActiveDivision: (i: number) => void;
  go: (v: View) => void;
  interactive: boolean;
}) {
  if (!interactive) {
    return (
      <ul className="mt-3 w-full max-w-3xl" aria-hidden="true">
        {list.map((d, i) => (
          <li key={d.id} className="hairline-t flex items-baseline gap-4 py-2">
            <span className="font-mono text-[11px] text-[var(--faint)]">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="truncate text-[clamp(1.2rem,3.6vw,2rem)] font-bold uppercase tracking-tight">
              {d.title}
            </span>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="mt-3 w-full max-w-3xl">
      {list.map((d, i) => {
        const isOpen = open === i;
        return (
          <li key={d.id} className="hairline-t">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveDivision(i);
                  setOpen(isOpen ? null : i);
                }}
                onMouseEnter={() => setActiveDivision(i)}
                aria-expanded={isOpen}
                className="group flex min-w-0 flex-1 items-baseline gap-4 py-2 text-left"
              >
                <span className="font-mono text-[11px] text-[var(--accent)]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="text-[clamp(1.15rem,3.8vw,1.95rem)] font-bold uppercase tracking-tight transition-colors group-hover:text-[var(--accent)]">
                  <span className="roll">
                    <span>{d.title}</span>
                    <span aria-hidden="true" className="text-[var(--accent)]">
                      {d.title}
                    </span>
                  </span>
                </span>
                <span className="ml-auto hidden shrink-0 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--dim)] md:inline">
                  {d.meta}
                </span>
              </button>
              <button
                type="button"
                onClick={() => go("work")}
                aria-label={`View ${d.title} details`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[var(--border-strong)] text-[var(--dim)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <ArrowIcon className="h-3.5 w-3.5" />
              </button>
            </div>
            <div
              className="grid transition-[grid-template-rows] duration-300"
              style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
            >
              <div className="overflow-hidden">
                <p className="max-w-2xl pb-3 pl-9 text-sm leading-relaxed text-[var(--dim)]">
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

let bootPlayed = false;

export function Home({
  items,
  go,
  isActive = true,
  spotlightVisible = true,
}: {
  items: Item[];
  go: (v: View) => void;
  isActive?: boolean;
  spotlightVisible?: boolean;
}) {
  const heroRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const chapterRefs = useRef<Array<HTMLDivElement | null>>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SceneHandle | null>(null);
  const progressRef = useRef(-1);
  const activeRef = useRef(-1);

  const [sceneState, setSceneState] = useState<"loading" | "on" | "off">("loading");
  const [active, setActive] = useState(-1);
  const [openDivision, setOpenDivision] = useState<number | null>(null);
  const [photoOpen, setPhotoOpen] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState(CLUB_TIMELINE.length - 1);

  activeRef.current = active;

  const divisions = items.filter((i) => i.kind === "division");
  const achievements = items.filter((i) => i.kind === "achievement");
  const projects = items.filter((i) => i.kind === "project");
  const events = items.filter((i) => i.kind === "event").slice(0, 3);
  const primaryProject = projects[0];

  const onLetter = useCallback((_chapter: number, letterIndex: number) => {
    sceneRef.current?.pressHero(letterIndex);
  }, []);

  const pickDivision = useCallback(
    (i: number) => {
      const title = divisions[i]?.title;
      if (title) sceneRef.current?.pressLetter(title.charAt(0));
    },
    [divisions],
  );

  // Initialize Three.js architectural studio once
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSceneState("off");
      return;
    }
    let cancelled = false;
    let handle: SceneHandle | null = null;
    import("./scene")
      .then(({ createDesk }) => {
        if (cancelled || !canvasRef.current) return;
        handle = createDesk(canvasRef.current, {
          photos: CLUB_PHOTOS.map((p) => ({ src: p.srcSm, caption: p.caption })),
          chapterPhoto: CHAPTER_PHOTO,
          chapterPhotoB: CHAPTER_PHOTO_B,
          spotlightVisible,
          textures: MATERIAL_TEXTURES,
          boot: !bootPlayed,
          onReady: () => {
            bootPlayed = true;
          },
          onPhoto: (index) => setPhotoOpen(index),
          onPaused: () => setSceneState("off"),
        });
        sceneRef.current = handle;
        handle.setActive(isActive);
        handle.setProgress(progressRef.current, 0);
        setSceneState("on");
      })
      .catch(() => {
        if (!cancelled) setSceneState("off");
      });
    return () => {
      cancelled = true;
      handle?.dispose();
      if (sceneRef.current === handle) sceneRef.current = null;
    };
    // spotlightVisible and isActive are updated live below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.setSpotlight(spotlightVisible);
  }, [spotlightVisible]);

  useEffect(() => {
    sceneRef.current?.setActive(isActive);
  }, [isActive]);

  // Unified single-rAF timeline: drives DOM typography AND 3D camera in the
  // exact same frame so nothing ever drifts or swims. Sleeps when settled.
  useEffect(() => {
    if (!isActive) return;
    const wrap = wrapRef.current;
    if (!wrap) return;
    const scroller = getScroller(wrap);
    const isCoarse = window.matchMedia("(pointer: coarse)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let wrapTop = 0;
    let total = 1;
    const measure = () => {
      wrapTop =
        wrap.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop;
      total = Math.max(1, wrap.offsetHeight - scroller.clientHeight);
    };
    measure();

    let targetPos = -1;
    let smoothPos = progressRef.current;
    let raf = 0;
    let lastTs = 0;
    let lastActive = -2;
    const chapterCache: string[] = [];
    let heroCache = "";

    const getScrollTarget = () => {
      const raw = ((scroller.scrollTop - wrapTop) / total) * (LAST + 1) - 1;
      return Math.max(-1, Math.min(LAST, raw));
    };

    const applyFrame = (pos: number, vel: number) => {
      progressRef.current = pos;
      sceneRef.current?.setProgress(pos, vel);

      if (heroRef.current) {
        const heroAmt = clamp01(1 - (pos + 1) / 0.55);
        const key = `${Math.round(heroAmt * 100)}|${pos < -0.72 ? 1 : 0}`;
        if (key !== heroCache) {
          heroCache = key;
          heroRef.current.style.opacity = String(Math.round(heroAmt * 100) / 100);
          heroRef.current.style.transform = `translateY(${Math.round(-(1 - heroAmt) * 56)}px)`;
          heroRef.current.style.pointerEvents = pos < -0.72 ? "auto" : "none";
          heroRef.current.style.visibility = heroAmt <= 0.01 ? "hidden" : "visible";
        }
      }

      chapterRefs.current.forEach((el, i) => {
        if (!el) return;
        const d = pos - i;
        const ad = Math.abs(d);
        if (ad > 0.42) {
          if (chapterCache[i] !== "hidden") {
            chapterCache[i] = "hidden";
            el.style.visibility = "hidden";
            el.style.opacity = "0";
          }
          return;
        }
        const opacity = Math.round(clamp01(1 - Math.max(0, ad - 0.2) / 0.16) * 50) / 50;
        const ty = Math.round(-d * 56);
        const enter = Math.round(clamp01((pos - (i - 0.3)) / 0.42) * 100) / 100;
        const key = `${opacity}|${ty}|${enter}`;
        if (chapterCache[i] === key) return;
        chapterCache[i] = key;
        el.style.visibility = opacity <= 0.01 ? "hidden" : "visible";
        el.style.opacity = String(opacity);
        el.style.transform = `translateY(${ty}px)`;
        el.style.setProperty("--enter", String(enter));
      });

      const idx = pos < -0.45 ? -1 : Math.round(pos);
      if (idx !== lastActive) {
        lastActive = idx;
        setActive(idx);
      }
    };

    const tick = (ts: number) => {
      raf = 0;
      const dt = lastTs ? Math.min(50, ts - lastTs) : 16;
      lastTs = ts;
      if (isCoarse || reduced) {
        smoothPos = targetPos;
        applyFrame(smoothPos, 0);
        lastTs = 0;
        return;
      }
      const k = 1 - Math.exp(-dt / 38); // tight 38ms micro-smooth shared by BOTH DOM and 3D
      const diff = targetPos - smoothPos;
      smoothPos += diff * k;
      if (Math.abs(diff) < 0.0005) {
        smoothPos = targetPos;
        applyFrame(smoothPos, 0);
        lastTs = 0;
        return;
      }
      applyFrame(smoothPos, diff);
      raf = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      targetPos = getScrollTarget();
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onResize = () => {
      measure();
      onScroll();
    };

    targetPos = getScrollTarget();
    smoothPos = targetPos;
    applyFrame(smoothPos, 0);

    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [isActive]);

  const jumpTo = useCallback((i: number) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const scroller = getScroller(wrap);
    const wrapTop =
      wrap.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top +
      scroller.scrollTop;
    const total = wrap.offsetHeight - scroller.clientHeight;
    scroller.scrollTo({
      top: wrapTop + ((i + 1) / (LAST + 1)) * total,
      behavior: "smooth",
    });
  }, []);

  // Arrow keys step through chapters when on Home
  useEffect(() => {
    if (!isActive) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      if (e.key === "Escape" && photoOpen !== null) {
        setPhotoOpen(null);
      } else if (e.key === "Enter" && activeRef.current === LAST && photoOpen === null) {
        go("partner");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isActive, go, photoOpen]);

  const chapterCls =
    "absolute inset-0 z-10 flex flex-col justify-end px-5 pb-20 pt-24 pointer-events-none [&_button]:pointer-events-auto [&_a]:pointer-events-auto sm:px-10 sm:pb-16 lg:px-16";

  const activeMilestone = CLUB_TIMELINE[selectedYear] ?? CLUB_TIMELINE[0]!;

  return (
    <>
      {/* Interactive 3D Architectural Studio Showcase */}
      <div ref={wrapRef} className="relative" style={{ height: "480dvh" }}>
        <div className="sticky top-0 h-[100dvh] overflow-hidden bg-[#0c1015]">
          <canvas
            ref={canvasRef}
            aria-label="Interactive 3D CSEC ASTU workstation inside an architectural studio. Click keycaps or desk prints."
            className="absolute inset-0 z-[2] h-full w-full"
            style={{
              opacity: sceneState === "on" ? 1 : 0,
              transition: "opacity 450ms ease",
              touchAction: "pan-y",
            }}
          />

          <div aria-hidden="true" className="stage-scrim pointer-events-none absolute inset-0 z-[5]" />

          {/* HERO OVERLAY — Open and legible immediately on first paint */}
          <div
            ref={heroRef}
            className="pointer-events-none absolute inset-0 z-20 mx-auto flex max-w-7xl flex-col px-5 pb-12 pt-24 [&_button]:pointer-events-auto [&_a]:pointer-events-auto sm:px-10 sm:pb-14 sm:pt-28 lg:px-12"
          >
            <div className="hero-enter flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--dim)]" style={{ "--d": 0 } as CSSProperties}>
              <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
              <span>Adama Science &amp; Technology University · Est. 2015</span>
            </div>

            <h1 className="hero-enter mt-4 max-w-4xl font-black uppercase tracking-[-0.04em] leading-[0.86]" style={{ "--d": 0.08 } as CSSProperties}>
              <span className="block text-[clamp(3.3rem,11.5vw,7.4rem)] text-[var(--text)]">
                CSEC ASTU
              </span>
              <span className="mt-2 block text-[clamp(1.35rem,3.6vw,2.6rem)] font-bold tracking-[-0.02em] normal-case text-[var(--accent)]">
                Ethiopia&rsquo;s university engineering pipeline.
              </span>
            </h1>

            <p className="hero-enter mt-4 max-w-xl text-sm leading-relaxed text-[var(--dim)] sm:text-base" style={{ "--d": 0.16 } as CSSProperties}>
              12 years training competitive programmers, software engineers, and cybersecurity
              talent. Host of ETCPC — the national ICPC pathway contest.
            </p>

            <div className="hero-enter mt-auto flex flex-wrap items-end justify-between gap-x-8 gap-y-6" style={{ "--d": 0.24 } as CSSProperties}>
              <dl className="flex flex-wrap gap-7 font-mono uppercase sm:gap-10">
                {(
                  [
                    [12, "th", "Year active"],
                    [140, "+", "Current members"],
                    [500, "+", "Alumni trained"],
                  ] as const
                ).map(([n, suffix, label]) => (
                  <div key={label}>
                    <dt className="sr-only">{label}</dt>
                    <dd className="text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
                      <CountUp value={n} suffix={suffix} active={isActive} />
                    </dd>
                    <dd className="mt-1 text-[10px] tracking-[0.18em] text-[var(--dim)]">{label}</dd>
                  </div>
                ))}
              </dl>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => go("partner")}
                  className="keycap-cta"
                >
                  <span>Partner with us</span>
                  <ArrowIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpTo(0)}
                  className="btn-editorial"
                >
                  <span>Explore studio</span>
                  <span aria-hidden="true" className="scroll-hint-dot inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                </button>
              </div>
            </div>
          </div>

          {/* 01: CSEC */}
          <div
            ref={(el) => {
              chapterRefs.current[0] = el;
            }}
            className={`${chapterCls} mx-auto max-w-7xl`}
            style={{ opacity: 0, visibility: "hidden" }}
          >
            <Fade d={0.05}>
              <MonoLabel accent>01 / Organization</MonoLabel>
            </Fade>
            <KwTitle word="CSEC" sub="Twelve years of continuous mentorship" chapter={0} active={active === 0} onLetter={onLetter} />
            <Fade d={0.28} className="mt-5 w-full max-w-xl">
              <div className="hairline-t flex items-baseline justify-between gap-6 py-2.5">
                <p className="font-bold uppercase tracking-tight">140+ active engineers</p>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
                  6 technical tracks
                </p>
              </div>
              <div className="hairline-t flex items-baseline justify-between gap-6 py-2.5">
                <p className="font-bold uppercase tracking-tight">500+ members trained</p>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
                  Since 2015
                </p>
              </div>
            </Fade>
          </div>

          {/* 02: ETCPC */}
          <div
            ref={(el) => {
              chapterRefs.current[1] = el;
            }}
            className={`${chapterCls} mx-auto max-w-7xl`}
            style={{ opacity: 0, visibility: "hidden" }}
          >
            <Fade d={0.05}>
              <MonoLabel accent>02 / Competitive Record</MonoLabel>
            </Fade>
            <KwTitle word="ETCPC" sub="National ICPC qualification host" chapter={1} active={active === 1} onLetter={onLetter} small />
            <Fade d={0.28} className="mt-5 w-full max-w-xl">
              {achievements.slice(0, 2).map((a) => (
                <div key={a.id} className="hairline-t flex items-baseline justify-between gap-6 py-2.5">
                  <p className="font-bold uppercase tracking-tight">{a.title}</p>
                  <p className="shrink-0 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
                    {a.meta}
                  </p>
                </div>
              ))}
            </Fade>
          </div>

          {/* 03: BUILD */}
          <div
            ref={(el) => {
              chapterRefs.current[2] = el;
            }}
            className={`${chapterCls} mx-auto max-w-7xl`}
            style={{ opacity: 0, visibility: "hidden" }}
          >
            <Fade d={0.05}>
              <MonoLabel accent>03 / Divisions &amp; Shipped Work</MonoLabel>
            </Fade>
            <KwTitle word="BUILD" sub="Weekly training that ships to production" chapter={2} active={active === 2} onLetter={onLetter} small />
            <Fade d={0.24} className="w-full">
              <DivisionRows
                list={divisions}
                open={openDivision}
                setOpen={setOpenDivision}
                setActiveDivision={pickDivision}
                go={go}
                interactive={active === 2}
              />
              {primaryProject && (
                <p className="mt-4 flex flex-wrap items-center gap-3 text-sm text-[var(--dim)]">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
                    Live system
                  </span>
                  {primaryProject.linkUrl ? (
                    <a
                      href={primaryProject.linkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--text)] underline decoration-[var(--border-strong)] underline-offset-4 hover:text-[var(--accent)]"
                    >
                      {primaryProject.subtitle}
                      <ExternalIcon className="h-3 w-3" />
                    </a>
                  ) : (
                    <span>{primaryProject.subtitle}</span>
                  )}
                </p>
              )}
            </Fade>
          </div>

          {/* 04: EVENTS */}
          <div
            ref={(el) => {
              chapterRefs.current[3] = el;
            }}
            className={`${chapterCls} mx-auto max-w-7xl`}
            style={{ opacity: 0, visibility: "hidden" }}
          >
            <Fade d={0.05}>
              <MonoLabel accent>04 / Events &amp; Alumni</MonoLabel>
            </Fade>
            <KwTitle word="EVENTS" sub="Weekly talks, bootcamps, and hackathons" chapter={3} active={active === 3} onLetter={onLetter} small />
            <Fade d={0.28} className="mt-5 w-full max-w-xl">
              <ul>
                {events.slice(0, 2).map((e) => (
                  <li key={e.id} className="hairline-t flex items-baseline justify-between gap-4 py-2.5">
                    <span className="font-bold uppercase tracking-tight">{e.title}</span>
                    <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
                      {e.meta}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button type="button" onClick={() => go("events")} className="btn-editorial">
                  <span>View events &amp; photos</span>
                  <ArrowIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </Fade>
          </div>

          {/* 05: ASTU + ENTER */}
          <div
            ref={(el) => {
              chapterRefs.current[4] = el;
            }}
            className={`${chapterCls} mx-auto max-w-7xl items-center text-center`}
            style={{ opacity: 0, visibility: "hidden" }}
          >
            <Fade d={0.05}>
              <MonoLabel accent>05 / Industry Partnerships</MonoLabel>
            </Fade>
            <KwTitle word="ASTU" sub="Hire, sponsor, or teach with us" chapter={4} active={active === 4} onLetter={onLetter} center />
            <Fade d={0.3}>
              <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[var(--dim)] sm:text-base">
                Internships, ETCPC sponsorship, guest engineering talks, and co-hosted bootcamps.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => go("partner")}
                  className="keycap-cta px-8 py-3.5"
                >
                  <span>Enter · Partner with us</span>
                  <span aria-hidden="true">↵</span>
                </button>
                <a href={`mailto:${CONTACTS.email}`} className="btn-editorial">
                  {CONTACTS.email}
                </a>
              </div>
            </Fade>
          </div>

          {/* Subtle chapter progress rail */}
          {active >= 0 && (
            <nav
              aria-label="Story chapters"
              className="absolute right-4 top-1/2 z-30 hidden -translate-y-1/2 sm:block lg:right-7"
            >
              <div className="flex flex-col gap-1.5">
                {CHAPTERS.map((name, i) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => jumpTo(i)}
                    aria-label={`Jump to chapter ${i + 1}`}
                    aria-current={active === i ? "true" : undefined}
                    className={`flex items-center gap-2 rounded px-2 py-1 text-left font-mono text-[10px] uppercase tracking-[0.14em] transition-all ${
                      active === i
                        ? "bg-[rgba(61,255,122,0.14)] text-[var(--accent)]"
                        : "text-[var(--faint)] hover:text-[var(--text)]"
                    }`}
                  >
                    <span>{String(i + 1).padStart(2, "0")}</span>
                    <span className={active === i ? "hidden lg:inline" : "hidden"}>
                      {name.replaceAll("-", " ")}
                    </span>
                  </button>
                ))}
              </div>
            </nav>
          )}
        </div>
      </div>

      {/* Marquee band */}
      <Marquee />

      {/* BELOW-THE-FOLD: 30-Second Executive Brief for Tech Companies */}
      <section aria-label="Executive summary" className="mx-auto max-w-7xl px-5 pt-24 sm:px-10 lg:px-12">
        <Reveal>
          <MonoLabel accent>For engineering teams &amp; recruiters</MonoLabel>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
            <h2 className="display-tight max-w-3xl text-[clamp(2rem,5vw,3.6rem)] font-black uppercase">
              A 12-year talent pipeline you can verify in 30 seconds.
            </h2>
            <button type="button" onClick={() => go("work")} className="btn-editorial">
              <span>Full record &amp; projects</span>
              <ArrowIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              k: "01",
              stat: "12th year",
              label: "Sustained continuity",
              detail: "Senior cohorts mentor incoming first-years across every academic cycle since 2015.",
            },
            {
              k: "02",
              stat: "140+ active",
              label: "500+ alumni trained",
              detail: "Organized across Competitive Programming, Development, Security, Data Science, Media, and Web3.",
            },
            {
              k: "03",
              stat: "ETCPC host",
              label: "Ethiopia's ICPC pathway",
              detail: "Hosted the 11th ETCPC in Adama plus Team Andalus reaching Dhaka 2021 ICPC World Finals.",
            },
            {
              k: "04",
              stat: "400k ETB",
              label: "Ethio telecom CTF 3rd",
              detail: "Podium finish nationally in 2026 alongside live university software at colleges.astu.edu.et.",
            },
          ].map((card, i) => (
            <Reveal key={card.k} delay={i * 50} className="bg-[var(--bg-2)] p-7">
              <p className="font-mono text-[11px] text-[var(--accent)]">{card.k}</p>
              <p className="mt-4 text-3xl font-black tracking-tight text-[var(--text)]">{card.stat}</p>
              <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--dim)]">
                {card.label}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[var(--dim)]">{card.detail}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* INTERACTIVE 12-YEAR TIMELINE (2015–2027) */}
      <section aria-label="12-year timeline" className="cv-auto mx-auto max-w-7xl px-5 pt-24 sm:px-10 lg:px-12">
        <Reveal>
          <MonoLabel accent>History · 2015 – 2027</MonoLabel>
          <h2 className="display-tight mt-3 text-[clamp(2rem,5vw,3.4rem)] font-black uppercase">
            Twelve years in the making.
          </h2>
        </Reveal>

        <div className="mt-10">
          {/* Interactive year rail */}
          <div
            role="tablist"
            aria-label="Timeline milestones"
            className="grid grid-cols-3 gap-2 sm:grid-cols-6"
          >
            {CLUB_TIMELINE.map((m, i) => {
              const isSelected = selectedYear === i;
              return (
                <button
                  key={m.year}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedYear(i)}
                  className={`rounded-md border px-3 py-3 text-left transition-all ${
                    isSelected
                      ? "border-[var(--accent)] bg-[rgba(61,255,122,0.1)] text-[var(--text)]"
                      : "border-[var(--border)] bg-[var(--bg-2)] text-[var(--dim)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                  }`}
                >
                  <span className={`block font-mono text-lg font-bold ${isSelected ? "text-[var(--accent)]" : ""}`}>
                    {m.year}
                  </span>
                  <span className="mt-0.5 block truncate font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--faint)]">
                    {m.tag}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active milestone card */}
          <article className="mt-4 grid gap-6 rounded-lg border border-[var(--border)] bg-[var(--bg-2)] p-7 sm:p-10 md:grid-cols-[200px_1fr] md:items-center">
            <div>
              <p className="font-mono text-5xl font-black tracking-tight text-[var(--accent)] sm:text-6xl">
                {activeMilestone.year}
              </p>
              <p className="mt-2 inline-block rounded border border-[var(--accent-dim)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent)]">
                {activeMilestone.metric}
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
                {activeMilestone.tag}
              </p>
              <h3 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {activeMilestone.title}
              </h3>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--dim)]">
                {activeMilestone.summary}
              </p>
            </div>
          </article>
        </div>
      </section>

      {/* FEATURED WORK & CLUB SNAPSHOT */}
      <section aria-label="Featured work and photos" className="cv-auto mx-auto max-w-7xl px-5 pt-24 sm:px-10 lg:px-12">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-start">
          <div>
            <Reveal>
              <MonoLabel accent>Selected output</MonoLabel>
              <h2 className="display-tight mt-3 text-[clamp(1.9rem,4.5vw,3rem)] font-black uppercase">
                Production software &amp; verified events.
              </h2>
            </Reveal>
            <div className="mt-8 space-y-px border border-[var(--border)] bg-[var(--border)]">
              {projects.slice(0, 3).map((p) => (
                <article key={p.id} className="bg-[var(--bg-2)] p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-xl font-bold tracking-tight">{p.title}</h3>
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
                      {p.meta}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{p.body}</p>
                  {p.linkUrl && (
                    <a
                      href={p.linkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs text-[var(--text)] underline decoration-[var(--border-strong)] underline-offset-4 hover:text-[var(--accent)]"
                    >
                      {p.subtitle || p.linkUrl}
                      <ExternalIcon className="h-3 w-3" />
                    </a>
                  )}
                </article>
              ))}
            </div>
          </div>

          <div>
            <Reveal delay={80}>
              <MonoLabel accent>From our campus labs</MonoLabel>
              <div className="mt-6 grid grid-cols-2 gap-3">
                {CLUB_PHOTOS.slice(0, 4).map((photo, idx) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setPhotoOpen(idx)}
                    className="group overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg-2)] text-left"
                  >
                    <img
                      src={photo.srcSm}
                      alt={photo.alt}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <p className="truncate px-3 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--dim)] group-hover:text-[var(--accent)]">
                      {photo.caption}
                    </p>
                  </button>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={() => go("events")} className="btn-editorial">
                  <span>All photos &amp; alumni</span>
                  <ArrowIcon className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => go("partner")} className="keycap-cta">
                  <span>Partner with us</span>
                  <span aria-hidden="true">↵</span>
                </button>
              </div>
              <p className="mt-4 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--faint)]">
                <SampleBadge /> Alumni cards publish only with graduate permission
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Photo modal */}
      {photoOpen !== null && CLUB_PHOTOS[photoOpen] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={CLUB_PHOTOS[photoOpen].caption}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(4,7,11,0.92)] px-5 py-10 backdrop-blur-sm"
          onClick={() => setPhotoOpen(null)}
        >
          <figure
            className="page-enter w-full max-w-2xl overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-2)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={CLUB_PHOTOS[photoOpen].src}
              alt={CLUB_PHOTOS[photoOpen].alt}
              style={{
                objectPosition: `50% ${(CLUB_PHOTOS[photoOpen].focusY ?? 0.5) * 100}%`,
              }}
              className="max-h-[62dvh] w-full object-cover"
            />
            <figcaption className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <p className="text-lg font-bold tracking-tight text-[var(--text)]">
                  {CLUB_PHOTOS[photoOpen].caption}
                </p>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  {CLUB_PHOTOS[photoOpen].detail}
                </p>
                <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--faint)]">
                  Source: {CLUB_PHOTOS[photoOpen].sourceLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPhotoOpen(null)}
                className="btn-editorial"
              >
                Close <kbd className="kbd-chip">ESC</kbd>
              </button>
            </figcaption>
          </figure>
        </div>
      )}
    </>
  );
}
