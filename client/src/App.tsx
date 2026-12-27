import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { Home } from "./Home";
import { Footer, getScroller, Wordmark, type View } from "./ui";

// Pages + Admin are deferred chunks: the initial phone payload is the
// home experience only. They load on first navigation there.
const WorkPage = lazy(() =>
  import("./Pages").then((m) => ({ default: m.WorkPage })),
);
const EventsPage = lazy(() =>
  import("./Pages").then((m) => ({ default: m.EventsPage })),
);
const PartnerPage = lazy(() =>
  import("./Pages").then((m) => ({ default: m.PartnerPage })),
);
const AdminPage = lazy(() =>
  import("./Admin").then((m) => ({ default: m.AdminPage })),
);

function PageFallback() {
  return (
    <p className="px-5 pb-24 pt-36 font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--dim)] sm:px-10" role="status">
      Loading…
    </p>
  );
}

const NAV: Array<{ id: View; label: string; short: string }> = [
  { id: "home", label: "Home", short: "Home" },
  { id: "work", label: "Divisions & work", short: "Work" },
  { id: "events", label: "Events & people", short: "Events" },
  { id: "partner", label: "Partner", short: "Partner" },
  { id: "admin", label: "Admin", short: "Admin" },
];

export function App() {
  const [view, setView] = useState<View>("home");
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const site = useQuery({
    queryKey: ["site"],
    queryFn: () => api.getSite(),
  });
  const items = site.data?.items ?? [];
  const spotlightVisible = site.data?.spotlightVisible ?? true;

  const go = (v: View) => {
    setView(v);
    setMenuOpen(false);
    getScroller(rootRef.current).scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };

// Real keyboard shortcuts: P partner · E events · W work · H/Esc home.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "p") go("partner");
      else if (k === "e") go("events");
      else if (k === "w") go("work");
      else if (k === "h" || e.key === "Escape") go("home");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    const scroller = getScroller(rootRef.current);
    let last = scroller.scrollTop > 40;
    setScrolled(last);
    const onScroll = () => {
      const next = scroller.scrollTop > 40;
      if (next !== last) {
        last = next;
        setScrolled(next);
      }
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [view]);

  const lightNav = false; // hero is the dark room now; nav stays paper-on-ink
  const lightVars = {
    "--text": "#08130c",
    "--dim": "#3f5246",
    "--faint": "#6b7d70",
    "--border": "rgba(8,19,12,0.18)",
    "--accent": "#0a8a3c",
    "--on-accent": "#eafff0",
    color: "#08130c",
  } as CSSProperties;

  return (
    <div ref={rootRef} className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header
        style={lightNav ? lightVars : undefined}
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${
          menuOpen
            ? "border-b border-[var(--border)] bg-[rgba(5,8,13,0.97)]"
            : lightNav
              ? ""
              : scrolled
                ? "border-b border-[var(--border)] bg-[rgba(5,8,13,0.94)]"
                : ""
        }`}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 pt-safe sm:px-10 lg:px-16">
          <button
            type="button"
            onClick={() => go("home")}
            aria-label="CSEC ASTU: home"
            className="keycap keycap-mod flex items-center gap-3.5 px-3.5 py-2 text-left"
          >
            <Wordmark size="sm" />
            <span className="hidden font-mono text-[10px] uppercase leading-relaxed tracking-[0.18em] text-[var(--dim)] md:block">
              Computer Science
              <br />
              &amp; Engineering Club
            </span>
          </button>

          <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
            {NAV.slice(0, 4).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => go(n.id)}
                aria-current={view === n.id ? "page" : undefined}
                className={`keycap keycap-mod keycap-nav font-mono text-xs uppercase tracking-[0.16em] ${
                  view === n.id ? "text-[var(--accent)]" : "text-[var(--dim)] hover:text-[var(--text)]"
                }`}
              >
                {n.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => go("admin")}
              aria-current={view === "admin" ? "page" : undefined}
              className={`keycap keycap-mod keycap-nav font-mono text-xs uppercase tracking-[0.16em] ${
                view === "admin" ? "text-[var(--accent)]" : "text-[var(--faint)] hover:text-[var(--text)]"
              }`}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => go("partner")}
              className="keycap keycap-enter px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.16em]" data-legend="ENTER"
            >
              Partner with us
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="keycap keycap-mod flex h-11 w-11 flex-col items-center justify-center gap-1.5 lg:hidden"
          >
            <span className={`block h-0.5 w-6 bg-[var(--text)] transition-transform duration-300 ${menuOpen ? "translate-y-2 rotate-45" : ""}`} />
            <span className={`block h-0.5 w-6 bg-[var(--text)] transition-opacity duration-300 ${menuOpen ? "opacity-0" : ""}`} />
            <span className={`block h-0.5 w-6 bg-[var(--accent)] transition-transform duration-300 ${menuOpen ? "-translate-y-2 -rotate-45" : ""}`} />
          </button>
        </div>

        {menuOpen && (
          <nav aria-label="Mobile" className="border-t border-[var(--border)] px-5 pb-6 pt-2 lg:hidden">
            {NAV.map((n, i) => (
              <button
                key={n.id}
                type="button"
                onClick={() => go(n.id)}
                aria-current={view === n.id ? "page" : undefined}
                className="keycap keycap-mod mt-2 flex w-full items-baseline gap-4 px-4 py-4 text-left"
              >
                <span className="font-mono text-[11px] text-[var(--faint)]">{String(i).padStart(2, "0")}</span>
                <span
                  className={`display-tight text-3xl font-black uppercase ${
                    view === n.id ? "text-[var(--accent)]" : ""
                  }`}
                >
                  {n.label}
                </span>
              </button>
            ))}
          </nav>
        )}
      </header>

      <div key={view} className="page-enter">
      {view === "home" && (
        <>
          <Home items={items} go={go} spotlightVisible={spotlightVisible} />
          <Footer go={go} />
        </>
      )}
      {view === "work" && (
        <>
          <Suspense fallback={<PageFallback />}>
            <WorkPage items={items} go={go} />
          </Suspense>
          <Footer go={go} />
        </>
      )}
      {view === "events" && (
        <>
          <Suspense fallback={<PageFallback />}>
            <EventsPage items={items} spotlightVisible={spotlightVisible} />
          </Suspense>
          <Footer go={go} />
        </>
      )}
      {view === "partner" && (
        <>
          <Suspense fallback={<PageFallback />}>
            <PartnerPage />
          </Suspense>
          <Footer go={go} />
        </>
      )}
      {view === "admin" && (
        <>
          <Suspense fallback={<PageFallback />}>
            <AdminPage go={go} />
          </Suspense>
          <Footer go={go} />
        </>
      )}

      </div>

      {site.isPending && view !== "admin" && (
        <p className="fixed bottom-5 right-5 z-40 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--dim)]" role="status">
          Loading content…
        </p>
      )}
      {site.error && (
        <p className="fixed bottom-5 right-5 z-40 border border-red-900 bg-[var(--surface)] px-4 py-3 font-mono text-[11px] text-red-400" role="alert">
          Content couldn&rsquo;t load, reload to retry.
        </p>
      )}
    </div>
  );
}
