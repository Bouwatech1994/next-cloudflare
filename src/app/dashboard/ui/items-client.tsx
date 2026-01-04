"use client";
import { useEffect, useState } from "react";

type Item = { id: string; title: string; description?: string; created_at: number };

export default function ItemsClient() {
  const [items, setItems] = useState<Item[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const res = await fetch("/api/items", { credentials: "include" });
      const data = (await res.json()) as { items?: Item[]; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Erreur");
      } else {
        setItems(Array.isArray(data.items) ? data.items as Item[] : []);
      }
    } catch {
      setError("Erreur réseau");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title, description }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Erreur");
      } else {
        setTitle("");
        setDescription("");
        await load();
      }
    } catch {
      setError("Erreur réseau");
    } finally {
      setLoading(false);
    }
  }

  async function onUpdate(id: string, patch: { title?: string; description?: string }) {
    if (!((patch.title ?? "").trim() || (patch.description ?? "").trim())) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/items/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Erreur");
      } else {
        await load();
      }
    } catch {
      setError("Erreur réseau");
    } finally {
      setLoading(false);
    }
  }

  async function onDelete(id: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/items/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Erreur");
      } else {
        await load();
      }
    } catch {
      setError("Erreur réseau");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onCreate} className="flex flex-col gap-2">
        <input
          className="rounded border p-2"
          placeholder="Nouveau titre"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <textarea
          className="rounded border p-2"
          placeholder="Description (optionnel)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
        />
        <button type="submit" disabled={loading} className="rounded bg-blue-600 text-white px-4 py-2 disabled:opacity-50">
          Ajouter
        </button>
      </form>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.id} className="space-y-2 rounded border p-2">
            <input
              className="w-full rounded border p-2"
              defaultValue={it.title}
              onBlur={(e) => onUpdate(it.id, { title: e.target.value })}
            />
            <textarea
              className="w-full rounded border p-2"
              defaultValue={it.description ?? ""}
              rows={2}
              placeholder="Description"
              onBlur={(e) => onUpdate(it.id, { description: e.target.value })}
            />
            <div className="flex justify-end">
              <button
                onClick={() => onDelete(it.id)}
                className="rounded bg-gray-200 px-3 py-2"
                disabled={loading}
              >
                Supprimer
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
