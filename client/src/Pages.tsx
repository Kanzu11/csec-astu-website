import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "./api";
import {
  ALUMNI_SPOTLIGHT,
  CLUB_PHOTOS,
  ETCPC_GALLERY_URL,
  GITHUB_ORG_URL,
  GITHUB_PROJECTS,
  VERIFIED_RECORD,
} from "./photos";

import {
  ArrowIcon,
  CONTACTS,
  ExternalIcon,
  MonoLabel,
  Reveal,
  SampleBadge,
  type Item,
  type View,
} from "./ui";

function PageHead({ index, title, lede }: { index: string; title: string; lede: string }) {
  return (
    <header className="px-5 pb-14 pt-32 sm:px-10 lg:px-16">
      <Reveal>
        <MonoLabel accent>{index}</MonoLabel>
        <h1 className="display-tight mt-4 max-w-4xl text-[clamp(2.6rem,8vw,6rem)] font-black uppercase">
          {title}
        </h1>
        <p className="mt-6 max-w-2xl text-base leading-relaxed text-[var(--dim)] sm:text-lg">{lede}</p>
      </Reveal>
    </header>
  );
}

export function WorkPage({ items, go }: { items: Item[]; go: (v: View) => void }) {
  const divisions = items.filter((i) => i.kind === "division");
  const projects = items.filter((i) => i.kind === "project");
  const achievements = items.filter((i) => i.kind === "achievement");
  const [open, setOpen] = useState<number | null>(divisions[0]?.id ?? null);

  return (
    <main>
      <PageHead
        index="Divisions & work"
        title="Five divisions and shipped systems."
        lede="140+ active members train weekly across five core divisions plus a dedicated Blockchain track, turning coursework into production software and national contest finishes."
      />

      <section aria-label="Divisions" className="px-5 sm:px-10 lg:px-16">
        {divisions.map((d, i) => {
          const isOpen = open === d.id;
          return (
            <Reveal key={d.id} delay={i * 60}>
              <div className="hairline-t">
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : d.id)}
                  aria-expanded={isOpen}
                  aria-label={`${isOpen ? "Collapse" : "Expand"} ${d.title}`}
                  className="group flex w-full items-baseline gap-4 py-5 text-left sm:gap-8"
                >
                  <span className="font-mono text-xs text-[var(--faint)]">{String(i + 1).padStart(2, "0")}</span>
                  <span aria-hidden="true" className="keycap-letter">{d.title.charAt(0)}</span>
                  <span
                    className={`display-tight text-[clamp(1.7rem,5.5vw,3.6rem)] font-black uppercase transition-colors duration-300 ${
                      isOpen ? "text-[var(--accent)]" : "group-hover:text-[var(--accent)]"
                    }`}
                  >
                    {d.title}
                  </span>
                  <span className="ml-auto hidden shrink-0 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--dim)] md:inline">
                    {d.meta}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`keycap-letter shrink-0 transition-transform duration-500 ${
                      isOpen ? "rotate-45" : ""
                    }`}
                  >
                    +
                  </span>
                </button>
                <div
                  className="grid transition-[grid-template-rows] duration-500"
                  style={{ gridTemplateRows: isOpen ? "1fr" : "0fr", transitionTimingFunction: "var(--ease)" }}
                >
                  <div className="overflow-hidden">
                    <div className="grid gap-4 pb-8 pl-9 pr-2 sm:pl-16 md:grid-cols-[1fr_2fr]">
                      <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent)]">{d.subtitle}</p>
                      <p className="max-w-2xl leading-relaxed text-[var(--dim)]">{d.body}</p>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
          );
        })}
      </section>

      <section aria-label="Projects" className="cv-auto px-5 pt-24 sm:px-10 lg:px-16">
        <Reveal>
          <MonoLabel accent>Shipped work</MonoLabel>
          <h2 className="display-tight mt-3 text-[clamp(2rem,6vw,4rem)] font-black uppercase">
            Built here. Used out there.
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-px border border-[var(--border)] bg-[var(--border)] md:grid-cols-2">
          {projects.map((p) => (
            <article key={p.id} className="group bg-[var(--bg-2)] p-7 transition-colors duration-300 hover:bg-[var(--surface)] sm:p-9">
              {p.imageUrl && (
                <img src={p.imageUrl} alt={p.title} className="mb-6 aspect-[16/9] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
              )}
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--accent)]">{p.meta}</p>
              <h3 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{p.title}</h3>
              <p className="mt-1 font-mono text-sm text-[var(--dim)]">{p.subtitle}</p>
              <p className="mt-4 leading-relaxed text-[var(--dim)]">{p.body}</p>
              {p.linkUrl && (
                <a
                  href={p.linkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="keycap keycap-mod mt-6 inline-flex items-center gap-2 px-4 py-2.5 font-mono text-xs uppercase tracking-[0.18em]" data-legend="OPEN"
                >
                  Visit live <ExternalIcon />
                </a>
              )}
            </article>
          ))}
        </div>
      </section>

      <section aria-label="Projects on GitHub" className="cv-auto px-5 pt-16 sm:px-10 lg:px-16">
        <Reveal>
          <MonoLabel accent>On GitHub: github.com/CSEC-ASTU</MonoLabel>
        </Reveal>
        <div className="mt-6 grid gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-2 lg:grid-cols-3">
          {GITHUB_PROJECTS.map((g) => (
            <a
              key={g.name}
              href={GITHUB_ORG_URL}
              target="_blank"
              rel="noreferrer"
              aria-label={`${g.name} on the CSEC ASTU GitHub`}
              className="group bg-[var(--bg-2)] p-6 transition-colors duration-300 hover:bg-[var(--surface)]"
            >
              <p className="flex items-center justify-between font-mono text-sm font-bold tracking-tight">
                {g.name}
                <ExternalIcon />
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{g.body}</p>
            </a>
          ))}
        </div>
      </section>

      <section aria-label="Achievement scoreboard" className="cv-auto px-5 pt-24 sm:px-10 lg:px-16">
        <Reveal>
          <MonoLabel accent>Achievement scoreboard</MonoLabel>
          <h2 className="display-tight mt-3 text-[clamp(2rem,6vw,4rem)] font-black uppercase">The record</h2>
        </Reveal>
        <div className="mt-10">
          {achievements.map((a, i) => (
            <Reveal key={a.id} delay={i * 60}>
              <div className="hairline-t grid gap-2 py-6 md:grid-cols-[auto_1fr_2fr] md:gap-10">
                <span className="font-mono text-xs text-[var(--accent)]">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3 className="text-xl font-extrabold uppercase tracking-tight">{a.title}</h3>
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--dim)]">{a.meta}</p>
                </div>
                <p className="max-w-2xl leading-relaxed text-[var(--dim)]">{a.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <div className="mt-4">
          {VERIFIED_RECORD.map((r, i) => (
            <Reveal key={r.title} delay={i * 60}>
              <div className="hairline-t grid gap-2 py-6 md:grid-cols-[auto_1fr_2fr] md:gap-10">
                <span className="font-mono text-xs text-[var(--accent)]">
                  {String(achievements.length + i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-xl font-extrabold uppercase tracking-tight">{r.title}</h3>
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--dim)]">{r.meta}</p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">
                    Source: {r.source}
                  </p>
                </div>
                <p className="max-w-2xl leading-relaxed text-[var(--dim)]">{r.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal className="pt-14">
          <button
            type="button"
            onClick={() => go("partner")}
            className="keycap keycap-enter inline-flex items-center gap-2 px-7 py-3.5 font-mono text-xs font-bold uppercase tracking-[0.16em]" data-legend="ENTER"
          >
            Partner with this team <ArrowIcon />
          </button>
        </Reveal>
      </section>
    </main>
  );
}

export function EventsPage({ items, spotlightVisible = true }: { items: Item[]; spotlightVisible?: boolean }) {
  const events = items.filter((i) => i.kind === "event");
  const alumni = items.filter((i) => i.kind === "alumni");
  const upcoming = events.filter((e) => !/past/i.test(e.meta));
  const past = events.filter((e) => /past/i.test(e.meta));

  const eventRow = (e: Item) => (
    <article key={e.id} className="hairline-t grid gap-4 py-7 transition-colors duration-300 hover:bg-[var(--bg-2)] md:grid-cols-[220px_1fr] md:gap-10">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent)]">{e.meta}</p>
        {e.location && <p className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--faint)]">{e.location}</p>}
      </div>
      <div className="flex gap-6">
        {e.imageUrl && <img src={e.imageUrl} alt={e.title} className="hidden h-28 w-40 shrink-0 object-cover sm:block" />}
        <div>
          <h3 className="text-2xl font-extrabold tracking-tight">{e.title}</h3>
          <p className="mt-1 font-mono text-xs uppercase tracking-[0.14em] text-[var(--dim)]">{e.subtitle}</p>
          <p className="mt-3 max-w-2xl leading-relaxed text-[var(--dim)]">{e.body}</p>
          {e.linkUrl && (
            <a
              href={e.linkUrl}
              target="_blank"
              rel="noreferrer"
              className="keycap keycap-mod mt-4 inline-flex items-center gap-2 px-4 py-2.5 font-mono text-xs uppercase tracking-[0.18em]" data-legend="OPEN"
            >
              Follow along <ExternalIcon />
            </a>
          )}
        </div>
      </div>
    </article>
  );

  return (
    <main>
      <PageHead
        index="Events & people"
        title="Contests, weekly talks, and alumni."
        lede="From hosting Ethiopia's national ETCPC contest to Sunday Tech Talks and bootcamps, this is how 140+ active members mentor the next class."
      />
      <section aria-label="Upcoming and ongoing events" className="px-5 sm:px-10 lg:px-16">
        <Reveal>
          <MonoLabel accent>Upcoming &amp; ongoing</MonoLabel>
        </Reveal>
        <div className="mt-6">{upcoming.map(eventRow)}</div>
        {upcoming.length === 0 && <p className="py-8 text-[var(--dim)]">Nothing scheduled right now. Check Telegram for the next session.</p>}
      </section>
      {past.length > 0 && (
        <section aria-label="Past events" className="px-5 pt-16 sm:px-10 lg:px-16">
          <Reveal>
            <MonoLabel>Past</MonoLabel>
          </Reveal>
          <div className="mt-6 opacity-80">{past.map(eventRow)}</div>
        </section>
      )}

      <section aria-label="Club photographs" className="cv-auto px-5 pt-24 sm:px-10 lg:px-16">
        <Reveal>
          <MonoLabel accent>Real photographs</MonoLabel>
          <h2 className="display-tight mt-3 max-w-3xl text-[clamp(2rem,6vw,4rem)] font-black uppercase">
            The club, in pictures
          </h2>
        </Reveal>
        <div className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
          {CLUB_PHOTOS.slice(0, 5).map((photo, i) => (
            <Reveal key={photo.id} delay={i * 60} className={i === 0 ? "col-span-2 lg:col-span-1" : ""}>
              <figure
                className="bg-[#f3efe6] p-2.5 pb-4 shadow-[0_18px_44px_rgba(0,0,0,0.45)] transition-transform duration-500 hover:rotate-0"
                style={{ transform: `rotate(${[-1.2, 0.9, -0.6, 1.1, -0.9][i] ?? 0}deg)` }}
              >
                <img
                  src={photo.src}
                  srcSet={`${photo.srcSm} 520w, ${photo.src} 900w`}
                  sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 420px"
                  alt={photo.alt}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[4/3] w-full object-cover"
                />
                <figcaption className="px-1 pt-3 text-center">
                  <p className="font-serif-it text-lg leading-tight text-[#26302a] sm:text-xl">
                    {photo.caption}
                  </p>
                  <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-[#7a8478]">
                    {photo.sourceLabel}
                  </p>
                </figcaption>
              </figure>
            </Reveal>
          ))}
          <Reveal delay={300}>
            <a
              href={ETCPC_GALLERY_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="Open the ETCPC 2026 photo gallery"
              className="keycap keycap-mod flex h-full min-h-40 flex-col items-start justify-between gap-6 p-6 text-left"
              data-legend="OPEN"
            >
              <span className="display-tight text-2xl font-black uppercase leading-none">
                ETCPC 2026 gallery
              </span>
              <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em]">
                Full photo album <ExternalIcon />
              </span>
            </a>
          </Reveal>
        </div>
      </section>

      {spotlightVisible && (
      <section aria-label="Alumni spotlight" className="cv-auto px-5 pt-24 sm:px-10 lg:px-16">
        <Reveal>
          <MonoLabel accent>Alumni spotlight</MonoLabel>
        </Reveal>
        <Reveal delay={80}>
          <article className="hairline-t mt-6 grid gap-8 py-8 md:grid-cols-[280px_1fr] md:gap-12">
            <figure className="-rotate-1 bg-[#f3efe6] p-2.5 pb-4 shadow-[0_18px_44px_rgba(0,0,0,0.45)]">
              <img
                src={CLUB_PHOTOS[ALUMNI_SPOTLIGHT.photoIndex]?.src}
                srcSet={`${CLUB_PHOTOS[ALUMNI_SPOTLIGHT.photoIndex]?.srcSm} 400w, ${CLUB_PHOTOS[ALUMNI_SPOTLIGHT.photoIndex]?.src} 640w`}
                sizes="(max-width: 768px) 70vw, 280px"
                alt={CLUB_PHOTOS[ALUMNI_SPOTLIGHT.photoIndex]?.alt}
                loading="lazy"
                decoding="async"
                className="aspect-[3/4] w-full object-cover object-top"
              />
              <figcaption className="px-1 pt-3 text-center">
                <p className="font-serif-it text-xl leading-tight text-[#26302a]">
                  {ALUMNI_SPOTLIGHT.name}
                </p>
                <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-[#7a8478]">
                  Photo: Seleda team page
                </p>
              </figcaption>
            </figure>
            <div>
              <h2 className="display-tight text-[clamp(2rem,6vw,4rem)] font-black uppercase">
                {ALUMNI_SPOTLIGHT.name}
              </h2>
              <p className="mt-3 font-mono text-xs uppercase leading-relaxed tracking-[0.16em] text-[var(--accent)]">
                {ALUMNI_SPOTLIGHT.role}
              </p>
              <p className="mt-5 max-w-2xl leading-relaxed text-[var(--dim)]">
                {ALUMNI_SPOTLIGHT.body}
              </p>
              <p className="mt-4 max-w-2xl leading-relaxed text-[var(--dim)]">
                {ALUMNI_SPOTLIGHT.teammates}
              </p>
              <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--faint)]">
                Sources: Seleda team page &middot; ETCPC Telegram
              </p>
            </div>
          </article>
        </Reveal>
      </section>
      )}

      <section aria-label="Alumni" className="cv-auto px-5 pt-24 sm:px-10 lg:px-16">
        <Reveal>
          <MonoLabel accent>Our people</MonoLabel>
          <h2 className="display-tight mt-3 max-w-3xl text-[clamp(2rem,6vw,4rem)] font-black uppercase">
            Where they are now
          </h2>
          <p className="mt-5 max-w-2xl leading-relaxed text-[var(--dim)]">
            500+ members over 12 years. Alumni profiles appear here only with each person&rsquo;s
            permission, so these slots are labelled sample until real stories replace them from
            the admin.
          </p>
        </Reveal>
        <div className="mt-10 grid gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-2 lg:grid-cols-3">
          {alumni.map((a) => (
            <article key={a.id} className="bg-[var(--bg-2)] p-7">
              {a.imageUrl ? (
                <img src={a.imageUrl} alt={a.title} className="mb-5 aspect-square w-full object-cover" />
              ) : (
                <div className="mb-5 flex aspect-square w-full items-end border border-dashed border-[var(--border-strong)] p-4">
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--faint)]">
                    Photo, with permission
                  </span>
                </div>
              )}
              <div className="flex items-center gap-3">
                <h3 className="font-extrabold tracking-tight">{a.title}</h3>
                {a.sample && <SampleBadge />}
              </div>
              <p className="mt-1 font-mono text-xs uppercase tracking-[0.14em] text-[var(--accent)]">{a.subtitle}</p>
              <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">{a.body}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

const ROUTES = [
  {
    title: "Internships & jobs",
    body: "Reach 140+ active members and a 500+ alumni pipeline trained in competitive programming, development, security and data. Post a role, run a session, interview on campus.",
  },
  {
    title: "Sponsor a competition",
    body: "Put your name on ETCPC, Ethiopia's ICPC pathway contest, or an internal hackathon. The scoreboard your future hires are already watching.",
  },
  {
    title: "Guest talks & sessions",
    body: "Send engineers to teach. Sunday Tech Talks and division sessions are where members meet the industry before they graduate into it.",
  },
  {
    title: "Bootcamp collaboration",
    body: "Co-build training with the Development division, curriculum, mentors, real projects. Our members ship; your team scouts talent early.",
  },
];

export function PartnerPage() {
  const [form, setForm] = useState({ name: "", company: "", email: "", interest: ROUTES[0]?.title ?? "", message: "" });
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [offlineMailto, setOfflineMailto] = useState<string | null>(null);
  const submit = useMutation({
    mutationFn: () => api.submitInquiry(form),
    onSuccess: () => {
      setSent(true);
      setOfflineMailto(null);
      setError("");
    },
    onError: () => {
      const subject = encodeURIComponent(`[CSEC ASTU Partner] ${form.interest} — ${form.company || form.name}`);
      const body = encodeURIComponent(
        `Name: ${form.name}\nCompany: ${form.company || "N/A"}\nEmail: ${form.email}\nInterest: ${form.interest}\n\n${form.message}`,
      );
      setOfflineMailto(`mailto:${CONTACTS.email}?subject=${subject}&body=${body}`);
      setError("Our live inbox server is sleeping right now, so you can send this directly by email with one click below.");
    },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setError("Tell us your name.");
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return setError("That email doesn't look complete.");
    setError("");
    submit.mutate();
  };

  const inputCls =
    "keywell w-full px-4 py-3 text-[var(--text)] placeholder:text-[var(--faint)]";
  const labelCls = "mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]";

  return (
    <main>
      <PageHead
        index="Partner with us"
        title="Four ways in. One email."
        lede="Companies partner with CSEC ASTU to hire earlier, teach louder, and stand next to Ethiopia's ICPC pathway. Pick a route, or just write."
      />

      <section aria-label="Partnership routes" className="px-5 sm:px-10 lg:px-16">
        <div className="grid gap-px border border-[var(--border)] bg-[var(--border)] md:grid-cols-2">
          {ROUTES.map((r, i) => (
            <Reveal key={r.title} delay={i * 60} className="bg-[var(--bg-2)]">
              <article className={`p-7 transition-colors duration-300 sm:p-9 ${form.interest === r.title ? "bg-[var(--surface)] shadow-[inset_0_0_0_1px_var(--accent-dim)]" : ""}`}>
                <p className="font-mono text-xs text-[var(--accent)]">{String(i + 1).padStart(2, "0")}</p>
                <h2 className="mt-3 text-2xl font-extrabold uppercase tracking-tight">{r.title}</h2>
                <p className="mt-3 leading-relaxed text-[var(--dim)]">{r.body}</p>
                <button
                  type="button"
                  onClick={() => {
                    setForm((f) => ({ ...f, interest: r.title }));
                    document.getElementById("partner-form")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  aria-label={`Start an inquiry about ${r.title}`}
                  className="keycap keycap-mod mt-5 inline-flex items-center gap-2 px-4 py-2.5 font-mono text-xs uppercase tracking-[0.18em]" data-legend="TAB"
                >
                  Start here <ArrowIcon />
                </button>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="grid gap-14 px-5 pt-24 sm:px-10 lg:grid-cols-2 lg:px-16">
        <Reveal>
          <MonoLabel accent>Direct lines</MonoLabel>
          <ul className="mt-6">
            {[
              { label: "Email", value: CONTACTS.email, href: `mailto:${CONTACTS.email}` },
              { label: "LinkedIn", value: "company/csec-astu", href: CONTACTS.linkedin },
              { label: "Telegram", value: "t.me/CSEC_ASTU", href: CONTACTS.telegram },
              { label: "GitHub", value: "github.com/CSEC-ASTU", href: CONTACTS.github },
            ].map((c) => (
              <li key={c.label}>
                <a
                  href={c.href}
                  target={c.href.startsWith("http") ? "_blank" : undefined}
                  rel="noreferrer"
                  className="keycap keycap-mod group my-2.5 flex w-full items-baseline justify-between gap-4 px-5 py-4"
                >
                  <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">{c.label}</span>
                  <span className="font-bold tracking-tight transition-colors group-hover:text-[var(--accent)]">{c.value}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-md leading-relaxed text-[var(--dim)]">
            Adama Science and Technology University, Adama, Ethiopia, under the Department of
            Computer Science &amp; Engineering.
          </p>
        </Reveal>

        <Reveal delay={100}>
          <div id="partner-form" className="scroll-mt-28">
            <MonoLabel accent>Send an inquiry</MonoLabel>
            {sent ? (
              <div className="mt-6 border border-[var(--accent-dim)] bg-[var(--surface)] p-7" role="status">
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent)]">Received ✓</p>
                <p className="mt-3 leading-relaxed text-[var(--dim)]">
                  Thanks, {form.name.split(" ")[0]}. Your inquiry is in the club&rsquo;s admin
                  inbox, expect a reply at {form.email}. For anything urgent, email{" "}
                  {CONTACTS.email} directly.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSent(false);
                    setForm({ name: "", company: "", email: "", interest: ROUTES[0]?.title ?? "", message: "" });
                  }}
                  className="keycap keycap-mod mt-5 inline-flex px-4 py-2.5 font-mono text-xs uppercase tracking-[0.18em]" data-legend="ESC"
                >
                  Send another
                </button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="mt-6 space-y-5" noValidate>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="pf-name" className={labelCls}>Your name *</label>
                    <input id="pf-name" name="name" className={inputCls} value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" autoComplete="name" />
                  </div>
                  <div>
                    <label htmlFor="pf-company" className={labelCls}>Company</label>
                    <input id="pf-company" name="company" className={inputCls} value={form.company}
                      onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Company / organisation" autoComplete="organization" />
                  </div>
                </div>
                <div>
                  <label htmlFor="pf-email" className={labelCls}>Work email *</label>
                  <input id="pf-email" name="email" className={inputCls} value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@company.com" autoComplete="email" />
                </div>
                <div>
                  <label htmlFor="pf-interest" className={labelCls}>I&rsquo;m interested in</label>
                  <select id="pf-interest" className={inputCls} value={form.interest}
                    onChange={(e) => setForm({ ...form, interest: e.target.value })}>
                    {ROUTES.map((r) => (
                      <option key={r.title} value={r.title}>{r.title}</option>
                    ))}
                    <option value="Something else">Something else</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="pf-message" className={labelCls}>Message</label>
                  <textarea id="pf-message" name="message" className={`${inputCls} min-h-28`} value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="What are you thinking? Roles, dates, ideas, anything helps." />
                </div>
                {error && (
                  <div role="alert" className="space-y-3 border border-amber-500/40 bg-[var(--surface)] p-4">
                    <p className="font-mono text-xs text-amber-300">{error}</p>
                    {offlineMailto && (
                      <a
                        href={offlineMailto}
                        className="keycap keycap-enter inline-flex items-center gap-2 px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.16em]"
                        data-legend="MAIL"
                      >
                        Open pre-filled email <ArrowIcon />
                      </a>
                    )}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={submit.isPending}
                  className="keycap keycap-enter inline-flex items-center gap-2 px-8 py-4 font-mono text-xs font-bold uppercase tracking-[0.16em] disabled:opacity-50" data-legend="SEND"
                >
                  {submit.isPending ? "Sending…" : "Send inquiry"} <ArrowIcon />
                </button>
              </form>
            )}
          </div>
        </Reveal>
      </section>
    </main>
  );
}

