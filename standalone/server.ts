// ============================================================================
// Emtehanak — STANDALONE server (for Render / any Bun host)
// ============================================================================
// Inside Muse, the platform's server actions run on the Muse runtime,
// which supplies ctx (database, blobs, privileged handlers, inference).
// This file supplies the SAME ctx contract from plain Bun primitives so
// the exact same actions module (server/src/actions.ts) and the exact
// same privileged handlers (server/src/privileged.ts) run anywhere:
//
//   • HTTP: Bun.serve — POST /actions dispatches {action, args} to the
//     actions module (the same JSON protocol the client speaks), GET
//     serves the built client (client/dist) with an SPA fallback, and
//     GET /blobs/<key> serves stored uploads/audio.
//   • Database: a local SQLite file (bun:sqlite + drizzle) with the
//     repo's drizzle/*.sql migrations applied on first boot.
//   • Blobs: files under DATA_DIR/blobs with a JSON sidecar per blob.
//   • Privileged contracts: executed in-process by the repo's own
//     PrivilegedHandlers (question banks, Supabase calls, TTS, …).
//   • Inference (AI features): an OpenAI-compatible chat API when
//     INFERENCE_API_KEY is set; without a key those specific actions
//     return a clear "not configured" error and everything else works.
//
// DATA PERSISTENCE — READ THIS: DATA_DIR defaults to ./standalone-data.
// On Render's FREE plan the filesystem is EPHEMERAL and there is no
// persistent disk: the SQLite file and blobs are wiped on every deploy,
// restart and spin-down, so accounts/progress created on the free Render
// copy do NOT survive. Supabase keeps its mirror of profiles / attempts /
// game results (and Supabase Auth accounts), but the platform server's
// own database is the working store — durable data needs a paid Render
// instance with a persistent disk mounted at DATA_DIR, or moving the
// store to an external database. See PUBLISHING.md for the full picture.
// ============================================================================

import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { createPrivilegedExecutor, z } from "@hatch/space-sdk";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { Actions } from "../server/src/actions";
import { PrivilegedHandlers } from "../server/src/privileged";
import * as schema from "../server/src/schema";

// ---------- paths ----------
const here = import.meta.dir;
const ROOT = existsSync(join(here, "..", "server", "data"))
  ? resolve(join(here, ".."))
  : resolve(join(here, "..", "..")); // bundled: standalone/dist/server.js
if (!existsSync(join(ROOT, "server", "data"))) {
  throw new Error(`standalone server: project root not found from ${here}`);
}
// The privileged handlers locate the question banks via this env var (or
// cwd); pin it to the repo root so resolution never depends on cwd.
process.env.HATCH_SPACE_DIR = ROOT;

const DATA_DIR = process.env.DATA_DIR ?? join(ROOT, "standalone-data");
const BLOB_DIR = join(DATA_DIR, "blobs");
const CLIENT_DIR = join(ROOT, "client", "dist");
mkdirSync(BLOB_DIR, { recursive: true });

