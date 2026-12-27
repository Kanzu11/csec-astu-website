import http from "node:http";
import crypto from "node:crypto";
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { join, extname, basename } from "node:path";
import { z } from "zod";
import {
  DIST_DIR,
  UPLOADS_DIR,
  deleteContentItem,
  deleteInquiry,
  exportPublishedCsv,
  getAllItems,
  getInquiries,
  getPublicSitePayload,
  getSpotlightVisible,
  insertInquiry,
  moveItem,
  saveContentItem,
  setItemState,
  setSpotlightVisible,
  writePublicSnapshot,
} from "./db.ts";

const PORT = Number(process.env.PORT || 3001);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "csec-astu-2027";
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto.createHash("sha256").update(`csec-session:${ADMIN_PASSWORD}`).digest("hex");
const CORS_ORIGIN = process.env.CORS_ORIGIN || "*";
const COOKIE_NAME = "csec_admin";
const MAX_BODY_BYTES = 10 * 1024 * 1024; // 10 MB for base64 image uploads

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

const EXT_FROM_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

function signToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ role: "admin", exp: Date.now() + 1000 * 60 * 60 * 24 * 7 }),
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expected = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === "admin" && typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function isAuthorized(req: http.IncomingMessage): boolean {
  const auth = req.headers.authorization;
  if (auth?.startsWith("Bearer ")) {
    if (verifyToken(auth.slice(7).trim())) return true;
  }
  const cookies = parseCookies(req.headers.cookie);
  return verifyToken(cookies[COOKIE_NAME]);
}

