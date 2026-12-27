import { DatabaseSync } from "node:sqlite";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  VERIFIED_SEED,
  type ContentItem,
  type ContentKind,
  type ContentStatus,
  type PartnerInquiry,
} from "./seed.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = join(__dirname, "..", "..");
export const DATA_DIR = join(ROOT_DIR, "data");
export const UPLOADS_DIR = join(DATA_DIR, "uploads");
export const SNAPSHOT_PATH = join(ROOT_DIR, "client", "public", "content-snapshot.json");
export const DIST_DIR = join(ROOT_DIR, "client", "dist");

mkdirSync(UPLOADS_DIR, { recursive: true });

const dbPath = join(DATA_DIR, "csec.db");
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS content_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL CHECK(kind IN ('division','project','event','alumni','achievement')),
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    meta TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    link_url TEXT NOT NULL DEFAULT '',
    image_key TEXT,
    status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('draft','published')),
    visible INTEGER NOT NULL DEFAULT 1,
    sample INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    company TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL,
    interest TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
  );
`);

interface RawItemRow {
  id: number;
  kind: ContentKind;
  title: string;
  subtitle: string;
  body: string;
  meta: string;
  location: string;
  link_url: string;
  image_key: string | null;
  status: ContentStatus;
  visible: number;
  sample: number;
  sort_order: number;
  created_at: number;
  updated_at: number;
}

interface RawInquiryRow {
  id: number;
  name: string;
  company: string;
  email: string;
  interest: string;
  message: string;
  created_at: number;
}

function mapItem(row: RawItemRow): ContentItem {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    subtitle: row.subtitle,
    body: row.body,
    meta: row.meta,
    location: row.location,
    linkUrl: row.link_url,
    imageUrl: row.image_key ? `/api/uploads/${encodeURIComponent(row.image_key)}` : null,
    status: row.status,
    visible: row.visible === 1,
    sample: row.sample === 1,
    sortOrder: row.sort_order,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function mapInquiry(row: RawInquiryRow): PartnerInquiry {
  return {
    id: row.id,
    name: row.name,
    company: row.company,
    email: row.email,
    interest: row.interest,
    message: row.message,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export function seedIfEmpty() {
  const countRow = db.prepare("SELECT COUNT(*) as c FROM content_items").get() as { c: number };
  if (countRow.c > 0) return;
  const now = Date.now();
  const insert = db.prepare(`
    INSERT INTO content_items (
      kind, title, subtitle, body, meta, location, link_url,
      image_key, status, visible, sample, sort_order, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  VERIFIED_SEED.forEach((s, i) => {
    insert.run(
      s.kind,
      s.title,
      s.subtitle,
      s.body,
      s.meta,
      s.location,
      s.linkUrl,
      null,
      s.status,
      s.visible ? 1 : 0,
      s.sample ? 1 : 0,
      i,
      now,
      now,
    );
  });
}

export function getAllItems(): ContentItem[] {
  const rows = db
    .prepare("SELECT * FROM content_items ORDER BY sort_order ASC, id ASC")
    .all() as unknown as RawItemRow[];
  return rows.map(mapItem);
}

export function getSpotlightVisible(): boolean {
  const row = db
    .prepare("SELECT value FROM site_settings WHERE key = ?")
    .get("spotlight_visible") as { value: string } | undefined;
  return row?.value !== "0";
}

export function getPublicSitePayload() {
  const items = getAllItems().filter((i) => i.status === "published" && i.visible);
  return {
    items,
    spotlightVisible: getSpotlightVisible(),
    generatedAt: new Date().toISOString(),
  };
}

