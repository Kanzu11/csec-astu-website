import type {
  ContentItem,
  ContentKind,
  ContentStatus,
  PartnerInquiry,
} from "../../server/src/seed";

export type { ContentItem, ContentKind, ContentStatus, PartnerInquiry };

export type DataSource = "live" | "sheets" | "snapshot";

export interface SitePayload {
  items: ContentItem[];
  spotlightVisible: boolean;
  generatedAt?: string;
  source: DataSource;
}

const TOKEN_KEY = "csec_admin_token";
const SIM_OFFLINE_KEY = "csec_sim_offline";
const SHEETS_URL_KEY = "csec_sheets_csv_url";

export const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export function getAdminToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAdminToken(token: string | null) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export function isOfflineSimulated(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("simulate") === "render-off") return true;
    return localStorage.getItem(SIM_OFFLINE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setOfflineSimulated(on: boolean) {
  try {
    if (on) localStorage.setItem(SIM_OFFLINE_KEY, "1");
    else localStorage.removeItem(SIM_OFFLINE_KEY);
  } catch {
    /* ignore */
  }
}

export function getSheetsCsvUrl(): string {
  const fromEnv = (import.meta.env.VITE_GOOGLE_SHEETS_CSV_URL ?? "").trim();
  if (fromEnv) return fromEnv;
  try {
    return (localStorage.getItem(SHEETS_URL_KEY) ?? "").trim();
  } catch {
    return "";
  }
}

export function setSheetsCsvUrl(url: string) {
  try {
    if (url.trim()) localStorage.setItem(SHEETS_URL_KEY, url.trim());
    else localStorage.removeItem(SHEETS_URL_KEY);
  } catch {
    /* ignore */
  }
}

function parseCsvRows(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    const next = csv[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

const VALID_KINDS = new Set<ContentKind>([
  "division",
  "project",
  "event",
  "alumni",
  "achievement",
]);

function parseSheetsCsv(csv: string): ContentItem[] {
  const rows = parseCsvRows(csv);
  if (rows.length < 2) return [];
  const header = rows[0]!.map((h) => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name.toLowerCase());

  const out: ContentItem[] = [];
  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r]!;
    const get = (name: string) => {
      const i = idx(name);
      return i >= 0 ? (cols[i] ?? "").trim() : "";
    };
    const kind = get("kind") as ContentKind;
    const title = get("title");
    if (!VALID_KINDS.has(kind) || !title) continue;
    const status = get("status") === "draft" ? "draft" : "published";
    const visibleRaw = get("visible").toLowerCase();
    const visible = visibleRaw === "" || visibleRaw === "true" || visibleRaw === "1" || visibleRaw === "yes";
    if (status !== "published" || !visible) continue;

    out.push({
      id: Number(get("id")) || r,
      kind,
      title,
      subtitle: get("subtitle"),
      body: get("body"),
      meta: get("meta"),
      location: get("location"),
      linkUrl: get("linkUrl") || get("link_url"),
      imageUrl: get("imageUrl") || get("image_url") || null,
      status,
      visible,
      sample: ["true", "1", "yes"].includes(get("sample").toLowerCase()),
      sortOrder: Number(get("sortOrder") || get("sort_order")) || r,
      updatedAt: get("updatedAt") || get("updated_at") || new Date().toISOString(),
    });
  }
  return out.sort((a, b) => a.sortOrder - b.sortOrder);
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 8000,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getAdminToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
    signal: options.signal ?? AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const msg =
      (data && typeof data === "object" && "error" in data && typeof data.error === "string"
        ? data.error
        : null) ?? `Request failed (${res.status}).`;
    throw new Error(msg);
  }
  return data as T;
}

export interface SaveItemInput {
  id?: number;
  kind: ContentKind;
  title: string;
  subtitle: string;
  body: string;
  meta: string;
  location: string;
  linkUrl: string;
  sample: boolean;
  status: ContentStatus;
  imageBase64?: string;
  imageMime?: string;
  clearImage?: boolean;
}

