import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const orders = await prisma.order.findMany({
    where: { shop: { ownerId: user.id } },
    include: { shop: true, customer: true, items: { include: { product: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Orders</h1>
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-slate-700 text-left">
              <th className="p-2">Shop</th>
              <th className="p-2">Customer</th>
              <th className="p-2">Items</th>
              <th className="p-2">Total</th>
              <th className="p-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-b border-slate-800">
                <td className="p-2">{o.shop.name}</td>
                <td className="p-2">{o.customer.name ?? o.customer.phone}</td>
                <td className="p-2">{o.items.map((i) => `${i.product.name} x${i.qty}`).join(", ")}</td>
                <td className="p-2">{o.total} RWF</td>
                <td className="p-2">{o.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
