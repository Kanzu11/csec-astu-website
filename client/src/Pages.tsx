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
    <header className="mx-auto max-w-7xl px-5 pb-14 pt-32 sm:px-10 lg:px-12">
      <Reveal>
        <MonoLabel accent>{index}</MonoLabel>
        <h1 className="display-tight mt-4 max-w-4xl text-[clamp(2.4rem,7vw,5rem)] font-black uppercase">
          {title}
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--dim)] sm:text-lg">
          {lede}
        </p>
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
        title="Six specialized tracks training weekly."
        lede="Each division teaches fundamentals, builds production tools in public, and prepares members for national and international competitions."
      />

      <section aria-label="Divisions" className="mx-auto max-w-7xl px-5 sm:px-10 lg:px-12">
        {divisions.map((d, i) => {
          const isOpen = open === d.id;
          return (
            <Reveal key={d.id} delay={i * 40}>
              <div className="hairline-t">
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : d.id)}
                  aria-expanded={isOpen}
                  className="group flex w-full items-baseline gap-4 py-5 text-left sm:gap-8"
                >
                  <span className="font-mono text-xs text-[var(--faint)]">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span
                    className={`display-tight text-[clamp(1.6rem,4.5vw,3rem)] font-black uppercase transition-colors ${
                      isOpen ? "text-[var(--accent)]" : "group-hover:text-[var(--accent)]"
                    }`}
                  >
                    {d.title}
                  </span>
                  <span className="ml-auto hidden shrink-0 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--dim)] md:inline">
                    {d.meta}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`font-mono text-xl text-[var(--dim)] transition-transform duration-300 ${
                      isOpen ? "rotate-45 text-[var(--accent)]" : ""
                    }`}
                  >
                    +
                  </span>
                </button>
                <div
                  className="grid transition-[grid-template-rows] duration-300"
                  style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
                >
                  <div className="overflow-hidden">
                    <div className="grid gap-4 pb-8 pl-9 pr-2 sm:pl-14 md:grid-cols-[1fr_2fr]">
                      <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent)]">
                        {d.subtitle}
                      </p>
                      <p className="max-w-2xl leading-relaxed text-[var(--dim)]">{d.body}</p>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
          );
        })}
      </section>

      <section aria-label="Projects" className="cv-auto mx-auto max-w-7xl px-5 pt-24 sm:px-10 lg:px-12">
        <Reveal>
          <MonoLabel accent>Shipped systems</MonoLabel>
          <h2 className="display-tight mt-3 text-[clamp(2rem,5vw,3.6rem)] font-black uppercase">
            Production software built by ASTU students.
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-px border border-[var(--border)] bg-[var(--border)] md:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <article
              key={p.id}
              className="flex flex-col bg-[var(--bg-2)] p-7 transition-colors hover:bg-[var(--surface)]"
            >
              {p.imageUrl && (
                <img
                  src={p.imageUrl}
                  alt={p.title}
                  loading="lazy"
                  className="mb-5 aspect-[16/9] w-full rounded object-cover"
                />
              )}
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent)]">
                {p.meta}
              </p>
              <h3 className="mt-3 text-2xl font-extrabold tracking-tight">{p.title}</h3>
              <p className="mt-1 font-mono text-xs text-[var(--dim)]">{p.subtitle}</p>
              <p className="mt-4 flex-1 text-sm leading-relaxed text-[var(--dim)]">{p.body}</p>
              {p.linkUrl && (
                <a
                  href={p.linkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-editorial mt-6 w-fit"
                >
                  <span>Visit live</span>
                  <ExternalIcon />
                </a>
              )}
            </article>
          ))}
        </div>
      </section>

      <section aria-label="Projects on GitHub" className="cv-auto mx-auto max-w-7xl px-5 pt-16 sm:px-10 lg:px-12">
        <Reveal>
          <MonoLabel accent>Open source · github.com/CSEC-ASTU</MonoLabel>
        </Reveal>
        <div className="mt-6 grid gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-2 lg:grid-cols-3">
          {GITHUB_PROJECTS.map((g) => (
            <a
              key={g.name}
              href={GITHUB_ORG_URL}
              target="_blank"
              rel="noreferrer"
              className="group bg-[var(--bg-2)] p-6 transition-colors hover:bg-[var(--surface)]"
            >
              <p className="flex items-center justify-between font-mono text-sm font-bold tracking-tight group-hover:text-[var(--accent)]">
                {g.name}
                <ExternalIcon />
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{g.body}</p>
            </a>
          ))}
        </div>
      </section>

      <section aria-label="Achievement scoreboard" className="cv-auto mx-auto max-w-7xl px-5 pt-24 sm:px-10 lg:px-12">
        <Reveal>
          <MonoLabel accent>Verified scoreboard</MonoLabel>
          <h2 className="display-tight mt-3 text-[clamp(2rem,5vw,3.6rem)] font-black uppercase">
            Competition record
          </h2>
        </Reveal>
        <div className="mt-10">
          {achievements.map((a, i) => (
            <Reveal key={a.id} delay={i * 40}>
              <div className="hairline-t grid gap-2 py-6 md:grid-cols-[auto_1fr_2fr] md:gap-10">
                <span className="font-mono text-xs text-[var(--accent)]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-xl font-extrabold uppercase tracking-tight">{a.title}</h3>
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--dim)]">
                    {a.meta}
                  </p>
                </div>
                <p className="max-w-2xl leading-relaxed text-[var(--dim)]">{a.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <div className="mt-4">
          {VERIFIED_RECORD.map((r, i) => (
            <Reveal key={r.title} delay={i * 40}>
              <div className="hairline-t grid gap-2 py-6 md:grid-cols-[auto_1fr_2fr] md:gap-10">
                <span className="font-mono text-xs text-[var(--accent)]">
                  {String(achievements.length + i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-xl font-extrabold uppercase tracking-tight">{r.title}</h3>
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--dim)]">
                    {r.meta}
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--faint)]">
                    Source: {r.source}
                  </p>
                </div>
                <p className="max-w-2xl leading-relaxed text-[var(--dim)]">{r.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal className="pt-12">
          <button type="button" onClick={() => go("partner")} className="keycap-cta">
            <span>Partner with this team</span>
            <ArrowIcon />
          </button>
        </Reveal>
      </section>
    </main>
  );
}

export function EventsPage({
  items,
  spotlightVisible = true,
}: {
  items: Item[];
  spotlightVisible?: boolean;
}) {
  const events = items.filter((i) => i.kind === "event");
  const alumni = items.filter((i) => i.kind === "alumni");
  const upcoming = events.filter((e) => !/past/i.test(e.meta));
  const past = events.filter((e) => /past/i.test(e.meta));

  const eventRow = (e: Item) => (
    <article
      key={e.id}
      className="hairline-t grid gap-4 py-7 transition-colors hover:bg-[var(--bg-2)] md:grid-cols-[220px_1fr] md:gap-10"
    >
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-[var(--accent)]">
          {e.meta}
        </p>
        {e.location && (
          <p className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--faint)]">
            {e.location}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-5 sm:flex-row">
        {e.imageUrl && (
          <img
            src={e.imageUrl}
            alt={e.title}
            loading="lazy"
            className="h-36 w-full shrink-0 rounded object-cover sm:h-28 sm:w-44"
          />
        )}
        <div>
          <h3 className="text-2xl font-extrabold tracking-tight">{e.title}</h3>
          <p className="mt-1 font-mono text-xs uppercase tracking-[0.12em] text-[var(--dim)]">
            {e.subtitle}
          </p>
          <p className="mt-3 max-w-2xl leading-relaxed text-[var(--dim)]">{e.body}</p>
          {e.linkUrl && (
            <a
              href={e.linkUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-editorial mt-4 w-fit"
            >
              <span>Event details</span>
              <ExternalIcon />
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
        title="Contests, weekly technical sessions, and alumni."
        lede="National programming competitions, Sunday Tech Talks, hackathons, and structured bootcamps that connect cohorts across four years."
      />

      <section aria-label="Upcoming and ongoing events" className="mx-auto max-w-7xl px-5 sm:px-10 lg:px-12">
        <Reveal>
          <MonoLabel accent>Upcoming &amp; ongoing</MonoLabel>
        </Reveal>
        <div className="mt-6">{upcoming.map(eventRow)}</div>
        {upcoming.length === 0 && (
          <p className="py-8 text-[var(--dim)]">
            No upcoming sessions listed yet. Check Telegram for the next schedule update.
          </p>
        )}
      </section>

      {past.length > 0 && (
        <section aria-label="Past events" className="mx-auto max-w-7xl px-5 pt-16 sm:px-10 lg:px-12">
          <Reveal>
            <MonoLabel>Past events</MonoLabel>
          </Reveal>
          <div className="mt-6 opacity-85">{past.map(eventRow)}</div>
        </section>
      )}

      <section aria-label="Club photographs" className="cv-auto mx-auto max-w-7xl px-5 pt-24 sm:px-10 lg:px-12">
        <Reveal>
          <MonoLabel accent>Photo archive</MonoLabel>
          <h2 className="display-tight mt-3 max-w-3xl text-[clamp(2rem,5vw,3.6rem)] font-black uppercase">
            Inside ASTU labs &amp; contests.
          </h2>
        </Reveal>
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CLUB_PHOTOS.slice(0, 5).map((photo, i) => (
            <Reveal key={photo.id} delay={i * 40}>
              <figure className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg-2)]">
                <img
                  src={photo.src}
                  srcSet={`${photo.srcSm} 520w, ${photo.src} 900w`}
                  sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 400px"
                  alt={photo.alt}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[4/3] w-full object-cover"
                />
                <figcaption className="p-4">
                  <p className="font-bold tracking-tight text-[var(--text)]">{photo.caption}</p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--faint)]">
                    {photo.sourceLabel}
                  </p>
                </figcaption>
              </figure>
            </Reveal>
          ))}
          <Reveal delay={200}>
            <a
              href={ETCPC_GALLERY_URL}
              target="_blank"
              rel="noreferrer"
              className="flex h-full min-h-48 flex-col items-start justify-between rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-6 transition-colors hover:border-[var(--accent)]"
            >
              <MonoLabel accent>External album</MonoLabel>
              <div>
                <p className="text-2xl font-black uppercase tracking-tight">
                  ETCPC 2026 Gallery
                </p>
                <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.14em] text-[var(--dim)]">
                  Open full photo album <ExternalIcon />
                </p>
              </div>
            </a>
          </Reveal>
        </div>
      </section>

      {spotlightVisible && (
        <section aria-label="Alumni spotlight" className="cv-auto mx-auto max-w-7xl px-5 pt-24 sm:px-10 lg:px-12">
          <Reveal>
            <MonoLabel accent>Alumni spotlight</MonoLabel>
          </Reveal>
          <Reveal delay={60}>
            <article className="hairline-t mt-6 grid gap-8 py-8 md:grid-cols-[260px_1fr] md:gap-12">
              <figure className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg-2)]">
                <img
                  src={CLUB_PHOTOS[ALUMNI_SPOTLIGHT.photoIndex]?.src}
                  alt={CLUB_PHOTOS[ALUMNI_SPOTLIGHT.photoIndex]?.alt}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[3/4] w-full object-cover object-top"
                />
                <figcaption className="p-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--faint)]">
                  Source: Seleda team page
                </figcaption>
              </figure>
              <div>
                <h2 className="display-tight text-[clamp(2rem,5vw,3.6rem)] font-black uppercase">
                  {ALUMNI_SPOTLIGHT.name}
                </h2>
                <p className="mt-3 font-mono text-xs uppercase leading-relaxed tracking-[0.14em] text-[var(--accent)]">
                  {ALUMNI_SPOTLIGHT.role}
                </p>
                <p className="mt-5 max-w-2xl leading-relaxed text-[var(--dim)]">
                  {ALUMNI_SPOTLIGHT.body}
                </p>
                <p className="mt-4 max-w-2xl leading-relaxed text-[var(--dim)]">
                  {ALUMNI_SPOTLIGHT.teammates}
                </p>
              </div>
            </article>
          </Reveal>
        </section>
      )}

      <section aria-label="Alumni directory" className="cv-auto mx-auto max-w-7xl px-5 pt-24 sm:px-10 lg:px-12">
        <Reveal>
          <MonoLabel accent>Our people</MonoLabel>
          <h2 className="display-tight mt-3 max-w-3xl text-[clamp(2rem,5vw,3.6rem)] font-black uppercase">
            Where graduates work today
          </h2>
          <p className="mt-4 max-w-2xl leading-relaxed text-[var(--dim)]">
            Over 500 members have trained at CSEC ASTU across 12 years. Profiles are published
            only with each alumnus&rsquo;s direct consent.
          </p>
        </Reveal>
        <div className="mt-10 grid gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-2 lg:grid-cols-3">
          {alumni.map((a) => (
            <article key={a.id} className="bg-[var(--bg-2)] p-7">
              {a.imageUrl ? (
                <img
                  src={a.imageUrl}
                  alt={a.title}
                  loading="lazy"
                  className="mb-5 aspect-square w-full rounded object-cover"
                />
              ) : (
                <div className="mb-5 flex aspect-[4/3] w-full items-end rounded border border-dashed border-[var(--border-strong)] p-4">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--faint)]">
                    Portrait added with consent
                  </span>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="font-bold tracking-tight">{a.title}</h3>
                {a.sample && <SampleBadge />}
              </div>
              <p className="mt-1 font-mono text-xs uppercase tracking-[0.12em] text-[var(--accent)]">
                {a.subtitle}
              </p>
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
    title: "Internships & hiring",
    body: "Reach 140+ active members and a 500+ alumni network trained in competitive programming, full-stack engineering, cybersecurity, and ML.",
  },
  {
    title: "Sponsor a competition",
    body: "Support ETCPC — Ethiopia's national ICPC pathway contest — or an internal CSEC ASTU hackathon on campus.",
  },
  {
    title: "Guest engineering talks",
    body: "Bring senior engineers to speak at Sunday Tech Talks or run practical division workshops in Adama.",
  },
  {
    title: "Bootcamp collaboration",
    body: "Co-design semester bootcamps, mentor real student teams, and review working projects ahead of graduation.",
  },
];

export function PartnerPage() {
  const [form, setForm] = useState({
    name: "",
    company: "",
    email: "",
    interest: ROUTES[0]?.title ?? "",
    message: "",
  });
  const [error, setError] = useState("");
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = useMutation({
    mutationFn: () => api.submitInquiry(form),
    onSuccess: () => {
      setSent(true);
      setOfflineFallback(false);
      setError("");
    },
    onError: () => {
      setOfflineFallback(true);
      setError("");
    },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setError("Please enter your name.");
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      return setError("Please enter a valid email address.");
    }
    setError("");
    setOfflineFallback(false);
    submit.mutate();
  };

  const mailtoHref = `mailto:${CONTACTS.email}?subject=${encodeURIComponent(
    `[CSEC ASTU Partnership] ${form.interest}${form.company ? ` — ${form.company}` : ""}`,
  )}&body=${encodeURIComponent(
    `Name: ${form.name}\nCompany: ${form.company || "N/A"}\nEmail: ${form.email}\nInterest: ${form.interest}\n\n${form.message}`,
  )}`;

  const labelCls = "mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--dim)]";

  return (
    <main>
      <PageHead
        index="Partner with us"
        title="Hire, sponsor, or teach with CSEC ASTU."
        lede="Select a collaboration track below or write directly to our leadership team in Adama."
      />

      <section aria-label="Partnership tracks" className="mx-auto max-w-7xl px-5 sm:px-10 lg:px-12">
        <div className="grid gap-px border border-[var(--border)] bg-[var(--border)] md:grid-cols-2">
          {ROUTES.map((r, i) => {
            const selected = form.interest === r.title;
            return (
              <Reveal key={r.title} delay={i * 40} className="bg-[var(--bg-2)]">
                <article
                  className={`flex h-full flex-col p-7 transition-colors sm:p-9 ${
                    selected ? "bg-[var(--surface)] shadow-[inset_0_0_0_1px_var(--accent-dim)]" : ""
                  }`}
                >
                  <p className="font-mono text-xs text-[var(--accent)]">
                    {String(i + 1).padStart(2, "0")}
                  </p>
                  <h2 className="mt-3 text-2xl font-extrabold uppercase tracking-tight">
                    {r.title}
                  </h2>
                  <p className="mt-3 flex-1 leading-relaxed text-[var(--dim)]">{r.body}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setForm((f) => ({ ...f, interest: r.title }));
                      document.getElementById("partner-form")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="btn-editorial mt-6 w-fit"
                  >
                    <span>Select track</span>
                    <ArrowIcon />
                  </button>
                </article>
              </Reveal>
            );
          })}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-14 px-5 pt-24 sm:px-10 lg:grid-cols-2 lg:px-12">
        <Reveal>
          <MonoLabel accent>Direct contact</MonoLabel>
          <ul className="mt-6 space-y-3">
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
                  className="group flex items-baseline justify-between gap-4 rounded-lg border border-[var(--border)] bg-[var(--bg-2)] px-5 py-4 transition-colors hover:border-[var(--accent)]"
                >
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--dim)]">
                    {c.label}
                  </span>
                  <span className="font-bold tracking-tight transition-colors group-hover:text-[var(--accent)]">
                    {c.value}
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-md text-sm leading-relaxed text-[var(--dim)]">
            Adama Science and Technology University, Adama, Ethiopia — Department of Computer
            Science &amp; Engineering.
          </p>
        </Reveal>

        <Reveal delay={80}>
          <div id="partner-form" className="scroll-mt-28">
            <MonoLabel accent>Send an inquiry</MonoLabel>

            {sent ? (
              <div
                className="mt-6 rounded-lg border border-[var(--accent-dim)] bg-[var(--surface)] p-7"
                role="status"
              >
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent)]">
                  Inquiry received
                </p>
                <p className="mt-3 leading-relaxed text-[var(--dim)]">
                  Thank you, {form.name.split(" ")[0]}. Your message is now in the CSEC ASTU
                  officer inbox. We will reply to {form.email}.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSent(false);
                    setForm({
                      name: "",
                      company: "",
                      email: "",
                      interest: ROUTES[0]?.title ?? "",
                      message: "",
                    });
                  }}
                  className="btn-editorial mt-5"
                >
                  Send another
                </button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="mt-6 space-y-5" noValidate>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="pf-name" className={labelCls}>
                      Your name *
                    </label>
                    <input
                      id="pf-name"
                      name="name"
                      maxLength={120}
                      required
                      className="field-input"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Full name"
                      autoComplete="name"
                    />
                  </div>
                  <div>
                    <label htmlFor="pf-company" className={labelCls}>
                      Company
                    </label>
                    <input
                      id="pf-company"
                      name="company"
                      maxLength={160}
                      className="field-input"
                      value={form.company}
                      onChange={(e) => setForm({ ...form, company: e.target.value })}
                      placeholder="Company or organization"
                      autoComplete="organization"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="pf-email" className={labelCls}>
                    Work email *
                  </label>
                  <input
                    id="pf-email"
                    name="email"
                    type="email"
                    maxLength={200}
                    required
                    className="field-input"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="you@company.com"
                    autoComplete="email"
                  />
                </div>
                <div>
                  <label htmlFor="pf-interest" className={labelCls}>
                    Collaboration track
                  </label>
                  <select
                    id="pf-interest"
                    className="field-input"
                    value={form.interest}
                    onChange={(e) => setForm({ ...form, interest: e.target.value })}
                  >
                    {ROUTES.map((r) => (
                      <option key={r.title} value={r.title}>
                        {r.title}
                      </option>
                    ))}
                    <option value="Something else">Something else</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="pf-message" className={labelCls}>
                    Message
                  </label>
                  <textarea
                    id="pf-message"
                    name="message"
                    maxLength={3000}
                    className="field-input min-h-28"
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Share roles, event dates, sponsorship ideas, or workshop topics."
                  />
                </div>

                {error && (
                  <p role="alert" className="font-mono text-xs text-red-400">
                    {error}
                  </p>
                )}

                {offlineFallback && (
                  <div
                    role="status"
                    className="rounded-lg border border-amber-500/40 bg-amber-950/25 p-5"
                  >
                    <p className="font-mono text-xs uppercase tracking-[0.14em] text-amber-300">
                      Backend server currently offline
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
                      Your message is ready to send directly via email without losing anything you
                      typed.
                    </p>
                    <a href={mailtoHref} className="btn-editorial mt-4 w-fit">
                      <span>Open pre-filled email draft</span>
                      <ExternalIcon />
                    </a>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submit.isPending}
                  className="keycap-cta px-8 py-3.5"
                >
                  <span>{submit.isPending ? "Sending…" : "Send inquiry"}</span>
                  <ArrowIcon />
                </button>
              </form>
            )}
          </div>
        </Reveal>
      </section>
    </main>
  );
}
