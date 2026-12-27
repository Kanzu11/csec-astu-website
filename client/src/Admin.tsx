import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ContentItem } from "./api";

import { MonoLabel, Reveal, SampleBadge, type View } from "./ui";

type AdminItem = ContentItem;
type Kind = AdminItem["kind"];

const KINDS: Array<{ id: Kind; label: string; hint: string }> = [
  { id: "event", label: "Events", hint: "Title, date label, place, photo. Shows on Events & people." },
  { id: "division", label: "Divisions", hint: "The five divisions + blockchain team." },
  { id: "project", label: "Projects", hint: "Real shipped work with live links." },
  { id: "alumni", label: "Alumni", hint: "Only with permission. Mark sample until real." },
  { id: "achievement", label: "Record", hint: "Scoreboard rows: ETCPC, ICPC, milestones." },
];

interface Draft {
  id?: number;
  kind: Kind;
  title: string;
  subtitle: string;
  body: string;
  meta: string;
  location: string;
  linkUrl: string;
  sample: boolean;
  status: "draft" | "published";
}

const emptyDraft = (kind: Kind): Draft => ({
  kind,
  title: "",
  subtitle: "",
  body: "",
  meta: kind === "event" ? "" : "",
  location: "",
  linkUrl: "",
  sample: kind === "alumni",
  status: "draft",
});

