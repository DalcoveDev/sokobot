"use client";
import { useEffect, useState } from "react";

type Shop = { id: string; name: string };
type Product = { id: string; name: string; price: number; unit: string; inStock: boolean; shopId: string };

export default function ProductsPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopId, setShopId] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState({ name: "", price: 0, unit: "pcs", inStock: true });

  useEffect(() => {
    fetch("/api/shops").then((r) => r.json()).then(setShops);
  }, []);

  useEffect(() => {
    if (!shopId) return;
    fetch(`/api/products?shopId=${shopId}`).then((r) => r.json()).then(setProducts);
  }, [shopId]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/products", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ shopId, ...form }) });
    setForm({ name: "", price: 0, unit: "pcs", inStock: true });
    const res = await fetch(`/api/products?shopId=${shopId}`);
    setProducts(await res.json());
  }

  async function remove(id: string) {
    await fetch(`/api/products/${id}`, { method: "DELETE" });
    const res = await fetch(`/api/products?shopId=${shopId}`);
    setProducts(await res.json());
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Products</h1>
      <select className="p-2 rounded bg-slate-800 mb-4" value={shopId} onChange={(e) => setShopId(e.target.value)}>
        <option value="">Select shop</option>
        {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>

      {shopId && (
        <>
          <form onSubmit={create} className="bg-slate-900 p-4 rounded-lg mb-6 grid gap-3 max-w-md">
            <input className="p-2 rounded bg-slate-800" placeholder="Product name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input type="number" className="p-2 rounded bg-slate-800" placeholder="Price (RWF)" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} required />
            <input className="p-2 rounded bg-slate-800" placeholder="Unit (pcs/kg/l)" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.inStock} onChange={(e) => setForm({ ...form, inStock: e.target.checked })} />
              In stock
            </label>
            <button className="bg-emerald-500 text-slate-900 font-bold py-2 rounded">Add product</button>
          </form>

          <ul className="space-y-2">
            {products.map((p) => (
              <li key={p.id} className="bg-slate-900 p-3 rounded flex justify-between items-center">
                <span>{p.name} — {p.price} RWF/{p.unit} {p.inStock ? "" : "(out of stock)"}</span>
                <button onClick={() => remove(p.id)} className="text-red-400 text-sm">Delete</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
