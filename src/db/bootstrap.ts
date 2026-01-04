import { getCloudflareContext } from "@opennextjs/cloudflare";

export async function ensureSchema() {
  const ctx = getCloudflareContext() as unknown as { env: Record<string, unknown> };
  const d1 = ctx.env["DB"] as unknown as D1Database | undefined;
  if (!d1) return;
  await d1.batch([
    d1.prepare(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )`),
    d1.prepare(`CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    )`),
    d1.prepare(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`),
    d1.prepare(`CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`),
    d1.prepare(`CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      created_at INTEGER NOT NULL
    )`),
    d1.prepare(`CREATE INDEX IF NOT EXISTS idx_items_user ON items(user_id)`),
  ]);
  try {
    await d1.prepare(`ALTER TABLE items ADD COLUMN description TEXT`).run();
  } catch {
    // ignore if column already exists
  }
}
