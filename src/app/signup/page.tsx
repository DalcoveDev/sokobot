"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data?.error ?? "Signup failed");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
      <form onSubmit={submit} className="bg-slate-900 p-6 rounded-lg w-full max-w-sm space-y-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/sokobot-logo.jpg" alt="SokoBot" width={64} height={64} className="mx-auto rounded-xl mb-2" />
        <h1 className="text-2xl font-bold">Create SokoBot Seller Account</h1>
        <input className="w-full p-2 rounded bg-slate-800" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="w-full p-2 rounded bg-slate-800" placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="w-full p-2 rounded bg-slate-800" placeholder="Password (min 6)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p className="text-red-400 text-sm">{error}</p>}
        <button className="w-full bg-emerald-500 text-slate-900 font-bold py-2 rounded">Create account</button>
        <p className="text-sm text-slate-400 text-center">
          Already have an account? <Link href="/login" className="text-emerald-400">Log in</Link>
        </p>
      </form>
    </main>
  );
}
