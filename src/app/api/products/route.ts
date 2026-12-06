import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { z } from "zod";

const schema = z.object({
  shopId: z.string().min(1),
  name: z.string().min(1),
  price: z.number().int().nonnegative(),
  unit: z.string().optional(),
  inStock: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const shopId = req.nextUrl.searchParams.get("shopId");
  if (shopId) {
    const shop = await prisma.shop.findFirst({ where: { id: shopId, ownerId: user.id } });
    if (!shop) return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const products = await prisma.product.findMany({
    where: shopId ? { shopId } : { shop: { ownerId: user.id } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(products);
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const json = await req.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const shop = await prisma.shop.findFirst({ where: { id: parsed.data.shopId, ownerId: user.id } });
  if (!shop) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const product = await prisma.product.create({ data: parsed.data });
  return NextResponse.json(product, { status: 201 });
}
