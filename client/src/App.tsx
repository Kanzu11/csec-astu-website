import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { Home } from "./Home";
import { isSoundEnabled, playKeyThock, subscribeSound, toggleSound } from "./sound";
import {
  Footer,
  getScroller,
  scrollToTop,
  Wordmark,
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
    <p
      className="px-5 pb-24 pt-36 font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--dim)] sm:px-10"
      role="status"
    >
      Loading…
    </p>
  );
}

const VIEW_PATHS: Record<View, string> = {
  home: "/",
  work: "/work",
  events: "/events",
  partner: "/partner",
  admin: "/admin",
};

function viewFromPath(pathname: string): View {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/work") return "work";
  if (clean === "/events") return "events";
  if (clean === "/partner") return "partner";
  if (clean === "/admin") return "admin";
  return "home";
}

const PUBLIC_NAV: Array<{ id: View; label: string; keyHint: string }> = [
  { id: "home", label: "Home", keyHint: "H" },
  { id: "work", label: "Divisions & work", keyHint: "W" },
  { id: "events", label: "Events & people", keyHint: "E" },
  { id: "partner", label: "Partner", keyHint: "P" },
];

export function App() {
  const [view, setView] = useState<View>(() =>
    typeof window !== "undefined" ? viewFromPath(window.location.pathname) : "home",
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => subscribeSound(() => setSoundOn(isSoundEnabled())), []);

  const site = useQuery({
    queryKey: ["site"],
    queryFn: () => api.getSite(),
  });
  const items = site.data?.items ?? [];
  const spotlightVisible = site.data?.spotlightVisible ?? true;

  const go = useCallback((v: View, replace = false) => {
    setView(v);
    setMenuOpen(false);
    const nextPath = VIEW_PATHS[v];
    if (typeof window !== "undefined" && window.location.pathname !== nextPath) {
      const search = window.location.search;
      if (replace) window.history.replaceState({ view: v }, "", `${nextPath}${search}`);
      else window.history.pushState({ view: v }, "", `${nextPath}${search}`);
    }
    scrollToTop(getScroller(rootRef.current), 0, "instant" as ScrollBehavior);
  }, []);

  useEffect(() => {
    const onPop = () => {
      setView(viewFromPath(window.location.pathname));
      setMenuOpen(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Keyboard shortcuts:
  // - Shift+A opens Officer Admin everywhere.
  // - On Home, bare letter keys type live on the 3D mechanical keyboard;
  //   use Shift+P / Shift+E / Shift+W / Shift+H to jump pages directly.
  // - On subpages, bare P / E / W / H / Esc navigate instantly.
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
      if (e.shiftKey && k === "a") {
        playKeyThock({ pitch: 1.05, volume: 0.65 });
        go("admin");
        return;
      }
      if (view === "home") {
        if (!e.shiftKey) return;
        if (k === "p") {
          playKeyThock({ accent: true, volume: 0.72 });
          go("partner");
        } else if (k === "e") {
          playKeyThock({ volume: 0.62 });
          go("events");
        } else if (k === "w") {
          playKeyThock({ volume: 0.62 });
          go("work");
        } else if (k === "h") {
          playKeyThock({ pitch: 0.94, volume: 0.62 });
          go("home");
        }
        return;
      }
      if (k === "p") {
        playKeyThock({ accent: true, volume: 0.72 });
        go("partner");
      } else if (k === "e") {
        playKeyThock({ volume: 0.62 });
        go("events");
      } else if (k === "w") {
        playKeyThock({ volume: 0.62 });
        go("work");
      } else if (k === "h" || e.key === "Escape") {
        playKeyThock({ pitch: 0.94, volume: 0.62 });
        go("home");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, view]);

  return (
    <div ref={rootRef} className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
          menuOpen
            ? "border-b border-[var(--border)] bg-[#05080d]/98"
            : view !== "home"
              ? "border-b border-[var(--border)] bg-[#05080d]/92"
              : "bg-transparent [text-shadow:0_1px_12px_rgba(0,0,0,0.75)]"
        }`}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 pt-safe sm:px-10 lg:px-16">
          <button
            type="button"
            onClick={() => go("home")}
            aria-label="CSEC ASTU: home"
            className="group flex items-center gap-3.5 text-left transition-opacity hover:opacity-90"
          >
            <Wordmark size="sm" />
            <span className="hidden border-l border-[var(--border-strong)] pl-3.5 font-mono text-[10px] uppercase leading-relaxed tracking-[0.18em] text-[var(--dim)] md:block">
              Computer Science
              <br />
              &amp; Engineering Club
            </span>
          </button>

          <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
            {PUBLIC_NAV.map((n) => {
              const active = view === n.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => go(n.id)}
                  aria-current={active ? "page" : undefined}
                  className={`group flex items-center gap-2 py-1 font-mono text-xs uppercase tracking-[0.16em] transition-colors ${
                    active ? "text-[var(--accent)]" : "text-[var(--dim)] hover:text-[var(--text)]"
                  }`}
                >
                  <span>{n.label}</span>
                  <span className="rounded border border-[var(--border-strong)] px-1 py-0.5 text-[9px] text-[var(--faint)] transition-colors group-hover:border-[var(--accent-dim)] group-hover:text-[var(--dim)]">
                    {n.keyHint}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => toggleSound()}
              aria-pressed={soundOn}
              aria-label={soundOn ? "Mute tactile audio" : "Enable tactile audio"}
              className={`inline-flex min-h-0 items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] transition-colors ${
                soundOn
                  ? "border-[var(--accent)] bg-[#05080d]/60 text-[var(--accent)]"
                  : "border-[var(--border-strong)] bg-[#05080d]/45 text-[var(--dim)] hover:border-[var(--accent-dim)] hover:text-[var(--text)]"
              }`}
            >
              <span aria-hidden="true" className="inline-flex h-3 items-end gap-[2px]">
                <span className={`eq-bar ${soundOn ? "is-on" : ""}`} style={{ "--d": "0s" } as React.CSSProperties} />
                <span className={`eq-bar ${soundOn ? "is-on" : ""}`} style={{ "--d": "0.18s" } as React.CSSProperties} />
                <span className={`eq-bar ${soundOn ? "is-on" : ""}`} style={{ "--d": "0.34s" } as React.CSSProperties} />
              </span>
              <span>{soundOn ? "Sound on" : "Sound"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playKeyThock({ accent: true, volume: 0.75 });
                go("partner");
              }}
              className="keycap keycap-enter px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.16em]"
              data-legend="ENTER"
            >
              Partner with us
            </button>
          </nav>

          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => toggleSound()}
              aria-pressed={soundOn}
              aria-label={soundOn ? "Mute tactile audio" : "Enable tactile audio"}
              className={`inline-flex h-11 min-h-0 items-center gap-1.5 rounded-full border px-3 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors ${
                soundOn
                  ? "border-[var(--accent)] bg-[#05080d]/65 text-[var(--accent)]"
                  : "border-[var(--border-strong)] bg-[#05080d]/50 text-[var(--dim)]"
              }`}
            >
              <span aria-hidden="true" className="inline-flex h-3 items-end gap-[2px]">
                <span className={`eq-bar ${soundOn ? "is-on" : ""}`} style={{ "--d": "0s" } as React.CSSProperties} />
                <span className={`eq-bar ${soundOn ? "is-on" : ""}`} style={{ "--d": "0.18s" } as React.CSSProperties} />
                <span className={`eq-bar ${soundOn ? "is-on" : ""}`} style={{ "--d": "0.34s" } as React.CSSProperties} />
              </span>
              <span className="sr-only sm:not-sr-only">{soundOn ? "On" : "Sound"}</span>
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              className="flex h-11 w-11 flex-col items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)]/80"
            >
              <span
                className={`block h-0.5 w-5 bg-[var(--text)] transition-transform duration-300 ${
                  menuOpen ? "translate-y-2 rotate-45" : ""
                }`}
              />
              <span
                className={`block h-0.5 w-5 bg-[var(--text)] transition-opacity duration-300 ${
                  menuOpen ? "opacity-0" : ""
                }`}
              />
              <span
                className={`block h-0.5 w-5 bg-[var(--accent)] transition-transform duration-300 ${
                  menuOpen ? "-translate-y-2 -rotate-45" : ""
                }`}
              />
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav aria-label="Mobile" className="border-t border-[var(--border)] px-5 pb-6 pt-3 lg:hidden">
            {PUBLIC_NAV.map((n, i) => (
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

      {/* Keep Home mounted so the 3D studio smoothly dollies behind /work, /events, and /partner. */}
      <div className={view === "admin" ? "hidden" : "block"} aria-hidden={view !== "home"}>
        <Home
          items={items}
          go={go}
          spotlightVisible={spotlightVisible}
          view={view}
        />
        {view === "home" && <Footer go={go} />}
      </div>

      {view !== "home" && (
        <div key={view} className="page-enter relative z-10">
          {view === "work" && (
            <Suspense fallback={<PageFallback />}>
              <WorkPage items={items} go={go} />
            </Suspense>
          )}
          {view === "events" && (
            <Suspense fallback={<PageFallback />}>
              <EventsPage items={items} spotlightVisible={spotlightVisible} />
            </Suspense>
          )}
          {view === "partner" && (
            <Suspense fallback={<PageFallback />}>
              <PartnerPage />
            </Suspense>
          )}
          {view === "admin" && (
            <Suspense fallback={<PageFallback />}>
              <AdminPage go={go} />
            </Suspense>
          )}
          <Footer go={go} />
        </div>
      )}
    </div>
  );
}
