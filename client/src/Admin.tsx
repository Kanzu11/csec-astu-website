import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  api,
  getSheetsCsvUrl,
  isOfflineSimulated,
  setOfflineSimulated,
  setSheetsCsvUrl,
  type ContentItem,
} from "./api";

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
          <button
            type="button"
            onClick={async () => {
              await api.logout();
              void queryClient.invalidateQueries({ queryKey: ["admin-items"] });
            }}
            className="keycap keycap-mod px-4 py-2.5 font-mono text-xs uppercase tracking-[0.16em] text-[var(--faint)] transition-colors hover:border-red-500/60 hover:text-red-300"
          >
            Sign out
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
    if (file.size > 10_000_000) {
      setError("That photo is over 10 MB. Pick a smaller image.");
      return;
    }

    const fallbackRead = () => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result ?? "");
        const base64 = result.split(",")[1] ?? "";
        setPhoto({ base64, mime: file.type, preview: URL.createObjectURL(file) });
        setError("");
      };
      reader.readAsDataURL(file);
    };

    // GIFs stay untouched to preserve animation; resize/compress others to WebP <= 1280px.
    if (file.type === "image/gif") {
      fallbackRead();
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const maxEdge = 1280;
      const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        fallbackRead();
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL("image/webp", 0.82);
      URL.revokeObjectURL(objectUrl);
      if (dataUrl.startsWith("data:image/webp;base64,")) {
        const base64 = dataUrl.slice("data:image/webp;base64,".length);
        setPhoto({ base64, mime: "image/webp", preview: dataUrl });
        setError("");
      } else {
        fallbackRead();
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      fallbackRead();
    };
    img.src = objectUrl;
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

Public website + Officer Admin for the Computer Science & Engineering Club
at Adama Science and Technology University.

## Run it (Node 22+)
1. Install dependencies:  npm install
2. Start locally:         npm run dev
3. Typecheck:             npm run typecheck
4. Build for production:  npm run build
5. Start production:      npm start

## Zero-cost 3-tier resilience ($0/month)
- Layer 1 (Primary):     Render free tier runs the Node API + SQLite + Admin.
- Layer 2 (Backup):      Google Sheets public CSV feed if Render is asleep/down.
- Layer 3 (Last resort): Bundled /content-snapshot.json shipped with the site.

Content is edited in ONE place only (Officer Admin). Every publish
updates SQLite, regenerates content-snapshot.json, and optionally
POSTs to GOOGLE_SHEETS_WEBHOOK_URL.

## How it works
- Single content table (divisions, projects, events, alumni, record)
  drives all public pages; only published + visible rows appear publicly.
- Home keeps the 3D scroll-through desk ("the keyboard writes the site")
  inside a procedural 3D architectural studio with conditional shadow
  refresh, pre-baked ImageData keycap textures, and unified scroll sync.
- Uploaded photos are compressed client-side to WebP (<=1280px).
- Officer Admin is gated server-side by ADMIN_PASSWORD + HMAC cookie/token.
- If Render is offline during a partner inquiry, the form offers a
  one-click pre-filled mailto: draft so no company lead is lost.
`;

function BuildNotes() {
  const queryClient = useQueryClient();
  const site = useQuery({ queryKey: ["site"], queryFn: () => api.getSite() });
  const [simOffline, setSimOffline] = useState(() => isOfflineSimulated());
  const [sheetsUrl, setSheetsUrl] = useState(() => getSheetsCsvUrl());
  const [exportMsg, setExportMsg] = useState("");
  const [copied, setCopied] = useState(false);

  const activeSource = site.data?.source ?? "snapshot";
  const sourceLabels: Record<"live" | "sheets" | "snapshot", string> = {
    live: "Render Primary API (/api/site)",
    sheets: "Google Sheets CSV Backup",
    snapshot: "Shipped JSON Snapshot (/content-snapshot.json)",
  };

  const toggleOfflineSim = () => {
    const next = !simOffline;
    setSimOffline(next);
    setOfflineSimulated(next);
    void queryClient.invalidateQueries({ queryKey: ["site"] });
  };

  const saveSheets = (e: FormEvent) => {
    e.preventDefault();
    setSheetsCsvUrl(sheetsUrl);
    setExportMsg(sheetsUrl.trim() ? "Saved Google Sheets CSV backup URL." : "Cleared Google Sheets CSV URL.");
    void queryClient.invalidateQueries({ queryKey: ["site"] });
  };

  const runDownload = async (path: string, filename: string) => {
    try {
      setExportMsg(`Downloading ${filename}…`);
      await api.downloadFile(path, filename);
      setExportMsg(`Downloaded ${filename}.`);
    } catch (err) {
      setExportMsg(err instanceof Error ? err.message : "Export failed.");
    }
  };

  return (
    <div className="mt-12 grid gap-14 lg:grid-cols-2">
      <section aria-label="Resilience and backup tools">
        <MonoLabel accent>Real 3-tier resilience &amp; backups</MonoLabel>
        <h2 className="display-tight mt-3 text-3xl font-black uppercase">Never empty. Ever.</h2>
        <p className="mt-4 max-w-lg leading-relaxed text-[var(--dim)]">
          Public traffic falls back automatically: Render Primary API (2.5s timeout) &rarr;
          Google Sheets CSV backup &rarr; bundled <code>content-snapshot.json</code>.
        </p>

        <div className="mt-6 border border-[var(--border-strong)] bg-[var(--surface)] p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--faint)]">
            Active public data source
          </p>
          <p role="status" className="mt-2 font-mono text-sm font-bold text-[var(--accent)]">
            &bull; {sourceLabels[activeSource]}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[var(--dim)]">
            Loaded {site.data?.items.length ?? 0} published items
            {site.data?.generatedAt ? ` · ${new Date(site.data.generatedAt).toLocaleString()}` : ""}
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={toggleOfflineSim}
              aria-pressed={simOffline}
              className={`keycap px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] ${
                simOffline ? "keycap-enter" : "keycap-mod"
              }`}
              data-legend={simOffline ? "ON" : "TEST"}
            >
              {simOffline ? "Render offline (active)" : "Simulate Render offline"}
            </button>
            <button
              type="button"
              onClick={() => void queryClient.invalidateQueries({ queryKey: ["site"] })}
              className="keycap keycap-mod px-4 py-2.5 font-mono text-xs uppercase tracking-[0.14em]"
            >
              Re-check source
            </button>
          </div>
        </div>

        <form onSubmit={saveSheets} className="mt-6 space-y-3 border border-[var(--border)] bg-[var(--bg-2)] p-5">
          <label
            htmlFor="sheets-csv-url"
            className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--dim)]"
          >
            Layer 2 backup: Google Sheets CSV URL (optional override)
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              id="sheets-csv-url"
              type="url"
              value={sheetsUrl}
              onChange={(e) => setSheetsUrl(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/.../export?format=csv"
              className="keywell min-w-0 flex-1 px-3.5 py-2.5 font-mono text-xs text-[var(--text)] placeholder:text-[var(--faint)]"
            />
            <button
              type="submit"
              className="keycap keycap-mod shrink-0 px-4 py-2.5 font-mono text-xs uppercase tracking-[0.14em]"
            >
              Save URL
            </button>
          </div>
        </form>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void runDownload("/api/admin/snapshot.json", "content-snapshot.json")}
            className="keycap keycap-enter px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.14em]"
            data-legend="JSON"
          >
            Download snapshot.json
          </button>
          <button
            type="button"
            onClick={() => void runDownload("/api/admin/export.csv", "csec-astu-content.csv")}
            className="keycap keycap-mod px-5 py-3 font-mono text-xs uppercase tracking-[0.14em]"
            data-legend="CSV"
          >
            Download Sheets CSV
          </button>
        </div>
        {exportMsg && (
          <p role="status" className="mt-3 font-mono text-xs text-[var(--accent)]">
            {exportMsg}
          </p>
        )}

        <div className="mt-10">
          <MonoLabel accent>Architecture summary</MonoLabel>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[var(--dim)]">
            <li className="hairline-t pt-3">
              <strong className="text-[var(--text)]">Procedural 3D Studio.</strong> Built in
              Three.js with instanced oak slats, Venetian blind window bays, monitor light bar,
              coiled aviator cable, and pre-warmed keycap textures.
            </li>
            <li className="hairline-t pt-3">
              <strong className="text-[var(--text)]">Single Source of Truth.</strong> Officers edit
              SQLite once; publishing updates <code>content-snapshot.json</code> automatically and
              triggers any configured Google Sheets webhook.
            </li>
            <li className="hairline-t pt-3">
              <strong className="text-[var(--text)]">Fast on Mobile Data.</strong> Photos compress
              to WebP (&le;1280px) before upload, DPR adapts dynamically, and shadow maps refresh
              only when lighting changes.
            </li>
          </ul>
        </div>
      </section>

      <section aria-label="README">
        <div className="flex items-center justify-between gap-4">
          <MonoLabel accent>README summary</MonoLabel>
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