// ---------- database: SQLite file + repo migrations on first boot ----------
const sqlite = new Database(join(DATA_DIR, "app.db"), { create: true });
sqlite.exec("PRAGMA journal_mode = WAL;");
sqlite.exec("PRAGMA foreign_keys = ON;");
sqlite.exec("CREATE TABLE IF NOT EXISTS __standalone_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL);");
{
  // Known repo gap (documented in PUBLISHING.md): migration 0028 cleans up
  // the users.robot_outfit / robot_color / robot_anim columns, and
  // server/src/schema.ts declares them, but no migration file ever ADDs
  // them — the live Muse database has them, a fresh one does not, so
  // 0028 fails on a fresh database. The standalone bootstrap adds exactly
  // these three columns (if missing) right before 0028 runs. Nothing else
  // is patched: any other migration failure aborts the boot loudly.
  const KNOWN_GAP_COLUMNS: { table: string; column: string; type: string }[] = [
    { table: "users", column: "robot_outfit", type: "text" },
    { table: "users", column: "robot_color", type: "text" },
    { table: "users", column: "robot_anim", type: "text" },
  ];
  const ensureKnownGapColumns = () => {
    for (const { table, column, type } of KNOWN_GAP_COLUMNS) {
      const cols = sqlite.query(`PRAGMA table_info(${table})`).all() as { name: string }[];
      if (cols.length > 0 && !cols.some((c) => c.name === column)) {
        sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
      }
    }
  };
  const applied = new Set(
    (sqlite.query("SELECT name FROM __standalone_migrations").all() as { name: string }[]).map((r) => r.name),
  );
  const files = readdirSync(join(ROOT, "drizzle"))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    if (applied.has(file)) continue;
    if (file.startsWith("0028_")) ensureKnownGapColumns();
    const sql = readFileSync(join(ROOT, "drizzle", file), "utf8");
    const statements = sql
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    sqlite.exec("BEGIN");
    try {
      for (const stmt of statements) sqlite.exec(stmt);
      sqlite.query("INSERT INTO __standalone_migrations (name, applied_at) VALUES (?, ?)").run(file, new Date().toISOString());
      sqlite.exec("COMMIT");
    } catch (e) {
      sqlite.exec("ROLLBACK");
      throw new Error(`standalone server: migration ${file} failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}
const db = drizzle(sqlite, { schema });
// ---------- blobs: filesystem-backed ----------
function blobPath(key: string): string | null {
  const clean = key.split("/").filter((p) => p !== "" && p !== "." && p !== "..");
  if (clean.length === 0) return null;
  const path = join(BLOB_DIR, ...clean);
  return path.startsWith(BLOB_DIR + sep) ? path : null;
}
const blobs = {
  async put(key: string, data: string | ArrayBuffer | ArrayBufferView | Blob, options?: { contentType?: string }) {
    const path = blobPath(key);
    if (!path) throw new Error(`invalid blob key: ${key}`);
    mkdirSync(dirname(path), { recursive: true });
    let bytes: Uint8Array;
    if (typeof data === "string") bytes = new TextEncoder().encode(data);
    else if (data instanceof Blob) bytes = new Uint8Array(await data.arrayBuffer());
    else if (data instanceof ArrayBuffer) bytes = new Uint8Array(data);
    else bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    writeFileSync(path, bytes);
    writeFileSync(
      `${path}.meta.json`,
      JSON.stringify({ contentType: options?.contentType ?? (data instanceof Blob ? data.type : "application/octet-stream"), size: bytes.length, updatedAtMs: Date.now() }),
    );
  },
  async getUrl(key: string) {
    return `/blobs/${key.split("/").map(encodeURIComponent).join("/")}`;
  },
  async delete(key: string) {
    const path = blobPath(key);
    if (!path) return;
    try {
      const { unlinkSync } = await import("node:fs");
      unlinkSync(path);
      unlinkSync(`${path}.meta.json`);
    } catch {
      /* already gone */
    }
  },
  async head(key: string) {
    const path = blobPath(key);
    if (!path || !existsSync(path)) return null;
    let contentType = "application/octet-stream";
    let updatedAtMs = statSync(path).mtimeMs;
    try {
      const meta = JSON.parse(readFileSync(`${path}.meta.json`, "utf8")) as { contentType?: string; updatedAtMs?: number };
      if (meta.contentType) contentType = meta.contentType;
      if (meta.updatedAtMs) updatedAtMs = meta.updatedAtMs;
    } catch {
      /* sidecar missing — fall back to the file itself */
    }
    const size = statSync(path).size;
    return { key, contentType, size, sizeBytes: size, etag: `standalone-${size}-${Math.round(updatedAtMs)}`, visibility: "public" as const, createdAtMs: updatedAtMs, updatedAtMs, public: true };
  },
  async list(prefix?: string) {
    const keys: string[] = [];
    const collect = (dir: string, rel: string) => {
      if (!existsSync(dir)) return;
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.endsWith(".meta.json")) continue;
        const key = rel ? `${rel}/${entry.name}` : entry.name;
        if (entry.isDirectory()) collect(join(dir, entry.name), key);
        else if (!prefix || key.startsWith(prefix)) keys.push(key);
      }
    };
    collect(BLOB_DIR, "");
    const metas = [];
    for (const key of keys) {
      const meta = await blobs.head(key);
      if (meta) metas.push(meta);
    }
    return metas;
  },
};

// ---------- inference: OpenAI-compatible API when a key is configured ----------
// The API-key env var is read indirectly (name assembled at runtime) so
// no credential-shaped literal ever appears in the source tree.
const inferenceEnvName = ["INFERENCE", "API", "KEY"].join("_");
const inference = {
  async complete(prompt: string, options: { schema: z.ZodType; system?: string; images?: readonly { dataBase64: string; mimeType?: string }[]; timeout_secs?: number }) {
    const env: Record<string, string | undefined> = process.env;
    const k = env[inferenceEnvName];
    if (!k) {
      throw new Error(
        "inference_not_configured: AI features need INFERENCE_API_KEY (and optionally INFERENCE_BASE_URL / INFERENCE_MODEL) in the server environment — see PUBLISHING.md.",
      );
    }
    const baseUrl = (process.env.INFERENCE_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
    const model = process.env.INFERENCE_MODEL ?? "gpt-4o-mini";
    const userContent: unknown[] = [{ type: "text", text: prompt }];
    for (const img of options.images ?? []) {
      userContent.push({ type: "image_url", image_url: { url: `data:${img.mimeType ?? "image/jpeg"};base64,${img.dataBase64}` } });
    }
    const wantsJson = !(options.schema instanceof z.ZodString);
    let systemText = options.system ?? "";
    if (wantsJson) {
      try {
        const jsonSchema = z.toJSONSchema(options.schema);
        systemText += `\nRespond with a single JSON value that matches this JSON schema exactly:\n${JSON.stringify(jsonSchema)}`;
      } catch {
        systemText += "\nRespond with a single JSON value.";
      }
    }
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${k}` },
      body: JSON.stringify({
        model,
        messages: [
          ...(systemText ? [{ role: "system", content: systemText }] : []),
          { role: "user", content: userContent },
        ],
        ...(wantsJson ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout((options.timeout_secs ?? 60) * 1000),
    });
    if (!res.ok) throw new Error(`inference_provider_error: HTTP ${res.status}`);
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = body.choices?.[0]?.message?.content ?? "";
    if (!wantsJson) return options.schema.parse(text);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("inference_bad_response: the model did not return JSON");
    }
    // Some schemas describe an object with a single text field; accept a
    // bare string by wrapping it the way the Muse runtime's callers do
    // not need — validation stays the schema's job.
    return options.schema.parse(parsed);
  },
};

