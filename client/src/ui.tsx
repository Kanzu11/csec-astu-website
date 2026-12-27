import { useEffect, useRef, type ReactNode } from "react";
import type { ContentItem } from "./api";

export type Item = ContentItem;
export type View = "home" | "work" | "events" | "partner" | "admin";

/**
 * The shell iframe scrolls an inner ancestor, not the window, which one
 * varies by host. Walk up from `from` and return the first ancestor that
 * actually scrolls; fall back to the document scrolling element.
 */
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

export function isDocScroller(el: HTMLElement): boolean {
  return (
    el === document.documentElement ||
    el === document.body ||
    el === document.scrollingElement
  );
}

export function getScrollEventTarget(scroller: HTMLElement): EventTarget {
  return isDocScroller(scroller) ? window : scroller;
}

export function getScrollTop(scroller: HTMLElement): number {
  return isDocScroller(scroller) ? window.scrollY : scroller.scrollTop;
}

export function getViewportHeight(scroller: HTMLElement): number {
  return isDocScroller(scroller) ? window.innerHeight : scroller.clientHeight;
}

export function scrollToTop(
  scroller: HTMLElement,
  top: number,
  behavior: ScrollBehavior,
): void {
  if (isDocScroller(scroller)) window.scrollTo({ top, behavior });
  else scroller.scrollTo({ top, behavior });
}

export const CONTACTS = {
  email: "astu.csec@astu.edu.et",
  linkedin: "https://www.linkedin.com/company/csec-astu",
  telegram: "https://t.me/CSEC_ASTU",
  github: "https://github.com/CSEC-ASTU",
};

/** Recreated geometric wordmark: stacked CSEC / ASTU, monoline-tight. */
export function Wordmark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const cls =
    size === "lg"
      ? "text-[clamp(3.5rem,12vw,8rem)]"
      : size === "sm"
        ? "text-[15px]"
        : "text-xl";
  return (
    <span
      className={`inline-block font-black uppercase leading-[0.82] tracking-[-0.04em] ${cls}`}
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
      className={`font-mono text-[11px] font-medium uppercase tracking-[0.22em] ${
        accent ? "text-[var(--accent)]" : "text-[var(--dim)]"
      }`}
    >
      {children}
    </p>
  );
}

/** Scroll-reveal wrapper for the non-pinned pages. */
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
      { threshold: 0.12 },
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
    <span className="inline-block border border-[var(--accent-dim)] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--accent)]">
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

/** Velocity of the club in one strip: THINK, CREATE, SOLVE, on loop. */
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
  const row = Array.from({ length: 6 }, (_, i) => (
    <span key={i} className="flex items-center" aria-hidden={i > 0}>
      <span className="display-tight px-6 text-[clamp(2rem,6vw,4.5rem)] font-black uppercase">
        Think
      </span>
      <span className="text-[var(--accent)]">●</span>
      <span className="display-tight px-6 text-[clamp(2rem,6vw,4.5rem)] font-black uppercase text-[var(--accent)]">
        Create
      </span>
      <span className="text-[var(--accent)]">●</span>
      <span className="display-tight px-6 text-[clamp(2rem,6vw,4.5rem)] font-black uppercase">
        Solve
      </span>
      <span className="text-[var(--accent)]">●</span>
    </span>
  ));
  return (
    <div
      className="overflow-hidden border-y border-[var(--border)] py-5"
      role="img"
      aria-label="Think, create, solve"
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

export function ExternalIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <path d="M7 17 17 7M9 7h8v8" strokeLinecap="square" />
    </svg>
  );
}

/** Site footer, lives in ui (initial bundle) so Pages/Admin can be
 *  lazy chunks without the home page pulling them in for the footer. */
export function Footer({ go }: { go: (v: View) => void }) {
  return (
    <footer className="mt-24 border-t border-[var(--border)] px-5 pb-10 pt-16 sm:px-10 lg:px-16">
      <div className="flex flex-wrap items-start justify-between gap-10">
        <div>
          <Wordmark size="lg" />
          <p className="mt-5 max-w-sm leading-relaxed text-[var(--dim)]">
            Computer Science &amp; Engineering Club at Adama Science and Technology University.
            12th year, 140+ active members, host of ETCPC.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-14">
          <div>
            <MonoLabel>Site</MonoLabel>
            <ul className="mt-4 space-y-2.5">
              {(
                [
                  ["home", "Home"],
                  ["work", "Divisions & work"],
                  ["events", "Events & people"],
                  ["partner", "Partner with us"],
                ] as Array<[View, string]>
              ).map(([v, label]) => (
                <li key={v}>
                  <button
                    type="button"
                    onClick={() => go(v)}
                    className="link-underline min-h-0 py-0.5 font-mono text-xs uppercase tracking-[0.15em] text-[var(--dim)] hover:text-[var(--accent)]"
                  >
                    {label}
                  </button>
                </li>
              ))}
              <li className="pt-2">
                <button
                  type="button"
                  onClick={() => go("admin")}
                  className="min-h-0 py-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--faint)] transition-colors hover:text-[var(--text)]"
                >
                  Officer admin &rarr;
                </button>
              </li>
            </ul>
          </div>
          <div>
            <MonoLabel>Elsewhere</MonoLabel>
            <ul className="mt-4 space-y-2.5">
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
                    className="link-underline font-mono text-xs uppercase tracking-[0.15em] text-[var(--dim)] hover:text-[var(--accent)]"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </div>
      <div className="hairline-t mt-14 flex flex-wrap items-center justify-between gap-3 pt-6 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--faint)]">
        <span>
          &copy; CSEC ASTU, Adama, Ethiopia &middot; Built by CSEC ASTU Development Division
        </span>
        <span>
          Think &middot; Create &middot; Solve <span className="text-[var(--accent)]">&bull;</span> csec-astu.org
        </span>
      </div>
    </footer>
  );
}