export function setSpotlightVisible(visible: boolean) {
  db.prepare(`
    INSERT INTO site_settings (key, value) VALUES ('spotlight_visible', ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(visible ? "1" : "0");
}

export function getInquiries(): PartnerInquiry[] {
  const rows = db
    .prepare("SELECT * FROM inquiries ORDER BY id DESC LIMIT 200")
    .all() as unknown as RawInquiryRow[];
  return rows.map(mapInquiry);
}

export function saveContentItem(input: {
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
  imageKey?: string | null;
}): number {
  const now = Date.now();
  if (input.id) {
    if (input.imageKey !== undefined) {
      db.prepare(`
        UPDATE content_items
        SET kind=?, title=?, subtitle=?, body=?, meta=?, location=?, link_url=?,
            sample=?, status=?, image_key=?, updated_at=?
        WHERE id=?
      `).run(
        input.kind,
        input.title,
        input.subtitle,
        input.body,
        input.meta,
        input.location,
        input.linkUrl,
        input.sample ? 1 : 0,
        input.status,
        input.imageKey,
        now,
        input.id,
      );
    } else {
      db.prepare(`
        UPDATE content_items
        SET kind=?, title=?, subtitle=?, body=?, meta=?, location=?, link_url=?,
            sample=?, status=?, updated_at=?
        WHERE id=?
      `).run(
        input.kind,
        input.title,
        input.subtitle,
        input.body,
        input.meta,
        input.location,
        input.linkUrl,
        input.sample ? 1 : 0,
        input.status,
        now,
        input.id,
      );
    }
    return input.id;
  }

  const maxRow = db
    .prepare("SELECT COALESCE(MAX(sort_order), -1) as m FROM content_items")
    .get() as { m: number };
  const result = db
    .prepare(`
      INSERT INTO content_items (
        kind, title, subtitle, body, meta, location, link_url,
        image_key, status, visible, sample, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
    `)
    .run(
      input.kind,
      input.title,
      input.subtitle,
      input.body,
      input.meta,
      input.location,
      input.linkUrl,
      input.imageKey ?? null,
      input.status,
      input.sample ? 1 : 0,
      maxRow.m + 1,
      now,
      now,
    );
  return Number(result.lastInsertRowid);
}

export function setItemState(id: number, updates: { visible?: boolean; status?: ContentStatus }) {
  const now = Date.now();
  if (updates.visible !== undefined && updates.status !== undefined) {
    db.prepare("UPDATE content_items SET visible=?, status=?, updated_at=? WHERE id=?").run(
      updates.visible ? 1 : 0,
      updates.status,
      now,
      id,
    );
  } else if (updates.visible !== undefined) {
    db.prepare("UPDATE content_items SET visible=?, updated_at=? WHERE id=?").run(
      updates.visible ? 1 : 0,
      now,
      id,
    );
  } else if (updates.status !== undefined) {
    db.prepare("UPDATE content_items SET status=?, updated_at=? WHERE id=?").run(
      updates.status,
      now,
      id,
    );
  }
}

export function moveItem(id: number, direction: "up" | "down"): boolean {
  const rows = db
    .prepare("SELECT id, kind, sort_order FROM content_items ORDER BY sort_order ASC, id ASC")
    .all() as unknown as Array<{ id: number; kind: string; sort_order: number }>;
  const target = rows.find((r) => r.id === id);
  if (!target) return false;
  const siblings = rows.filter((r) => r.kind === target.kind);
  const idx = siblings.findIndex((r) => r.id === id);
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  const other = siblings[swapIdx];
  if (!other) return false;

  const now = Date.now();
  const upd = db.prepare("UPDATE content_items SET sort_order=?, updated_at=? WHERE id=?");
  upd.run(other.sort_order, now, target.id);
  upd.run(target.sort_order, now, other.id);
  return true;
}

export function deleteContentItem(id: number) {
  db.prepare("DELETE FROM content_items WHERE id=?").run(id);
}

export function insertInquiry(input: {
  name: string;
  company: string;
  email: string;
  interest: string;
  message: string;
}) {
  db.prepare(`
    INSERT INTO inquiries (name, company, email, interest, message, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(input.name, input.company, input.email, input.interest, input.message, Date.now());
}

export function deleteInquiry(id: number) {
  db.prepare("DELETE FROM inquiries WHERE id=?").run(id);
}

/**
 * Writes the latest published+visible JSON snapshot to client/public (and
 * client/dist when built) so static hosting always has a fresh Layer 3 backup.
 * Also fires an optional non-blocking POST to GOOGLE_SHEETS_WEBHOOK_URL.
 */
export function writePublicSnapshot() {
  const payload = getPublicSitePayload();
  const json = JSON.stringify(payload, null, 2);
  try {
    mkdirSync(dirname(SNAPSHOT_PATH), { recursive: true });
    writeFileSync(SNAPSHOT_PATH, json, "utf8");
    const distSnapshot = join(DIST_DIR, "content-snapshot.json");
    if (existsSync(DIST_DIR)) {
      writeFileSync(distSnapshot, json, "utf8");
    }
  } catch (err) {
    console.warn("[snapshot] failed to write snapshot:", err);
  }

  const webhook = process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim();
  if (webhook && webhook.startsWith("https://")) {
    fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: json,
      signal: AbortSignal.timeout(4000),
    }).catch((err) => {
      console.warn("[sheets-sync] webhook failed (non-blocking):", err?.message ?? err);
    });
  }
}

export function exportPublishedCsv(): string {
  const { items } = getPublicSitePayload();
  const headers = [
    "id",
    "kind",
    "title",
    "subtitle",
    "body",
    "meta",
    "location",
    "linkUrl",
    "imageUrl",
    "status",
    "visible",
    "sample",
    "sortOrder",
    "updatedAt",
  ];
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const lines = [headers.join(",")];
  for (const item of items) {
    lines.push(
      headers
        .map((h) => esc(item[h as keyof ContentItem]))
        .join(","),
    );
  }
  return lines.join("\r\n");
}

seedIfEmpty();
if (!existsSync(SNAPSHOT_PATH)) {
  writePublicSnapshot();
}