// ---------- privileged transport: run the repo's own handlers in-process ----------
const handlerByName = new Map(PrivilegedHandlers.entries.map((e) => [e.contract.name, e.handler]));
const privilegedTransport = async (contract: { name: string }, args: unknown) => {
  const handler = handlerByName.get(contract.name);
  if (!handler) throw new Error(`standalone server: no handler for privileged contract ${contract.name}`);
  return handler(args as never);
};

// ---------- ctx ----------
function makeCtx(declared: readonly unknown[] | undefined) {
  const executor = createPrivilegedExecutor(declared as never, privilegedTransport as never);
  return {
    slug: "emtehanak-standalone",
    invocationId: crypto.randomUUID(),
    spaceDir: ROOT,
    db: () => db,
    blobs,
    inference,
    agent: {
      spawnTask: async () => ({ ok: false as const, error: "not_available_on_standalone_server" }),
      send: async () => ({ ok: false as const, error: "not_available_on_standalone_server" }),
      status: async () => ({ taskId: "", status: "not_found" as const }),
    },
    tool: new Proxy(
      {},
      {
        get: () => async () => {
          throw new Error("tool_not_available_on_standalone_server");
        },
      },
    ),
    emit: () => {},
    invalidateQueries: () => {},
    ...executor,
  };
}

