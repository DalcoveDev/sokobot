const TOKEN = process.env.WHATSAPP_TOKEN ?? "";
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID ?? "";

export async function sendText(to: string, body: string) {
  if (!TOKEN || !PHONE_NUMBER_ID) {
    console.log("[whatsapp stub] to", to, body);
    return;
  }
  await fetch(`https://graph.facebook.com/v20.0/${PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body } }),
  });
}

export function verifyToken(t: string | null) {
  return t === (process.env.WHATSAPP_VERIFY_TOKEN ?? "");
}
