import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="flex">
        <aside className="w-56 border-r border-slate-800 p-4 space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/sokobot-logo.jpg" alt="SokoBot" width={48} height={48} className="rounded-lg mb-2" />
          <h2 className="font-bold text-lg mb-4">SokoBot</h2>
          <p className="text-xs text-slate-400 mb-4 truncate">{user.email}</p>
          <nav className="flex flex-col gap-2 text-sm">
            <Link href="/dashboard" className="hover:text-emerald-400">Orders</Link>
            <Link href="/dashboard/shops" className="hover:text-emerald-400">Shops</Link>
            <Link href="/dashboard/products" className="hover:text-emerald-400">Products</Link>
            <Link href="/dashboard/access" className="hover:text-emerald-400">Bot access</Link>
          </nav>
          <div className="pt-4 mt-4 border-t border-slate-800">
            <LogoutButton />
          </div>
        </aside>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
