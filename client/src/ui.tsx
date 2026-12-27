import { useEffect, useRef, type ReactNode } from "react";
import type { ContentItem, DataSource } from "./api";

export type Item = ContentItem;
export type View = "home" | "work" | "events" | "partner" | "admin";

export const VIEW_PATHS: Record<View, string> = {
  home: "/",
  work: "/work",
  events: "/events",
  partner: "/partner",
  admin: "/admin",
};

export function pathToView(pathname: string): View {
  const clean = pathname.replace(/\/+$/, "").toLowerCase();
  if (clean === "/work") return "work";
  if (clean === "/events") return "events";
  if (clean === "/partner") return "partner";
  if (clean === "/admin") return "admin";
  return "home";
}

export function getScroller(from?: Element | null): HTMLElement {
  let el: Element | null = from?.parentElement ?? document.body;
  while (el && el !== document.documentElement) {
    const oy = getComputedStyle(el).overflowY;
    if (
      (oy === "auto" || oy === "scroll" || oy === "overlay") &&
      el.scrollHeight > el.clientHeight + 4
    ) {
      return el as HTMLElement;
    }
    el = el.parentElement;
  }
  return (document.scrollingElement as HTMLElement) ?? document.documentElement;
}

export const CONTACTS = {
  email: "astu.csec@astu.edu.et",
  linkedin: "https://www.linkedin.com/company/csec-astu",
  telegram: "https://t.me/CSEC_ASTU",
  github: "https://github.com/CSEC-ASTU",
};

export function Wordmark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const cls =
    size === "lg"
      ? "text-[clamp(3rem,10vw,6.5rem)]"
      : size === "sm"
        ? "text-[15px]"
        : "text-xl";
  return (
    <span
      className={`inline-block font-black uppercase leading-[0.84] tracking-[-0.04em] ${cls}`}
      aria-label="CSEC ASTU"
    >
      <span className="block">CSEC</span>
      <span className="block text-[var(--accent)]">ASTU</span>
    </span>
  );
}

export function MonoLabel({ children, accent = false }: { children: ReactNode; accent?: boolean }) {
  return (
    <p
      className={`font-mono text-[11px] font-medium uppercase tracking-[0.2em] ${
        accent ? "text-[var(--accent)]" : "text-[var(--dim)]"
      }`}
    >
      {children}
    </p>
  );
}

export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          el.classList.add("is-in");
          io.disconnect();
        }
      },
      { threshold: 0.1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

export function SampleBadge() {
  return (
    <span className="inline-block rounded border border-[var(--accent-dim)] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
      Sample
    </span>
  );
}

export function ArrowIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <path d="M4 12h15m-6-7 7 7-7 7" strokeLinecap="square" />
    </svg>
  );
}

export function ExternalIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <path d="M7 17 17 7M9 7h8v8" strokeLinecap="square" />
    </svg>
  );
}

export function Marquee() {
  const trackRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        el.style.animationPlayState = entries[0]?.isIntersecting ? "running" : "paused";
      },
      { threshold: 0.02 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const row = Array.from({ length: 4 }, (_, i) => (
    <span key={i} className="flex items-center" aria-hidden={i > 0}>
      <span className="px-6 font-mono text-xs uppercase tracking-[0.26em] text-[var(--dim)]">
        12th Year
      </span>
      <span className="text-[var(--accent)]">/</span>
      <span className="px-6 font-mono text-xs uppercase tracking-[0.26em] text-[var(--text)]">
        140+ Active Engineers
      </span>
      <span className="text-[var(--accent)]">/</span>
      <span className="px-6 font-mono text-xs uppercase tracking-[0.26em] text-[var(--dim)]">
        Host of ETCPC
      </span>
      <span className="text-[var(--accent)]">/</span>
      <span className="px-6 font-mono text-xs uppercase tracking-[0.26em] text-[var(--text)]">
        500+ Alumni
      </span>
      <span className="text-[var(--accent)]">/</span>
    </span>
  ));

  return (
    <div
      className="overflow-hidden border-y border-[var(--border)] bg-[var(--bg-2)] py-4"
      role="img"
      aria-label="12th year, 140+ active engineers, host of ETCPC, 500+ alumni"
    >
      <div ref={trackRef} className="marquee-track">
        <div className="flex">{row}</div>
        <div className="flex" aria-hidden="true">
          {row}
        </div>
      </div>
    </div>
  );
}

const SOURCE_META: Record<DataSource, { label: string; dot: string }> = {
  live: { label: "Live API", dot: "bg-[#3dff7a]" },
  sheets: { label: "Google Sheets Backup", dot: "bg-amber-400" },
  snapshot: { label: "Offline Snapshot", dot: "bg-sky-400" },
};

export function Footer({
  go,
  source = "live",
}: {
  go: (v: View) => void;
  source?: DataSource;
}) {
  const srcInfo = SOURCE_META[source];
  return (
    <footer className="mt-24 border-t border-[var(--border)] bg-[var(--bg)] px-5 pb-10 pt-16 sm:px-10 lg:px-16">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-start justify-between gap-12">
          <div>
            <Wordmark size="lg" />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-[var(--dim)]">
              Computer Science &amp; Engineering Club at Adama Science and Technology University,
              Ethiopia. Training competitive programmers, systems builders, and security engineers
              for 12 years.
            </p>
            <div className="mt-5 inline-flex items-center gap-2.5 rounded-md border border-[var(--border)] bg-[var(--bg-2)] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--dim)]">
              <span className={`h-2 w-2 rounded-full ${srcInfo.dot}`} />
              <span>Data: {srcInfo.label}</span>
            </div>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-12 sm:gap-16">
            <div>
              <MonoLabel>Navigation</MonoLabel>
              <ul className="mt-4 space-y-3">
                {(
                  [
                    ["home", "Overview"],
                    ["work", "Divisions & work"],
                    ["events", "Events & people"],
                    ["partner", "Partner with us"],
                  ] as Array<[View, string]>
                ).map(([v, label]) => (
                  <li key={v}>
                    <button
                      type="button"
                      onClick={() => go(v)}
                      className="text-sm text-[var(--dim)] transition-colors hover:text-[var(--accent)]"
                    >
                      {label}
                    </button>
                  </li>
                ))}
                <li className="pt-2">
                  <button
                    type="button"
                    onClick={() => go("admin")}
                    className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--faint)] transition-colors hover:text-[var(--text)]"
                  >
                    Officer Admin -&gt;
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <MonoLabel>Channels</MonoLabel>
              <ul className="mt-4 space-y-3">
                {[
                  ["LinkedIn", CONTACTS.linkedin],
                  ["Telegram", CONTACTS.telegram],
                  ["GitHub", CONTACTS.github],
                  ["Email", `mailto:${CONTACTS.email}`],
                ].map(([label = "", href = ""]) => (
                  <li key={label}>
                    <a
                      href={href}
                      target={href.startsWith("http") ? "_blank" : undefined}
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm text-[var(--dim)] transition-colors hover:text-[var(--accent)]"
                    >
                      {label}
                      {href.startsWith("http") && <ExternalIcon className="h-3 w-3 opacity-60" />}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        </div>

        <div className="hairline-t mt-14 flex flex-wrap items-center justify-between gap-4 pt-6 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--faint)]">
          <span>
            © {new Date().getFullYear()} CSEC ASTU · Adama, Ethiopia
          </span>
          <span>
            Built by{" "}
            <a
              href={CONTACTS.github}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--dim)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--accent)]"
            >
              CSEC ASTU Development Division
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
