import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
      <div className="text-center space-y-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/sokobot-logo.jpg" alt="SokoBot logo" width={96} height={96} className="mx-auto rounded-2xl" />
        <h1 className="text-3xl font-bold">SokoBot</h1>
        <p className="text-slate-400">Order local. Pay with MoMo. Delivered to you.</p>
        <div className="flex gap-3 justify-center">
          <Link href="/signup" className="inline-block bg-emerald-500 text-slate-900 font-bold px-6 py-3 rounded-lg">
            Create seller account
          </Link>
          <Link href="/login" className="inline-block border border-emerald-500 text-emerald-400 font-bold px-6 py-3 rounded-lg">
            Seller login
          </Link>
        </div>
      </div>
    </main>
  );
}
