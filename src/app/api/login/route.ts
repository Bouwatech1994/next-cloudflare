import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ensureSchema } from "@/db/bootstrap";
import { verifyPassword, signSession } from "@/lib/auth";

type ReqBody = { email?: string; password?: string };
type D1DatabaseLike = {
  prepare: (sql: string) => {
    bind: (...args: unknown[]) => {
      first: () => Promise<Record<string, unknown> | null>;
    };
  };
};

export async function POST(req: Request) {
  try {
    await ensureSchema();
    const body = (await req.json().catch(() => ({}))) as ReqBody;
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password) {
      return NextResponse.json({ error: "Entrées invalides" }, { status: 400 });
    }

    const ctx = getCloudflareContext() as unknown as { env: Record<string, unknown> };
    const db = ctx.env["DB"] as unknown as D1DatabaseLike;
    if (!db) {
      return NextResponse.json({ error: "Base D1 non configurée" }, { status: 500 });
    }

    const row = await db
      .prepare("SELECT id, password_hash, password_salt FROM users WHERE email = ?")
      .bind(email)
      .first();
    if (!row || typeof row.id !== "string" || typeof row.password_hash !== "string" || typeof row.password_salt !== "string") {
      return NextResponse.json({ error: "Identifiants invalides" }, { status: 401 });
    }

    const ok = await verifyPassword(password, row.password_salt, row.password_hash);
    if (!ok) {
      return NextResponse.json({ error: "Identifiants invalides" }, { status: 401 });
    }

    const now = Date.now();
    const token = await signSession({ uid: row.id, email, exp: now + 7 * 24 * 60 * 60 * 1000 });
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
