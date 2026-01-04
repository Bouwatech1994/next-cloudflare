import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ensureSchema } from "@/db/bootstrap";
import { hashPassword, signSession } from "@/lib/auth";

type ReqBody = { email?: string; password?: string };
type D1DatabaseLike = {
  prepare: (sql: string) => {
    bind: (...args: unknown[]) => {
      first: () => Promise<Record<string, unknown> | null>;
      run: () => Promise<unknown>;
    };
    run: () => Promise<unknown>;
  };
};

export async function POST(req: Request) {
  try {
    await ensureSchema();
    const body = (await req.json().catch(() => ({}))) as ReqBody;
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password || !email.includes("@") || password.length < 8) {
      return NextResponse.json({ error: "Entrées invalides" }, { status: 400 });
    }

    const ctx = getCloudflareContext() as unknown as { env: Record<string, unknown> };
    const db = ctx.env["DB"] as unknown as D1DatabaseLike;
    if (!db) {
      return NextResponse.json({ error: "Base D1 non configurée" }, { status: 500 });
    }

    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, password_salt TEXT NOT NULL, created_at INTEGER NOT NULL)"
      )
      .run();
    await db
      .prepare(
        "CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)"
      )
      .run();

    const existing = await db.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
    if (existing && existing.id) {
      return NextResponse.json({ error: "Email déjà utilisé" }, { status: 409 });
    }

    const id = crypto.randomUUID();
    const { hash, salt } = await hashPassword(password);
    const now = Date.now();
    await db
      .prepare(
        "INSERT INTO users (id, email, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?)"
      )
      .bind(id, email, hash, salt, now)
      .run();

    const token = await signSession({ uid: id, email, exp: now + 7 * 24 * 60 * 60 * 1000 });
    const res = NextResponse.json({ ok: true });
    res.cookies.set("session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
