import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { Home } from "./Home";
import {
  Footer,
  VIEW_PATHS,
  Wordmark,
  getScroller,
  pathToView,
  type View,
} from "./ui";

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
    <div className="flex min-h-[60dvh] items-center px-5 pt-28 sm:px-10 lg:px-16" role="status">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--dim)]">
        Loading view…
      </p>
    </div>
  );
}

const PRIMARY_NAV: Array<{ id: View; label: string; keyHint: string }> = [
  { id: "home", label: "Overview", keyHint: "H" },
  { id: "work", label: "Divisions & Work", keyHint: "W" },
  { id: "events", label: "Events & People", keyHint: "E" },
];

function getInitialView(): View {
  if (typeof window === "undefined") return "home";
  const params = new URLSearchParams(window.location.search);
  const qv = params.get("view");
  if (qv === "work" || qv === "events" || qv === "partner" || qv === "admin") {
    return qv;
  }
  return pathToView(window.location.pathname);
}

export function App() {
  const [view, setView] = useState<View>(getInitialView);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const site = useQuery({
    queryKey: ["site"],
    queryFn: () => api.getSite(),
  });
  const items = site.data?.items ?? [];
  const spotlightVisible = site.data?.spotlightVisible ?? true;
  const dataSource = site.data?.source ?? "live";

  const go = useCallback((v: View) => {
    setView(v);
    setMenuOpen(false);
    const targetPath = VIEW_PATHS[v];
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ view: v }, "", targetPath + window.location.search);
    }
    getScroller(rootRef.current).scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  // Support browser back/forward buttons
  useEffect(() => {
    const onPop = () => {
      setView(pathToView(window.location.pathname));
      setMenuOpen(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Keyboard shortcuts (fixed deps so listeners never churn per render)
  useEffect(() => {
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
      const k = e.key.toLowerCase();
      if (k === "p") go("partner");
      else if (k === "e") go("events");
      else if (k === "w") go("work");
      else if (k === "h") go("home");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  // Subtle header surface on scroll
  useEffect(() => {
    const scroller = getScroller(rootRef.current);
    const onScroll = () => {
      setScrolled(scroller.scrollTop > 32);
    };
    onScroll();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [view]);

  return (
    <div ref={rootRef} className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          menuOpen || scrolled
            ? "nav-glass"
            : "border-b border-transparent bg-gradient-to-b from-[rgba(7,10,15,0.72)] to-transparent"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 pt-safe sm:px-10 lg:px-12">
          <button
            type="button"
            onClick={() => go("home")}
            aria-label="CSEC ASTU home"
            className="flex items-center gap-3.5 text-left transition-opacity hover:opacity-90"
          >
            <Wordmark size="sm" />
            <span className="hidden border-l border-[var(--border-strong)] pl-3.5 font-mono text-[10px] uppercase leading-snug tracking-[0.16em] text-[var(--dim)] md:block">
              Computer Science
              <br />
              &amp; Engineering Club
            </span>
          </button>

          <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
            {PRIMARY_NAV.map((n) => {
              const active = view === n.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => go(n.id)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.12em] transition-colors ${
                    active
                      ? "text-[var(--accent)]"
                      : "text-[var(--dim)] hover:text-[var(--text)]"
                  }`}
                >
                  <span>{n.label}</span>
                  <kbd className="kbd-chip">{n.keyHint}</kbd>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => go("partner")}
              className="keycap-cta"
            >
              <span>Partner with us</span>
              <span aria-hidden="true">↵</span>
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[rgba(12,17,24,0.8)] lg:hidden"
          >
            <span
              className={`block h-0.5 w-5 bg-[var(--text)] transition-transform duration-200 ${
                menuOpen ? "translate-y-2 rotate-45" : ""
              }`}
            />
            <span
              className={`block h-0.5 w-5 bg-[var(--text)] transition-opacity duration-200 ${
                menuOpen ? "opacity-0" : ""
              }`}
            />
            <span
              className={`block h-0.5 w-5 bg-[var(--accent)] transition-transform duration-200 ${
                menuOpen ? "-translate-y-2 -rotate-45" : ""
              }`}
            />
          </button>
        </div>

        {menuOpen && (
          <nav
            aria-label="Mobile"
            className="border-t border-[var(--border)] bg-[var(--bg)] px-5 pb-6 pt-3 lg:hidden"
          >
            {[
              ...PRIMARY_NAV,
              { id: "partner" as View, label: "Partner with us", keyHint: "P" },
            ].map((n, i) => (
              <button
                key={n.id}
                type="button"
                onClick={() => go(n.id)}
                aria-current={view === n.id ? "page" : undefined}
                className="hairline-b flex w-full items-baseline gap-4 py-4 text-left"
              >
                <span className="font-mono text-[11px] text-[var(--faint)]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span
                  className={`text-xl font-bold uppercase tracking-tight ${
                    view === n.id ? "text-[var(--accent)]" : "text-[var(--text)]"
                  }`}
                >
                  {n.label}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => go("admin")}
              className="mt-4 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--faint)]"
            >
              Officer Admin -&gt;
            </button>
          </nav>
        )}
      </header>

      {/* Keep Home mounted so switching routes pauses the 3D scene without destroying WebGL context */}
      <div className={view === "home" ? "block" : "hidden"} aria-hidden={view !== "home"}>
        <Home
          items={items}
          go={go}
          isActive={view === "home"}
          spotlightVisible={spotlightVisible}
        />
        <Footer go={go} source={dataSource} />
      </div>

      {view !== "home" && (
        <div key={view} className="page-enter">
          <Suspense fallback={<PageFallback />}>
            {view === "work" && <WorkPage items={items} go={go} />}
            {view === "events" && (
              <EventsPage items={items} spotlightVisible={spotlightVisible} />
            )}
            {view === "partner" && <PartnerPage />}
            {view === "admin" && <AdminPage go={go} dataSource={dataSource} />}
          </Suspense>
          <Footer go={go} source={dataSource} />
        </div>
      )}

      {dataSource !== "live" && view !== "admin" && (
        <div
          className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-md border border-amber-500/30 bg-[rgba(12,17,24,0.92)] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-amber-300 backdrop-blur"
          role="status"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          <span>
            {dataSource === "sheets"
              ? "Serving from Google Sheets backup"
              : "Serving from offline snapshot"}
          </span>
        </div>
      )}
    </div>
  );
}
