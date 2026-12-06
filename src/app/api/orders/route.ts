import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { z } from "zod";

const itemSchema = z.object({ productId: z.string().min(1), qty: z.number().int().positive() });

const schema = z.object({
  shopId: z.string().min(1),
  customerPhone: z.string().min(6),
  customerName: z.string().optional(),
  address: z.string().optional(),
  items: z.array(itemSchema).min(1),
  deliveryFee: z.number().int().nonnegative().optional(),
});

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const shopId = req.nextUrl.searchParams.get("shopId");
  const where = shopId
    ? { shopId, shop: { ownerId: user.id } }
    : { shop: { ownerId: user.id } };
  const orders = await prisma.order.findMany({
    where,
    include: { items: { include: { product: true } }, customer: true, shop: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(orders);
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await req.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const shop = await prisma.shop.findFirst({ where: { id: parsed.data.shopId, ownerId: user.id } });
  if (!shop) return NextResponse.json({ error: "Shop not found" }, { status: 404 });

  const productIds = [...new Set(parsed.data.items.map((i) => i.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, shopId: parsed.data.shopId },
  });
  if (products.length !== productIds.length) {
    return NextResponse.json({ error: "Unknown product" }, { status: 400 });
  }
  const priceMap = new Map(products.map((p: { id: string; price: number }) => [p.id, p.price]));
  const total = parsed.data.items.reduce((sum: number, i: { productId: string; qty: number }) => sum + ((priceMap.get(i.productId) ?? 0) as number) * i.qty, 0);
  const deliveryFee = parsed.data.deliveryFee ?? 0;

  const customer = await prisma.customer.upsert({
    where: { phone: parsed.data.customerPhone },
    update: { name: parsed.data.customerName, address: parsed.data.address },
    create: { phone: parsed.data.customerPhone, name: parsed.data.customerName, address: parsed.data.address },
  });

  const order = await prisma.order.create({
    data: {
      shopId: parsed.data.shopId,
      customerId: customer.id,
      total: total + deliveryFee,
      deliveryFee,
      items: {
        create: parsed.data.items.map((i) => ({
          productId: i.productId,
          qty: i.qty,
          price: (priceMap.get(i.productId) ?? 0) as number,
        })),
      },
    },
  });

  return NextResponse.json(order, { status: 201 });
}
