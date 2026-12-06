"use client";
import { useEffect, useState } from "react";

type Shop = { id: string; name: string; phone: string; ownerPhone: string; area?: string };

export default function ShopsPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [form, setForm] = useState({ name: "", phone: "", ownerPhone: "", area: "" });

  async function load() {
    const res = await fetch("/api/shops");
    setShops(await res.json());
  }
  useEffect(() => { load(); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/shops", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    setForm({ name: "", phone: "", ownerPhone: "", area: "" });
    load();
  }

  async function remove(id: string) {
    await fetch(`/api/shops/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Shops</h1>
      <form onSubmit={create} className="bg-slate-900 p-4 rounded-lg mb-6 grid gap-3 max-w-md">
        <input className="p-2 rounded bg-slate-800" placeholder="Shop name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input className="p-2 rounded bg-slate-800" placeholder="Shop WhatsApp number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
        <input className="p-2 rounded bg-slate-800" placeholder="Owner phone" value={form.ownerPhone} onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })} required />
        <input className="p-2 rounded bg-slate-800" placeholder="Area (e.g. Kigali)" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
        <button className="bg-emerald-500 text-slate-900 font-bold py-2 rounded">Add shop</button>
      </form>
      <ul className="space-y-2">
        {shops.map((s) => (
          <li key={s.id} className="bg-slate-900 p-3 rounded flex justify-between items-center">
            <span>{s.name} — {s.phone} {s.area && `(${s.area})`}</span>
            <button onClick={() => remove(s.id)} className="text-red-400 text-sm">Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