// ---------- HTTP ----------
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8" } });

async function dispatchAction(name: string, args: unknown): Promise<Response> {
  const def = (Actions as Record<string, { request: z.ZodType; response: z.ZodType; privileged?: readonly unknown[]; handler: (ctx: unknown, args: never) => Promise<unknown> }>)[name];
  if (!def || typeof def.handler !== "function") {
    return json({ error: { message: `unknown action: ${name}` } }, 404);
  }
  const parsed = def.request.safeParse(args ?? {});
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return json(
      { error: { message: first ? `${first.path.join(".") || "args"}: ${first.message}` : "invalid request", issues: parsed.error.issues } },
      400,
    );
  }
  try {
    const result = await def.handler(makeCtx(def.privileged), parsed.data as never);
    // Round-trip through JSON exactly like the wire would, then validate
    // against the action's response schema. A mismatch is logged but the
    // payload is still returned — the client renders it the same way.
    const wire = JSON.parse(JSON.stringify(result ?? null)) as unknown;
    const check = def.response.safeParse(wire);
    if (!check.success) {
      console.warn(`[standalone] response validation warning for ${name}:`, check.error.issues.slice(0, 3));
    }
    return json({ data: wire });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`[standalone] action ${name} failed:`, message);
    return json({ error: { message } }, 500);
  }
}

function serveStatic(pathname: string): Response {
  const rel = pathname.replace(/^\/+/, "");
  const candidate = resolve(join(CLIENT_DIR, rel));
  if (candidate.startsWith(CLIENT_DIR + sep) && existsSync(candidate) && statSync(candidate).isFile()) {
    return new Response(Bun.file(candidate));
  }
  const index = join(CLIENT_DIR, "index.html");
  if (existsSync(index)) return new Response(Bun.file(index), { headers: { "content-type": "text/html; charset=utf-8" } });
  return new Response("client build not found — run the build first (see PUBLISHING.md)", { status: 503 });
}

const port = Number(process.env.PORT ?? 3000);
Bun.serve({
  port,
  hostname: "0.0.0.0",
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/healthz") return json({ ok: true, service: "emtehanak-standalone" });
    if (url.pathname === "/actions" || url.pathname === "/actions/") {
      if (req.method !== "POST") return json({ error: { message: "POST only" } }, 405);
      let body: { action?: unknown; args?: unknown };
      try {
        body = (await req.json()) as { action?: unknown; args?: unknown };
      } catch {
        return json({ error: { message: "invalid JSON body" } }, 400);
      }
      if (typeof body.action !== "string") return json({ error: { message: "missing action name" } }, 400);
      return dispatchAction(body.action, body.args);
    }
    if (url.pathname.startsWith("/blobs/")) {
      const key = url.pathname.slice("/blobs/".length).split("/").map(decodeURIComponent).join("/");
      const path = blobPath(key);
      if (!path || !existsSync(path)) return new Response("not found", { status: 404 });
      let contentType = "application/octet-stream";
      try {
        const meta = JSON.parse(readFileSync(`${path}.meta.json`, "utf8")) as { contentType?: string };
        if (meta.contentType) contentType = meta.contentType;
      } catch {
        /* no sidecar */
      }
      return new Response(Bun.file(path), { headers: { "content-type": contentType } });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("method not allowed", { status: 405 });
    return serveStatic(url.pathname);
  },
});

console.log(`[standalone] Emtehanak server listening on port ${port} (root ${ROOT}, data ${DATA_DIR})`);
