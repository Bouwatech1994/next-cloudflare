import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { verifySession } from "@/lib/auth";
import { ensureSchema } from "@/db/bootstrap";

type D1DatabaseLike = {
  prepare: (sql: string) => {
    bind: (...args: unknown[]) => {
      all: () => Promise<{ results?: unknown[] }>;
      run: () => Promise<unknown>;
      first: () => Promise<Record<string, unknown> | null>;
    };
  };
};

export async function GET() {
  await ensureSchema();
  const token = (await cookies()).get("session")?.value;
  if (!token) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  const session = await verifySession(token);
  if (!session || typeof session.uid !== "string") {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  const ctx = getCloudflareContext() as unknown as { env: Record<string, unknown> };
  const db = ctx.env["DB"] as unknown as D1DatabaseLike;
  const rows = await db
    .prepare("SELECT id, title, description, created_at FROM items WHERE user_id = ? ORDER BY created_at DESC")
    .bind(session.uid)
    .all();
  const items = Array.isArray(rows.results) ? rows.results : [];
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  await ensureSchema();
  const token = (await cookies()).get("session")?.value;
  if (!token) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  const session = await verifySession(token);
  if (!session || typeof session.uid !== "string") {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { title?: string; description?: string };
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  if (!title) return NextResponse.json({ error: "Titre requis" }, { status: 400 });
  const ctx = getCloudflareContext() as unknown as { env: Record<string, unknown> };
  const db = ctx.env["DB"] as unknown as D1DatabaseLike;
  const id = crypto.randomUUID();
  const now = Date.now();
  await db
    .prepare("INSERT INTO items (id, user_id, title, description, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(id, session.uid, title, description, now)
    .run();
  return NextResponse.json({ ok: true, id });
}