function setCors(req: http.IncomingMessage, res: http.ServerResponse) {
  const reqOrigin = req.headers.origin;
  if (CORS_ORIGIN === "*") {
    if (reqOrigin) {
      res.setHeader("Access-Control-Allow-Origin", reqOrigin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Credentials", "true");
    } else {
      res.setHeader("Access-Control-Allow-Origin", "*");
    }
  } else {
    const allowed = CORS_ORIGIN.split(",").map((s) => s.trim());
    if (reqOrigin && allowed.includes(reqOrigin)) {
      res.setHeader("Access-Control-Allow-Origin", reqOrigin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Credentials", "true");
    }
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
}

function sendJson(res: http.ServerResponse, status: number, data: unknown) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

async function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("Payload too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });
    req.on("error", reject);
  });
}

function safeComparePassword(input: string, expected: string): boolean {
  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

const saveItemSchema = z.object({
  id: z.number().int().positive().optional(),
  kind: z.enum(["division", "project", "event", "alumni", "achievement"]),
  title: z.string().trim().min(1, "Give it a title first.").max(160),
  subtitle: z.string().max(200).default(""),
  body: z.string().max(4000).default(""),
  meta: z.string().max(120).default(""),
  location: z.string().max(160).default(""),
  linkUrl: z.string().max(500).default(""),
  sample: z.boolean().default(false),
  status: z.enum(["draft", "published"]).default("draft"),
  imageBase64: z.string().max(8_000_000).optional(),
  imageMime: z.string().max(60).optional(),
  clearImage: z.boolean().default(false),
});

const itemStateSchema = z.object({
  visible: z.boolean().optional(),
  status: z.enum(["draft", "published"]).optional(),
});

const moveSchema = z.object({
  direction: z.enum(["up", "down"]),
});

const inquirySchema = z.object({
  name: z.string().trim().min(1, "Tell us your name.").max(120),
  company: z.string().max(160).default(""),
  email: z.string().trim().email("That email doesn't look complete.").max(200),
  interest: z.string().max(120).default(""),
  message: z.string().max(3000).default(""),
});

const spotlightSchema = z.object({
  visible: z.boolean(),
});

const loginSchema = z.object({
  password: z.string().min(1, "Enter the officer password."),
});

const server = http.createServer(async (req, res) => {
  setCors(req, res);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const reqUrl = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  const pathname = reqUrl.pathname;

  try {
    // Health & Public Site
    if (req.method === "GET" && pathname === "/api/health") {
      return sendJson(res, 200, { ok: true, time: new Date().toISOString() });
    }
    if (req.method === "GET" && pathname === "/api/site") {
      return sendJson(res, 200, getPublicSitePayload());
    }

    // Serve uploaded images safely
    if (req.method === "GET" && pathname.startsWith("/api/uploads/")) {
      const requested = decodeURIComponent(pathname.slice("/api/uploads/".length));
      const safeName = basename(requested);
      if (!safeName || safeName !== requested) {
        return sendJson(res, 400, { error: "Invalid filename." });
      }
      const filePath = join(UPLOADS_DIR, safeName);
      if (!existsSync(filePath)) {
        return sendJson(res, 404, { error: "Image not found." });
      }
      const ext = extname(filePath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      });
      res.end(readFileSync(filePath));
      return;
    }

    // Public partner inquiry
    if (req.method === "POST" && pathname === "/api/inquiries") {
      const parsed = inquirySchema.safeParse(await readJsonBody(req));
      if (!parsed.success) {
        return sendJson(res, 400, { error: parsed.error.issues[0]?.message ?? "Invalid inquiry." });
      }
      insertInquiry(parsed.data);
      return sendJson(res, 200, { ok: true });
    }

    // Admin Auth
    if (req.method === "POST" && pathname === "/api/admin/login") {
      const parsed = loginSchema.safeParse(await readJsonBody(req));
      if (!parsed.success) {
        return sendJson(res, 400, { error: parsed.error.issues[0]?.message ?? "Password required." });
      }
      if (!safeComparePassword(parsed.data.password, ADMIN_PASSWORD)) {
        return sendJson(res, 401, { error: "Incorrect officer password." });
      }
      const token = signToken();
      const secureFlag = process.env.NODE_ENV === "production" ? "; Secure" : "";
      res.setHeader(
        "Set-Cookie",
        `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800${secureFlag}`,
      );
      return sendJson(res, 200, { ok: true, token });
    }

    if (req.method === "POST" && pathname === "/api/admin/logout") {
      res.setHeader(
        "Set-Cookie",
        `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`,
      );
      return sendJson(res, 200, { ok: true });
    }

    // Protected Admin API
    if (pathname.startsWith("/api/admin/")) {
      if (!isAuthorized(req)) {
        return sendJson(res, 401, { error: "Officer sign-in required." });
      }

      if (req.method === "GET" && pathname === "/api/admin/items") {
        return sendJson(res, 200, {
          items: getAllItems(),
          spotlightVisible: getSpotlightVisible(),
        });
      }

      if (req.method === "POST" && pathname === "/api/admin/items") {
        const parsed = saveItemSchema.safeParse(await readJsonBody(req));
        if (!parsed.success) {
          return sendJson(res, 400, { error: parsed.error.issues[0]?.message ?? "Invalid item." });
        }
        const args = parsed.data;
        let imageKey: string | null | undefined;
        if (args.imageBase64) {
          const mime = args.imageMime ?? "image/webp";
          const ext = EXT_FROM_MIME[mime];
          if (!ext) {
            return sendJson(res, 400, { error: "Use JPG, PNG, WebP, or GIF images." });
          }
          const bytes = Buffer.from(args.imageBase64, "base64");
          if (bytes.length === 0) {
            return sendJson(res, 400, { error: "Uploaded image was empty." });
          }
          const filename = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
          writeFileSync(join(UPLOADS_DIR, filename), bytes);
          imageKey = filename;
        } else if (args.clearImage) {
          imageKey = null;
        }

        const id = saveContentItem({
          id: args.id,
          kind: args.kind,
          title: args.title,
          subtitle: args.subtitle,
          body: args.body,
          meta: args.meta,
          location: args.location,
          linkUrl: args.linkUrl,
          sample: args.sample,
          status: args.status,
          imageKey,
        });
        writePublicSnapshot();
        return sendJson(res, 200, { id });
      }

      const stateMatch = pathname.match(/^\/api\/admin\/items\/(\d+)\/state$/);
      if (req.method === "PATCH" && stateMatch) {
        const id = Number(stateMatch[1]);
        const parsed = itemStateSchema.safeParse(await readJsonBody(req));
        if (!parsed.success) {
          return sendJson(res, 400, { error: "Invalid state update." });
        }
        setItemState(id, parsed.data);
        writePublicSnapshot();
        return sendJson(res, 200, { ok: true });
      }

      const moveMatch = pathname.match(/^\/api\/admin\/items\/(\d+)\/move$/);
      if (req.method === "POST" && moveMatch) {
        const id = Number(moveMatch[1]);
        const parsed = moveSchema.safeParse(await readJsonBody(req));
        if (!parsed.success) {
          return sendJson(res, 400, { error: "Invalid direction." });
        }
        const ok = moveItem(id, parsed.data.direction);
        if (ok) writePublicSnapshot();
        return sendJson(res, 200, { ok });
      }

      const deleteItemMatch = pathname.match(/^\/api\/admin\/items\/(\d+)$/);
      if (req.method === "DELETE" && deleteItemMatch) {
        deleteContentItem(Number(deleteItemMatch[1]));
        writePublicSnapshot();
        return sendJson(res, 200, { ok: true });
      }

      if (req.method === "POST" && pathname === "/api/admin/spotlight") {
        const parsed = spotlightSchema.safeParse(await readJsonBody(req));
        if (!parsed.success) {
          return sendJson(res, 400, { error: "Invalid spotlight payload." });
        }
        setSpotlightVisible(parsed.data.visible);
        writePublicSnapshot();
        return sendJson(res, 200, { ok: true, spotlightVisible: parsed.data.visible });
      }

      if (req.method === "GET" && pathname === "/api/admin/inquiries") {
        return sendJson(res, 200, { inquiries: getInquiries() });
      }

      const deleteInqMatch = pathname.match(/^\/api\/admin\/inquiries\/(\d+)$/);
      if (req.method === "DELETE" && deleteInqMatch) {
        deleteInquiry(Number(deleteInqMatch[1]));
        return sendJson(res, 200, { ok: true });
      }

      if (req.method === "GET" && pathname === "/api/admin/export.csv") {
        const csv = exportPublishedCsv();
        res.writeHead(200, {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="csec-astu-content.csv"',
          "Cache-Control": "no-store",
        });
        res.end(csv);
        return;
      }

      if (req.method === "GET" && pathname === "/api/admin/snapshot.json") {
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": 'attachment; filename="content-snapshot.json"',
          "Cache-Control": "no-store",
        });
        res.end(JSON.stringify(getPublicSitePayload(), null, 2));
        return;
      }

      return sendJson(res, 404, { error: "Admin endpoint not found." });
    }

    // Serve built SPA static files when client/dist exists
    if (req.method === "GET" && existsSync(DIST_DIR)) {
      const safeRel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
      let filePath = join(DIST_DIR, safeRel);
      if (!filePath.startsWith(DIST_DIR) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
        filePath = join(DIST_DIR, "index.html");
      }
      const ext = extname(filePath).toLowerCase();
      const cacheControl =
        ext === ".html" || safeRel === "content-snapshot.json"
          ? "no-cache"
          : "public, max-age=31536000, immutable";
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
        "Cache-Control": cacheControl,
      });
      res.end(readFileSync(filePath));
      return;
    }

    sendJson(res, 404, { error: "Not found." });
  } catch (err) {
    console.error("[server]", err);
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : "Internal server error.",
    });
  }
});

server.listen(PORT, () => {
  console.log(`[csec-astu] server listening on http://localhost:${PORT}`);
});
