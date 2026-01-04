import { cookies } from "next/headers";
import Link from "next/link";
import ItemsClient from "./ui/items-client";
import { verifySession } from "@/lib/auth";

export default async function DashboardPage() {
  const token = (await cookies()).get("session")?.value;
  let data: { email?: string } | null = null;
  if (token) {
    data = await verifySession(token);
  }
  return (
    <div className="max-w-2xl mx-auto p-6 space-y-4">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      {data ? (
        <>
          <p>Connecté en tant que {data.email}</p>
          <ItemsClient />
        </>
      ) : (
        <p>
          Veuillez vous connecter. <Link href="/login" className="text-blue-600 hover:underline">Se connecter</Link>
        </p>
      )}
      <p>
        <Link href="/" className="text-blue-600 hover:underline">Accueil</Link>
      </p>
    </div>
  );
}
