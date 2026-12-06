import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const shop = await prisma.shop.findFirst({ where: { id, ownerId: user.id } });
  if (!shop) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.shop.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
