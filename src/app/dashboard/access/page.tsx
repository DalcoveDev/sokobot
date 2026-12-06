import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

const BOT_NUMBER = process.env.WHATSAPP_BOT_NUMBER ?? process.env.WHATSAPP_PHONE_NUMBER_ID ?? "250788000000";

export default async function AccessPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const shops = await prisma.shop.findMany({ where: { ownerId: user.id }, orderBy: { createdAt: "desc" } });

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Bot access</h1>
      <p className="text-slate-400 mb-6 text-sm">
        Share these links/QR codes with buyers. They open WhatsApp with a pre-filled message for your shop.
      </p>
      {shops.length === 0 && <p className="text-slate-400">Create a shop first.</p>}
      <div className="space-y-6">
        {shops.map((shop) => {
          const text = encodeURIComponent(`Hi SokoBot, I want to order from ${shop.name}`);
          const link = `https://wa.me/${BOT_NUMBER}?text=${text}`;
          const qr = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(link)}`;
          return (
            <div key={shop.id} className="bg-slate-900 p-4 rounded-lg">
              <h2 className="font-bold mb-2">{shop.name}</h2>
              <p className="text-xs text-slate-400 mb-3">Shop ID: {shop.id}</p>
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt="QR code" width={160} height={160} className="rounded bg-white p-2" />
                <div className="space-y-2">
                  <a href={link} target="_blank" rel="noreferrer" className="inline-block bg-emerald-500 text-slate-900 font-bold px-4 py-2 rounded">
                    Open WhatsApp
                  </a>
                  <p className="text-xs text-slate-400 break-all max-w-xs">{link}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
