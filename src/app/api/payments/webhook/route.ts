import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const payload = await req.json().catch(() => null);
  const txRef = payload?.data?.tx_ref as string | undefined;
  const status = payload?.data?.status as string | undefined;
  if (!txRef) return NextResponse.json({ ok: true });

  const payment = await prisma.payment.findUnique({ where: { providerRef: txRef } });
  if (!payment) return NextResponse.json({ ok: true });

  if (status === "successful") {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "success" } });
    await prisma.order.update({ where: { id: payment.orderId }, data: { status: "paid" } });
  } else {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "failed" } });
  }
  return NextResponse.json({ ok: true });
}
