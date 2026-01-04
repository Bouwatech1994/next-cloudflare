import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { verifySession } from "@/lib/auth";
import { ensureSchema } from "@/db/bootstrap";

type D1DatabaseLike = {
  prepare: (sql: string) => {
    bind: (...args: unknown[]) => {
      run: () => Promise<unknown>;
    };
  };
};

export async function PUT(req: Request, context: unknown) {
  const { params } = context as { params: { id: string } };
  await ensureSchema();
  const token = (await cookies()).get("session")?.value;
  if (!token) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  const session = await verifySession(token);
  if (!session || typeof session.uid !== "string") {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { title?: string; description?: string };
  const title = typeof body.title === "string" ? body.title.trim() : undefined;
  const description = typeof body.description === "string" ? body.description.trim() : undefined;
  const sets: string[] = [];
  const binds: unknown[] = [];
  if (typeof title === "string") {
    sets.push("title = ?");
    binds.push(title);
  }
  if (typeof description === "string") {
    sets.push("description = ?");
    binds.push(description);
  }
  if (sets.length === 0) return NextResponse.json({ error: "Rien à mettre à jour" }, { status: 400 });
  const ctx = getCloudflareContext() as unknown as { env: Record<string, unknown> };
  const db = ctx.env["DB"] as unknown as D1DatabaseLike;
  const sql = `UPDATE items SET ${sets.join(", ")} WHERE id = ? AND user_id = ?`;
  binds.push(params.id, session.uid);
  await db.prepare(sql).bind(...binds).run();
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, context: unknown) {
  const { params } = context as { params: { id: string } };
  await ensureSchema();
  const token = (await cookies()).get("session")?.value;
  if (!token) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  const session = await verifySession(token);
  if (!session || typeof session.uid !== "string") {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  const ctx = getCloudflareContext() as unknown as { env: Record<string, unknown> };
  const db = ctx.env["DB"] as unknown as D1DatabaseLike;
  await db.prepare("DELETE FROM items WHERE id = ? AND user_id = ?").bind(params.id, session.uid).run();
  return NextResponse.json({ ok: true });
}
