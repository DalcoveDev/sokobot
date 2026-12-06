const SECRET = process.env.FLUTTERWAVE_SECRET_KEY ?? "";

export async function createPaymentLink(params: {
  txRef: string;
  amount: number;
  customerPhone: string;
  customerName?: string;
  redirectUrl?: string;
}) {
  if (!SECRET) return null;
  try {
    const res = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: { Authorization: `Bearer ${SECRET}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        tx_ref: params.txRef,
        amount: params.amount,
        currency: "RWF",
        redirect_url: params.redirectUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
        customer: { phonenumber: params.customerPhone, name: params.customerName ?? "SokoBot Customer" },
        customizations: { title: "SokoBot Order", description: "Pay for your order" },
      }),
    });
    const data = await res.json();
    return (data?.data?.link as string) ?? null;
  } catch {
    return null;
  }
}