export function AdminPage({ go }: { go: (v: View) => void }) {
  const [tab, setTab] = useState<"content" | "inquiries" | "notes">("content");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const queryClient = useQueryClient();

  const probe = useQuery({
    queryKey: ["admin-items"],
    queryFn: () => api.adminList(),
    retry: false,
  });

  const loginMut = useMutation({
    mutationFn: () => api.login(password),
    onSuccess: () => {
      setPassword("");
      setLoginError("");
      void queryClient.invalidateQueries({ queryKey: ["admin-items"] });
    },
    onError: (err) => setLoginError(err instanceof Error ? err.message : "Sign-in failed."),
  });

  if (probe.isPending) {
    return (
      <main className="flex min-h-[100dvh] items-center px-5 pb-20 pt-28 sm:px-10 lg:px-16">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--dim)]" role="status">
          Checking access…
        </p>
      </main>
    );
  }

  if (probe.error) {
    return (
      <main className="flex min-h-[100dvh] items-center px-5 pb-20 pt-28 sm:px-10 lg:px-16">
        <div className="w-full max-w-md">
          <Reveal>
            <MonoLabel accent>Admin: approved officers only</MonoLabel>
            <h1 className="display-tight mt-4 text-[clamp(2.4rem,7vw,4.5rem)] font-black uppercase">
              Officers
              <br />
              <span className="text-[var(--accent)]">only.</span>
            </h1>
            <p className="mt-5 leading-relaxed text-[var(--dim)]">
              Enter the club officer password to edit content, upload photos, or read partner
              inquiries.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!password.trim()) return setLoginError("Enter the officer password.");
                loginMut.mutate();
              }}
              className="mt-6 space-y-4"
            >
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Officer password"
                aria-label="Officer password"
                className="keywell w-full px-4 py-3 text-[var(--text)] placeholder:text-[var(--faint)]"
              />
              {loginError && (
                <p role="alert" className="font-mono text-xs text-red-400">
                  {loginError}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={loginMut.isPending}
                  className="keycap keycap-enter px-7 py-4 font-mono text-xs font-bold uppercase tracking-[0.16em]"
                  data-legend="ENTER"
                >
                  {loginMut.isPending ? "Signing in…" : "Sign in"}
                </button>
                <button
                  type="button"
                  onClick={() => go("home")}
                  className="keycap keycap-mod px-6 py-4 font-mono text-xs uppercase tracking-[0.16em]"
                  data-legend="ESC"
                >
                  Back to the site
                </button>
              </div>
            </form>
          </Reveal>
        </div>
      </main>
    );
  }

  return (
    <main className="px-5 pb-10 pt-28 sm:px-10 lg:px-16">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <MonoLabel accent>Admin: signed in as owner</MonoLabel>
          <h1 className="display-tight mt-3 text-[clamp(2.2rem,6vw,4rem)] font-black uppercase">
            Content, in one place.
          </h1>
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Admin sections">
          {(
            [
              ["content", "Content"],
              ["inquiries", "Partner inbox"],
              ["notes", "Build notes"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`keycap px-4 py-2.5 font-mono text-xs uppercase tracking-[0.16em] ${
                tab === id ? "keycap-enter font-bold" : "keycap-mod"
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => go("home")}
            className="keycap keycap-mod px-4 py-2.5 font-mono text-xs uppercase tracking-[0.16em] text-[var(--dim)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text)]"
          >
            View site ↗
          </button>
        </div>
      </div>

      {tab === "content" && <SpotlightToggle />}
      {tab === "content" && <ContentEditor />}
      {tab === "inquiries" && <Inbox />}
      {tab === "notes" && <BuildNotes />}
    </main>
  );
}

function SpotlightToggle() {
  const queryClient = useQueryClient();
  const site = useQuery({ queryKey: ["site"], queryFn: () => api.getSite() });
  const visible = site.data?.spotlightVisible ?? true;
  const toggle = useMutation({
    mutationFn: async (next: boolean) => await api.setSpotlight(next),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["site"] });
    },
  });
  return (
    <section
      aria-label="Alumni spotlight visibility"
      className="hairline-t flex flex-wrap items-center justify-between gap-4 py-5"
    >
      <div className="max-w-xl">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent)]">
          Alumni spotlight, Mukerem Ali
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
          Currently {visible ? "visible" : "hidden"} on Events &amp; people and as the desk
          portrait print. Confirm his permission before go-live; hide instantly here if not
          confirmed.
        </p>
        {toggle.isError && (
          <p role="alert" className="mt-2 text-sm text-red-400">
            {toggle.error.message}
          </p>
        )}
      </div>
      <button
        type="button"
        disabled={toggle.isPending || site.isPending}
        onClick={() => toggle.mutate(!visible)}
        aria-pressed={visible}
        aria-label={`${visible ? "Hide" : "Show"} Mukerem Ali alumni spotlight`}
        className={`keycap px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.16em] ${visible ? "keycap-enter" : "keycap-mod"}`}
        data-legend={visible ? "ON" : "OFF"}
      >
        {visible ? "Spotlight on" : "Spotlight off"}
      </button>
    </section>
  );
}

function ContentEditor() {
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<Kind>("event");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [photo, setPhoto] = useState<{ base64: string; mime: string; preview: string } | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const list = useQuery({
    queryKey: ["admin-items"],
    queryFn: () => api.adminList(),
  });
  const items = useMemo(
    () => (list.data?.items ?? []).filter((i) => i.kind === kind),
    [list.data, kind],
  );

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-items"] });
    queryClient.invalidateQueries({ queryKey: ["site"] });
  };
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : "Something failed. Try again.");

  const save = useMutation({
    mutationFn: (d: Draft) =>
      api.saveItem({
        id: d.id,
        kind: d.kind,
        title: d.title,
        subtitle: d.subtitle,
        body: d.body,
        meta: d.meta,
        location: d.location,
        linkUrl: d.linkUrl,
        sample: d.sample,
        status: d.status,
        imageBase64: photo?.base64,
        imageMime: photo?.mime,
      }),
    onSuccess: (_r, d) => {
      setNotice(
        d.status === "published"
          ? `“${d.title}” is live on the public site.`
          : `“${d.title}” saved as a draft, only you can see it.`,
      );
      setError("");
      setDraft(null);
      setPhoto(null);
      invalidate();
    },
    onError: fail,
  });

  const stateMut = useMutation({
    mutationFn: (args: { id: number; visible?: boolean; status?: "draft" | "published" }) =>
      api.setItemState({ ...args }),
    onSuccess: invalidate,
    onError: fail,
  });
  const moveMut = useMutation({
    mutationFn: (args: { id: number; direction: "up" | "down" }) =>
      api.moveItem({ ...args }),
    onSuccess: invalidate,
    onError: fail,
  });
  const deleteMut = useMutation({
    mutationFn: (id: number) => api.deleteItem(id),
    onSuccess: () => {
      setConfirmDelete(null);
      setNotice("Deleted.");
      invalidate();
    },
    onError: fail,
  });

  const startEdit = (item: AdminItem) => {
    setDraft({
      id: item.id,
      kind: item.kind,
      title: item.title,
      subtitle: item.subtitle,
      body: item.body,
      meta: item.meta,
      location: item.location,
      linkUrl: item.linkUrl,
      sample: item.sample,
      status: item.status,
    });
    setPhoto(null);
    setNotice("");
    setError("");
    document.getElementById("editor-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const onPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
      setError("That photo type isn't supported, use JPG, PNG, WebP or GIF.");
      return;
    }
    if (file.size > 5_500_000) {
      setError("That photo is over 5 MB. Pick a smaller one so the site stays fast.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const base64 = result.split(",")[1] ?? "";
      setPhoto({ base64, mime: file.type, preview: URL.createObjectURL(file) });
      setError("");
    };
    reader.readAsDataURL(file);
  };

  const submitDraft = (status: "draft" | "published") => {
    if (!draft) return;
    if (!draft.title.trim()) return setError("Give it a title first.");
    save.mutate({ ...draft, status });
  };

  const inputCls =
    "keywell w-full px-3.5 py-2.5 text-[var(--text)] placeholder:text-[var(--faint)]";
  const labelCls = "mb-1.5 block font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--dim)]";
  const smallBtn =
    "keycap keycap-mod keycap-mini px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] disabled:opacity-40";

  return (
    <div className="mt-12">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Content type">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="tab"
            aria-selected={kind === k.id}
            onClick={() => {
              setKind(k.id);
              setDraft(null);
            }}
            className={`keycap px-4 py-2.5 font-mono text-xs uppercase tracking-[0.16em] ${
              kind === k.id ? "keycap-enter font-bold" : "keycap-mod"
            }`}
          >
            {k.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setDraft(emptyDraft(kind));
            setPhoto(null);
            setNotice("");
            setError("");
          }}
          className="ml-auto keycap keycap-enter px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.16em]"
        >
          + Add {KINDS.find((k) => k.id === kind)?.label.replace(/s$/, "").toLowerCase()}
        </button>
      </div>
      <p className="mt-3 font-mono text-[11px] text-[var(--faint)]">
        {KINDS.find((k) => k.id === kind)?.hint}
      </p>

      {notice && (
        <p role="status" className="mt-5 border border-[var(--accent-dim)] bg-[var(--surface)] px-4 py-3 font-mono text-xs text-[var(--accent)]">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-5 border border-red-900 bg-[var(--surface)] px-4 py-3 font-mono text-xs text-red-400">
          {error}
        </p>
      )}
      {list.isPending && <p className="mt-8 font-mono text-xs text-[var(--dim)]">Loading content…</p>}
      {list.error && (
        <p role="alert" className="mt-8 font-mono text-xs text-red-400">
          Couldn&rsquo;t load content. Reload and sign in again.
        </p>
      )}

      <div className="mt-6">
        {items.map((item, i) => (
          <div key={item.id} className="hairline-t flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
            {item.imageUrl ? (
              <img src={item.imageUrl} alt="" className="h-12 w-16 shrink-0 object-cover" />
            ) : (
              <span className="flex h-12 w-16 shrink-0 items-center justify-center border border-dashed border-[var(--border-strong)] font-mono text-[9px] uppercase tracking-widest text-[var(--faint)]">
                No photo
              </span>
            )}
            <div className="min-w-0 flex-1 basis-48">
              <p className="flex flex-wrap items-center gap-2 font-bold tracking-tight">
                <span className={item.visible ? "" : "text-[var(--faint)] line-through"}>{item.title}</span>
                {item.sample && <SampleBadge />}
                <span
                  className={`font-mono text-[10px] uppercase tracking-[0.14em] ${
                    item.status === "published" ? "text-[var(--accent)]" : "text-amber-400"
                  }`}
                >
                  {item.status}
                </span>
                {!item.visible && (
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--faint)]">hidden</span>
                )}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--dim)]">
                {[item.meta, item.subtitle].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className={smallBtn} disabled={i === 0} aria-label={`Move ${item.title} up`}
                onClick={() => moveMut.mutate({ id: item.id, direction: "up" })}>↑</button>
              <button type="button" className={smallBtn} disabled={i === items.length - 1} aria-label={`Move ${item.title} down`}
                onClick={() => moveMut.mutate({ id: item.id, direction: "down" })}>↓</button>
              <button type="button" className={smallBtn} aria-label={`${item.visible ? "Hide" : "Show"} ${item.title}`}
                onClick={() => stateMut.mutate({ id: item.id, visible: !item.visible })}>
                {item.visible ? "Hide" : "Show"}
              </button>
              <button type="button" className={smallBtn} aria-label={`${item.status === "published" ? "Unpublish" : "Publish"} ${item.title}`}
                onClick={() => stateMut.mutate({ id: item.id, status: item.status === "published" ? "draft" : "published" })}>
                {item.status === "published" ? "Unpublish" : "Publish"}
              </button>
              <button type="button" className={smallBtn} aria-label={`Edit ${item.title}`} onClick={() => startEdit(item)}>
                Edit
              </button>
              {confirmDelete === item.id ? (
                <button type="button" className={`${smallBtn} !border-red-500 !text-red-400`} aria-label={`Confirm delete ${item.title}`}
                  onClick={() => deleteMut.mutate(item.id)}>
                  Really delete?
                </button>
              ) : (
                <button type="button" className={smallBtn} aria-label={`Delete ${item.title}`}
                  onClick={() => setConfirmDelete(item.id)}>
                  Delete
                </button>
              )}
            </div>
          </div>
        ))}
        {!list.isPending && items.length === 0 && (
          <p className="hairline-t py-10 text-[var(--dim)]">
            Nothing here yet. Use the Add button, it takes under a minute.
          </p>
        )}
      </div>

      {draft && (
        <div id="editor-form" className="mt-12 scroll-mt-28 border border-[var(--border-strong)] bg-[var(--bg-2)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-6 py-4">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent)]">
              {draft.id ? "Editing" : "New"} {KINDS.find((k) => k.id === draft.kind)?.label.replace(/s$/, "").toLowerCase()}
            </p>
            <button type="button" className={smallBtn} onClick={() => setDraft(null)} aria-label="Close editor">
              Close ✕
            </button>
          </div>
          <div className="grid gap-10 p-6 lg:grid-cols-2">
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                submitDraft("published");
              }}
              className="space-y-5"
            >
              <div>
                <label htmlFor="ed-title" className={labelCls}>Title *</label>
                <input id="ed-title" name="title" className={inputCls} value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  placeholder={draft.kind === "event" ? "e.g. Spring Hackathon 2027" : "Title"} />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="ed-meta" className={labelCls}>
                    {draft.kind === "event" ? "Date label" : "Meta label"}
                  </label>
                  <input id="ed-meta" name="meta" className={inputCls} value={draft.meta}
                    onChange={(e) => setDraft({ ...draft, meta: e.target.value })}
                    placeholder={draft.kind === "event" ? "e.g. Mar 14, 2027 · Upcoming" : "Short label"} />
                </div>
                <div>
                  <label htmlFor="ed-location" className={labelCls}>Location</label>
                  <input id="ed-location" name="location" className={inputCls} value={draft.location}
                    onChange={(e) => setDraft({ ...draft, location: e.target.value })} placeholder="e.g. ASTU, Adama" />
                </div>
              </div>
              <div>
                <label htmlFor="ed-subtitle" className={labelCls}>Subtitle</label>
                <input id="ed-subtitle" name="subtitle" className={inputCls} value={draft.subtitle}
                  onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })} placeholder="One-line summary" />
              </div>
              <div>
                <label htmlFor="ed-body" className={labelCls}>Description</label>
                <textarea id="ed-body" name="body" className={`${inputCls} min-h-28`} value={draft.body}
                  onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                  placeholder="Two or three sentences a company visitor will actually read." />
              </div>
              <div>
                <label htmlFor="ed-link" className={labelCls}>Link (optional)</label>
                <input id="ed-link" name="linkUrl" className={inputCls} value={draft.linkUrl}
                  onChange={(e) => setDraft({ ...draft, linkUrl: e.target.value })} placeholder="https://…" />
              </div>
              <div>
                <span className={labelCls}>Photo</span>
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" className={smallBtn} onClick={() => fileRef.current?.click()} aria-label="Upload a photo">
                    {photo ? "Replace photo" : "Upload photo"}
                  </button>
                  {photo && <span className="font-mono text-[11px] text-[var(--accent)]">Photo ready ✓</span>}
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif"
                    className="sr-only" aria-label="Choose a photo file" onChange={onPhoto} />
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-3 text-sm text-[var(--dim)]">
                <input type="checkbox" checked={draft.sample} className="h-4 w-4 accent-[#3dff7a]"
                  onChange={(e) => setDraft({ ...draft, sample: e.target.checked })} />
                Mark as sample content (shows a SAMPLE badge publicly)
              </label>
              <div className="flex flex-wrap gap-3 pt-2">
                <button type="submit" disabled={save.isPending}
                  className="keycap keycap-enter px-6 py-3.5 font-mono text-xs font-bold uppercase tracking-[0.16em] disabled:opacity-50" data-legend="ENTER">
                  {save.isPending ? "Publishing…" : "Publish"}
                </button>
                <button type="button" disabled={save.isPending} onClick={() => submitDraft("draft")}
                  className="keycap keycap-mod px-6 py-3.5 font-mono text-xs uppercase tracking-[0.16em] disabled:opacity-50" data-legend="SAVE">
                  Save as draft
                </button>
              </div>
            </form>

            <div>
              <p className={labelCls}>Live preview: exactly how visitors see it</p>
              <article className="border border-[var(--border)] bg-[var(--bg)] p-7">
                {(photo?.preview || (draft.id && items.find((i) => i.id === draft.id)?.imageUrl)) && (
                  <img
                    src={photo?.preview ?? items.find((i) => i.id === draft.id)?.imageUrl ?? ""}
                    alt="Preview"
                    className="mb-5 aspect-[16/9] w-full object-cover"
                  />
                )}
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent)]">
                  {draft.meta || "Date / label"}
                  {draft.location ? ` · ${draft.location}` : ""}
                </p>
                <h3 className="mt-2 flex flex-wrap items-center gap-3 text-2xl font-extrabold tracking-tight">
                  {draft.title || "Your title here"}
                  {draft.sample && <SampleBadge />}
                </h3>
                {draft.subtitle && (
                  <p className="mt-1 font-mono text-xs uppercase tracking-[0.14em] text-[var(--dim)]">{draft.subtitle}</p>
                )}
                <p className="mt-3 leading-relaxed text-[var(--dim)]">
                  {draft.body || "Your description will appear here as you type."}
                </p>
              </article>
              <p className="mt-4 font-mono text-[11px] leading-relaxed text-[var(--faint)]">
                Drafts and hidden items never reach the public site. Publish when the preview
                looks right, that&rsquo;s the whole workflow.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Inbox() {
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: ["inquiries"],
    queryFn: () => api.listInquiries(),
  });
  const del = useMutation({
    mutationFn: (id: number) => api.deleteInquiry(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["inquiries"] }),
  });
  const inquiries = list.data?.inquiries ?? [];

  return (
    <div className="mt-12">
      <p className="max-w-2xl leading-relaxed text-[var(--dim)]">
        Every partner inquiry from the public page lands here. Reply from the club email.
        Speed is the whole pitch.
      </p>
      {list.isPending && <p className="mt-8 font-mono text-xs text-[var(--dim)]">Loading inbox…</p>}
      {!list.isPending && inquiries.length === 0 && (
        <div className="mt-8 border border-dashed border-[var(--border-strong)] p-10 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--dim)]">Inbox zero</p>
          <p className="mt-3 text-[var(--dim)]">
            No inquiries yet. Send a test from the Partner page to see one arrive.
          </p>
        </div>
      )}
      <div className="mt-6">
        {inquiries.map((q) => (
          <article key={q.id} className="hairline-t grid gap-3 py-6 md:grid-cols-[240px_1fr_auto] md:gap-10">
            <div>
              <p className="font-bold tracking-tight">{q.name}</p>
              <p className="font-mono text-[11px] text-[var(--dim)]">{q.company || "No company given"}</p>
              <p className="mt-1 font-mono text-[11px] text-[var(--faint)]">
                {new Date(q.createdAt).toLocaleString()}
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent)]">{q.interest}</p>
              <p className="mt-2 max-w-2xl leading-relaxed text-[var(--dim)]">{q.message || "(no message)"}</p>
              <a href={`mailto:${q.email}`} className="keycap keycap-mod keycap-mini mt-3 inline-flex px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em]" data-legend="REPLY">
                Reply to {q.email}
              </a>
            </div>
            <button
              type="button"
              onClick={() => del.mutate(q.id)}
              aria-label={`Delete inquiry from ${q.name}`}
              className="h-fit keycap keycap-mod px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--dim)] transition-colors hover:border-red-500 hover:text-red-400"
            >
              Delete
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

const README = `# CSEC ASTU: csec-astu.org

The website that introduces the Computer Science & Engineering Club at
Adama Science and Technology University to tech companies.

## Run it
1. Install dependencies:  bun install   (or npm install)
2. Start locally:         bun run dev
3. Build for production:  bun run build

## Zero-cost platform plan (mandatory: $0 running cost)
- Primary:  Render free tier runs the app + admin.
- Backup:   Google Sheets mirrors the content table. If Render is
            sleeping or down, the public site reads content from Sheets.
- Last resort: a JSON snapshot shipped with the site, regenerated on
            every publish. The site is never empty, even fully offline
            from both services.
Content is edited in ONE place only (the admin); Sheets and JSON are
read-only mirrors written by the publish step, never edited by hand.

## How it works (explainable architecture)
- One content table (divisions, projects, events, alumni, record) drives
  every public page. The admin edits that single source: add, edit,
  hide, reorder, photo upload, draft -> preview -> publish.
- Public pages only read published + visible rows.
- The home page is THE KEYBOARD WRITES THE SITE: a realistic
  three.js desk (monitor, mechanical keyboard, glass tower,
  polaroid prints) over photographic room plates, chapter to
  chapter (CSEC, ETCPC, BUILD, EVENTS, ASTU + ENTER), keyword
  keycaps pressing in sequence while the camera travels side to
  side and up and down. One experience on every device: no mode
  switch, no scroll-jacking. The engine loads deferred behind the
  opening, which is painted by the HTML itself before any
  JavaScript runs. prefers-reduced-motion respected.
- Realism comes from light, material and photography: PBR
  hardware, generated room plates, and the club's own photos as
  prints and monitor wallpaper. Rendering happens on demand and
  sleeps when you stop, with a capped adaptive pixel ratio.
- Partner inquiries from the public form land in the admin inbox.
- Alumni profiles are permissioned: sample slots ship labelled SAMPLE
  until real people approve their profiles.

## Rules honoured
- Only assets/fonts/code we have the right to use (Archivo + JetBrains
  Mono, open licences; wordmark redrawn as type).
- No secrets or private member data in the repo. Admin actions are
  restricted server-side to approved officers (verified owner).
- AI tools were used; the team can explain every part above.
`;

function BuildNotes() {
  const [layer, setLayer] = useState<0 | 1 | 2>(0);
  const [copied, setCopied] = useState(false);
  const layers = [
    {
      name: "Render: primary",
      state: "Serving live content + admin",
      detail:
        "The app and admin run on Render's free tier. Publishing writes the content table, then mirrors it outward.",
    },
    {
      name: "Google Sheets: backup",
      state: "Render asleep/down → Sheets serves content",
      detail:
        "Every publish mirrors content to a Sheet. If Render is sleeping or down, the public site reads from Sheets and never shows an error.",
    },
    {
      name: "Shipped JSON: last resort",
      state: "Both down → snapshot serves content",
      detail:
        "A JSON snapshot ships with the site itself, regenerated on publish. Worst case, visitors still see the full story, the site is never empty.",
    },
  ] as const;

  return (
    <div className="mt-12 grid gap-14 lg:grid-cols-2">
      <section aria-label="Resilience simulator">
        <MonoLabel accent>Resilience: try switching layers off</MonoLabel>
        <h2 className="display-tight mt-3 text-3xl font-black uppercase">Never empty. Ever.</h2>
        <p className="mt-4 max-w-lg leading-relaxed text-[var(--dim)]">
          Zero running cost is mandatory, so the site is built to survive free tiers sleeping.
          Simulate the failure: content is edited in one place only, and each layer below serves
          the same public pages.
        </p>
        <div className="mt-8 space-y-px border border-[var(--border)] bg-[var(--border)]">
          {layers.map((l, i) => {
            const serving = layer === i;
            const down = i < layer;
            return (
              <button
                key={l.name}
                type="button"
                onClick={() => setLayer(i as 0 | 1 | 2)}
                aria-pressed={serving}
                aria-label={`Simulate serving from ${l.name}`}
                className={`keycap block w-full p-5 text-left ${serving ? "keycap-enter" : "keycap-mod"}`}
              >
                <span className="flex items-center justify-between gap-4">
                  <span className={`font-bold uppercase tracking-tight ${down ? "text-[var(--faint)] line-through" : ""}`}>
                    {l.name}
                  </span>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.16em] ${
                      serving ? "text-[var(--accent)]" : down ? "text-red-400" : "text-[var(--faint)]"
                    }`}
                  >
                    {serving ? "● Serving now" : down ? "✕ Down" : "Standby"}
                  </span>
                </span>
                <span className="mt-2 block text-sm leading-relaxed text-[var(--dim)]">
                  {serving ? l.detail : l.state}
                </span>
              </button>
            );
          })}
        </div>
        <p role="status" className="mt-5 font-mono text-xs text-[var(--accent)]">
          $ status: public site up, served by {layers[layer].name.split(": ")[0]} · $0/month
        </p>

        <div className="mt-12">
          <MonoLabel accent>How to explain this build</MonoLabel>
          <ul className="mt-5 space-y-4 leading-relaxed text-[var(--dim)]">
            <li className="hairline-t pt-4">
              <strong className="text-[var(--text)]">The keyboard writes the site.</strong>{" "}
              Scroll travels the camera around a realistic 3D desk through five rooms;
              keycaps lift and press in sequence spelling CSEC, ETCPC, BUILD, EVENTS,
              ASTU, and each headline assembles from those letters. Chapters are real
              HTML over the scene.
            </li>
            <li className="hairline-t pt-4">
              <strong className="text-[var(--text)]">Realism from light and material.</strong>{" "}
              Photographic room plates behind a PBR desk PC, with the club's own photos
              as prints and monitor wallpaper. No external 3D models.
            </li>
            <li className="hairline-t pt-4">
              <strong className="text-[var(--text)]">One content table drives every page.</strong>{" "}
              Divisions, projects, events, alumni and the record are rows the admin edits:
              add, hide, reorder, draft, preview, publish. No code, no redeploy.
            </li>
            <li className="hairline-t pt-4">
              <strong className="text-[var(--text)]">Fast on a mid-range Android.</strong>{" "}
              Native scroll, the engine loads behind the opening and renders on demand,
              plates load only for the chapter you are near, pixel ratio adapts under
              load, reduced-motion respected.
            </li>
          </ul>
        </div>
      </section>

      <section aria-label="README">
        <div className="flex items-center justify-between gap-4">
          <MonoLabel accent>README: for the submission repo</MonoLabel>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(README).then(
                () => setCopied(true),
                () => setCopied(false),
              );
            }}
            className="keycap keycap-mod px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--dim)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text)]"
          >
            {copied ? "Copied ✓" : "Copy README"}
          </button>
        </div>
        <pre className="mt-5 max-h-[720px] overflow-auto whitespace-pre-wrap border border-[var(--border)] bg-[var(--bg-2)] p-6 font-mono text-xs leading-relaxed text-[var(--dim)]">
          {README}
        </pre>
      </section>
    </div>
  );
}
