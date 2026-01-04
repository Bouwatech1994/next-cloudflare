import Image from "next/image";
import Link from "next/link";

export default function Home() {
	return (
		 <div className="max-w-2xl mx-auto p-6 space-y-4">
			<h1 className="text-2xl font-semibold">Hello World</h1>
			<p className="text-sm">
				<Link href="/register" className="text-blue-600 hover:underline">Créer un compte</Link> ·{" "}
				<Link href="/login" className="text-blue-600 hover:underline">Se connecter</Link>
			</p>
		</div>
	);
}