export const api = {
  /**
   * Real 3-tier resilient loader:
   *   1. Primary: Render / Node API (`/api/site`, 2.5s timeout)
   *   2. Backup:  Published Google Sheets CSV (if configured)
   *   3. Last resort: Bundled `/content-snapshot.json` shipped in the static build
   */
  async getSite(): Promise<SitePayload> {
    // Layer 1: Primary Render API
    if (!isOfflineSimulated()) {
      try {
        const res = await apiFetch<{
          items: ContentItem[];
          spotlightVisible: boolean;
          generatedAt?: string;
        }>("/api/site", { method: "GET" }, 2500);
        if (Array.isArray(res.items) && res.items.length > 0) {
          return {
            items: res.items.map((item) => ({
              ...item,
              imageUrl:
                item.imageUrl && item.imageUrl.startsWith("/api/")
                  ? `${API_BASE}${item.imageUrl}`
                  : item.imageUrl,
            })),
            spotlightVisible: res.spotlightVisible !== false,
            generatedAt: res.generatedAt,
            source: "live",
          };
        }
      } catch {
        // Fall through cleanly to Google Sheets backup
      }
    }

    // Layer 2: Google Sheets public CSV backup
    const sheetsUrl = getSheetsCsvUrl();
    if (sheetsUrl) {
      try {
        const res = await fetch(sheetsUrl, { signal: AbortSignal.timeout(4000) });
        if (res.ok) {
          const items = parseSheetsCsv(await res.text());
          if (items.length > 0) {
            return {
              items,
              spotlightVisible: true,
              generatedAt: new Date().toISOString(),
              source: "sheets",
            };
          }
        }
      } catch {
        // Fall through cleanly to bundled JSON snapshot
      }
    }

    // Layer 3: Shipped JSON snapshot (always succeeds, never empty)
    const snapRes = await fetch("/content-snapshot.json", {
      cache: "no-cache",
      signal: AbortSignal.timeout(5000),
    });
    if (!snapRes.ok) {
      throw new Error("Offline snapshot could not be loaded.");
    }
    const snap = (await snapRes.json()) as {
      items: ContentItem[];
      spotlightVisible?: boolean;
      generatedAt?: string;
    };
    return {
      items: Array.isArray(snap.items) ? snap.items : [],
      spotlightVisible: snap.spotlightVisible !== false,
      generatedAt: snap.generatedAt,
      source: "snapshot",
    };
  },

  submitInquiry(input: {
    name: string;
    company: string;
    email: string;
    interest: string;
    message: string;
  }) {
    if (isOfflineSimulated()) {
      return Promise.reject(new Error("Server is currently offline."));
    }
    return apiFetch<{ ok: boolean }>("/api/inquiries", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async login(password: string) {
    const res = await apiFetch<{ ok: boolean; token: string }>("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    });
    setAdminToken(res.token);
    return res;
  },

  async logout() {
    setAdminToken(null);
    try {
      await apiFetch<{ ok: boolean }>("/api/admin/logout", { method: "POST" });
    } catch {
      /* ignore if offline */
    }
  },

  adminList() {
    return apiFetch<{ items: ContentItem[]; spotlightVisible: boolean }>("/api/admin/items");
  },

  saveItem(input: SaveItemInput) {
    return apiFetch<{ id: number }>("/api/admin/items", {
      method: "POST",
      body: JSON.stringify(input),
    }, 20000);
  },

  setItemState(args: { id: number; visible?: boolean; status?: ContentStatus }) {
    return apiFetch<{ ok: boolean }>(`/api/admin/items/${args.id}/state`, {
      method: "PATCH",
      body: JSON.stringify({ visible: args.visible, status: args.status }),
    });
  },

  moveItem(args: { id: number; direction: "up" | "down" }) {
    return apiFetch<{ ok: boolean }>(`/api/admin/items/${args.id}/move`, {
      method: "POST",
      body: JSON.stringify({ direction: args.direction }),
    });
  },

  deleteItem(id: number) {
    return apiFetch<{ ok: boolean }>(`/api/admin/items/${id}`, {
      method: "DELETE",
    });
  },

  setSpotlight(visible: boolean) {
    return apiFetch<{ ok: boolean; spotlightVisible: boolean }>("/api/admin/spotlight", {
      method: "POST",
      body: JSON.stringify({ visible }),
    });
  },

  listInquiries() {
    return apiFetch<{ inquiries: PartnerInquiry[] }>("/api/admin/inquiries");
  },

  deleteInquiry(id: number) {
    return apiFetch<{ ok: boolean }>(`/api/admin/inquiries/${id}`, {
      method: "DELETE",
    });
  },

  async downloadFile(path: string, filename: string) {
    const token = getAdminToken();
    const headers = new Headers();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const res = await fetch(`${API_BASE}${path}`, { headers, credentials: "include" });
    if (!res.ok) throw new Error(`Export failed (${res.status}).`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
