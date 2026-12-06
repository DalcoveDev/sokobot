import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendText } from "@/lib/whatsapp";
import { createPaymentLink } from "@/lib/flutterwave";

type CartItem = { productId: string; name: string; price: number; qty: number };
type ChatData = { shopId?: string; shopName?: string; cart: CartItem[]; address?: string; orderId?: string };

const DELIVERY_FEE = 1000;

async function getState(phone: string) {
  const row = await prisma.chatState.findUnique({ where: { phone } });
  if (!row) {
    const created = await prisma.chatState.create({ data: { phone, state: "IDLE", data: "{}" } });
    return { state: created.state, data: {} as ChatData };
  }
  let data: ChatData = { cart: [] };
  try { data = { cart: [], ...JSON.parse(row.data) }; } catch { data = { cart: [] }; }
  if (!data.cart) data.cart = [];
  return { state: row.state, data };
}

async function saveState(phone: string, state: string, data: ChatData) {
  await prisma.chatState.upsert({
    where: { phone },
    update: { state, data: JSON.stringify(data) },
    create: { phone, state, data: JSON.stringify(data) },
  });
}

function cartTotal(cart: CartItem[]) {
  return cart.reduce((s, i) => s + i.price * i.qty, 0);
}

function formatCart(cart: CartItem[]) {
  if (cart.length === 0) return "Your cart is empty.";
  const lines = cart.map((i, idx) => `${idx + 1}. ${i.name} x${i.qty} = ${i.price * i.qty} RWF`);
  return lines.join("\n") + `\nSubtotal: ${cartTotal(cart)} RWF`;
}

async function listShops(phone: string) {
  const shops = await prisma.shop.findMany({ orderBy: { createdAt: "desc" }, take: 10 });
  if (shops.length === 0) {
    await sendText(phone, "No shops available yet. Please check back later.");
    return;
  }
  const lines = shops.map((s: { name: string; area: string | null }, i: number) => `${i + 1}. ${s.name}${s.area ? ` (${s.area})` : ""}`);
  await sendText(phone, `Available shops:\n${lines.join("\n")}\n\nReply with a number to browse.`);
}

async function listProducts(phone: string, shopId: string) {
  const products = await prisma.product.findMany({ where: { shopId }, orderBy: { createdAt: "desc" } });
  if (products.length === 0) {
    await sendText(phone, "This shop has no products yet. Reply 'shops' to choose another.");
    return;
  }
  const lines = products.map((p: { name: string; price: number; unit: string; inStock: boolean }, i: number) => `${i + 1}. ${p.name} - ${p.price} RWF/${p.unit} ${p.inStock ? "✅" : "❌ out of stock"}`);
  await sendText(phone, `Products:\n${lines.join("\n")}\n\nReply like '1 x2' to add. 'cart' to view cart, 'checkout' to finish.`);
}

async function handleMessage(from: string, rawText: string) {
  const text = (rawText || "").trim();
  const lower = text.toLowerCase();

  // Global commands
  if (lower === "shops") {
    await saveState(from, "BROWSING_SHOPS", { cart: [] });
    await listShops(from);
    return;
  }

  if (lower === "reset" || lower === "start" || lower === "hi" || lower === "hello" || lower === "menu") {
    await saveState(from, "IDLE", { cart: [] });
    await sendText(from, "Muraho! 🛒 Welcome to SokoBot.\nReply 'shops' to see stores, or 'help' for commands.");
    return;
  }

  if (lower === "help") {
    await sendText(from, "Commands:\nshops - list shops\n<shop number> - browse shop\n<product number> x<qty> - add to cart\ncart - view cart\ncheckout - place order\nstatus <orderId> - check order\ncancel - cancel current order\nreset - restart");
    return;
  }

  const { state, data } = await getState(from);

  // Global status check
  if (lower.startsWith("status")) {
    const parts = lower.split(/\s+/);
    const orderId = parts[1] || data.orderId;
    if (!orderId) {
      await sendText(from, "No recent order. Use 'status <orderId>'.");
      return;
    }
    const order = await prisma.order.findUnique({ where: { id: orderId }, include: { shop: true } });
    if (!order) {
      await sendText(from, "Order not found.");
      return;
    }
    await sendText(from, `Order ${order.id}\nShop: ${order.shop.name}\nStatus: ${order.status}\nTotal: ${order.total} RWF`);
    return;
  }

  if (lower === "cancel" && state === "AWAITING_PAYMENT" && data.orderId) {
    await prisma.order.update({ where: { id: data.orderId }, data: { status: "cancelled" } }).catch(() => {});
    await saveState(from, "IDLE", { cart: [] });
    await sendText(from, "Order cancelled. Reply 'shops' to start again.");
    return;
  }

  switch (state) {
    case "IDLE": {
      if (lower === "shops") {
        await saveState(from, "BROWSING_SHOPS", { cart: [] });
        await listShops(from);
      } else {
        await sendText(from, "Reply 'shops' to see stores, or 'help' for commands.");
      }
      break;
    }
    case "BROWSING_SHOPS": {
      if (lower === "shops") { await listShops(from); break; }
      const idx = parseInt(lower, 10);
      if (!isNaN(idx)) {
        const shops = await prisma.shop.findMany({ orderBy: { createdAt: "desc" }, take: 10 });
        const shop = shops[idx - 1];
        if (!shop) { await sendText(from, "Invalid shop number. Try again."); break; }
        const cart = data.shopId && data.shopId !== shop.id ? [] : (data.cart ?? []);
        await saveState(from, "BROWSING_PRODUCTS", { shopId: shop.id, shopName: shop.name, cart });
        await sendText(from, `Selected: ${shop.name}`);
        await listProducts(from, shop.id);
      } else {
        await sendText(from, "Reply with a shop number, or 'shops' to list.");
      }
      break;
    }
    case "BROWSING_PRODUCTS": {
      if (!data.shopId) {
        await saveState(from, "IDLE", { cart: [] });
        await sendText(from, "No shop selected. Reply 'shops' to start.");
        break;
      }
      if (lower === "cancel") {
        await saveState(from, "IDLE", { cart: [] });
        await sendText(from, "Cancelled. Reply 'shops' to start again.");
        break;
      }
      if (lower === "shops") {
        await saveState(from, "BROWSING_SHOPS", { cart: data.cart ?? [] });
        await listShops(from); break;
      }
      if (lower === "cart") {
        await saveState(from, "CART", data);
        await sendText(from, formatCart(data.cart ?? []) + "\n\nReply 'checkout' to pay, 'more' to add, 'remove <n>' to remove.");
        break;
      }
      if (lower === "checkout") {
        if ((data.cart ?? []).length === 0) { await sendText(from, "Cart is empty. Add items first."); break; }
        await saveState(from, "CHECKOUT_ADDRESS", data);
        await sendText(from, "Please send your delivery address.");
        break;
      }
      if (lower === "more") { await listProducts(from, data.shopId!); break; }

      // parse product selection
      const m = text.match(/^(\d+)\s*(?:[x*]\s*)?(\d+)?$/i);
      if (m) {
        const pIdx = parseInt(m[1], 10);
        const qty = m[2] ? parseInt(m[2], 10) : 1;
        if (qty < 1) { await sendText(from, "Quantity must be at least 1."); break; }
        const products = await prisma.product.findMany({ where: { shopId: data.shopId }, orderBy: { createdAt: "desc" } });
        const product = products[pIdx - 1];
        if (!product) { await sendText(from, "Invalid product number."); break; }
        if (!product.inStock) { await sendText(from, `${product.name} is out of stock.`); break; }

        const cart = data.cart ?? [];
        const existing = cart.find((i) => i.productId === product.id);
        if (existing) existing.qty += qty;
        else cart.push({ productId: product.id, name: product.name, price: product.price, qty });

        await saveState(from, "BROWSING_PRODUCTS", { ...data, cart });
        await sendText(from, `Added ${product.name} x${qty}.\n${formatCart(cart)}\n\nReply 'more', 'cart', or 'checkout'.`);
      } else {
        await sendText(from, "Reply like '1 x2' to add, 'cart', 'checkout', or 'shops'.");
      }
      break;
    }
    case "CART": {
      if (lower === "cancel") {
        await saveState(from, "IDLE", { cart: [] });
        await sendText(from, "Cart cleared. Reply 'shops' to start again.");
        break;
      }
      if (lower === "checkout") {
        if ((data.cart ?? []).length === 0) { await sendText(from, "Cart is empty. Add items first."); break; }
        await saveState(from, "CHECKOUT_ADDRESS", data);
        await sendText(from, "Please send your delivery address.");
        break;
      }
      if (lower === "more") {
        await saveState(from, "BROWSING_PRODUCTS", data);
        await listProducts(from, data.shopId!);
        break;
      }
      if (lower === "shops") {
        await saveState(from, "BROWSING_SHOPS", { cart: [] });
        await listShops(from);
        break;
      }
      if (lower === "clear") {
        await saveState(from, "CART", { ...data, cart: [] });
        await sendText(from, "Cart cleared.");
        break;
      }
      const rm = lower.match(/^remove\s+(\d+)$/);
      if (rm) {
        const idx = parseInt(rm[1], 10) - 1;
        const cart = data.cart ?? [];
        if (idx >= 0 && idx < cart.length) {
          const removed = cart.splice(idx, 1)[0];
          await saveState(from, "CART", { ...data, cart });
          await sendText(from, `Removed ${removed.name}. ${formatCart(cart)}`);
        } else {
          await sendText(from, "Invalid item number.");
        }
        break;
      }
      await sendText(from, `${formatCart(data.cart ?? [])}\n\nReply 'checkout', 'more', 'remove <n>', 'clear', or 'shops'.`);
      break;
    }
    case "CHECKOUT_ADDRESS": {
      if (lower === "cancel") {
        await saveState(from, "CART", data);
        await sendText(from, "Checkout cancelled. " + formatCart(data.cart ?? []));
        break;
      }
      if (!text) { await sendText(from, "Please send your delivery address."); break; }
      const newData = { ...data, address: text };
      await saveState(from, "CHECKOUT_CONFIRM", newData);
      const subtotal = cartTotal(newData.cart ?? []);
      await sendText(from, `Delivery to: ${text}\n\n${formatCart(newData.cart ?? [])}\nDelivery fee: ${DELIVERY_FEE} RWF\nTotal: ${subtotal + DELIVERY_FEE} RWF\n\nReply 'confirm' to pay, or 'cancel'.`);
      break;
    }
    case "CHECKOUT_CONFIRM": {
      if (lower === "cancel") {
        await saveState(from, "CART", data);
        await sendText(from, "Checkout cancelled. " + formatCart(data.cart ?? []));
        break;
      }
      if (lower === "confirm" || lower === "yes" || lower === "pay") {
        // stock conflict check
        const cart = data.cart ?? [];
        const products = await prisma.product.findMany({ where: { id: { in: cart.map((i) => i.productId) } } });
        const pMap = new Map(products.map((p) => [p.id, p]));
        const conflicts: string[] = [];
        for (const item of cart) {
          const p = pMap.get(item.productId);
          if (!p || !p.inStock) conflicts.push(item.name);
        }
        if (conflicts.length > 0) {
          const newCart = cart.filter((i) => !conflicts.includes(i.name));
          await saveState(from, "CART", { ...data, cart: newCart });
          await sendText(from, `Out of stock: ${conflicts.join(", ")}. Removed from cart.\n${formatCart(newCart)}\n\nReply 'checkout' when ready.`);
          break;
        }

        // create customer
        const customer = await prisma.customer.upsert({
          where: { phone: from },
          update: { address: data.address },
          create: { phone: from, address: data.address },
        });

        const subtotal = cartTotal(cart);
        const total = subtotal + DELIVERY_FEE;
        const order = await prisma.order.create({
          data: {
            shopId: data.shopId!,
            customerId: customer.id,
            total,
            deliveryFee: DELIVERY_FEE,
            items: {
              create: cart.map((i) => ({ productId: i.productId, qty: i.qty, price: i.price })),
            },
          },
        });

        const txRef = `SOKO-${order.id}`;
        await prisma.payment.create({
          data: { orderId: order.id, providerRef: txRef, amount: total, status: "pending" },
        });

        const link = await createPaymentLink({ txRef, amount: total, customerPhone: from, redirectUrl: process.env.NEXT_PUBLIC_APP_URL });

        await saveState(from, "AWAITING_PAYMENT", { ...data, orderId: order.id, cart: [] });

        if (link) {
          await sendText(from, `Order created: ${order.id}\nTotal: ${total} RWF\nPay here: ${link}\n\nAfter payment, reply 'status' to check.`);
        } else {
          await sendText(from, `Order created: ${order.id}\nTotal: ${total} RWF\nPay via MoMo to ${process.env.WHATSAPP_BOT_NUMBER ?? "our number"} with reference ${txRef}.\n\nAfter payment, reply 'status'.`);
        }
        break;
      }
      await sendText(from, "Reply 'confirm' to pay or 'cancel'.");
      break;
    }
    case "AWAITING_PAYMENT": {
      if (lower === "status") {
        const orderId = data.orderId;
        if (!orderId) { await sendText(from, "No pending order."); break; }
        const order = await prisma.order.findUnique({ where: { id: orderId } });
        if (!order) { await sendText(from, "Order not found."); break; }
        await sendText(from, `Order ${order.id}\nStatus: ${order.status}\nTotal: ${order.total} RWF`);
        if (order.status === "paid" || order.status === "confirmed") {
          await saveState(from, "IDLE", { cart: [] });
        }
        break;
      }
      await sendText(from, "Waiting for payment. Reply 'status' to check, or 'cancel' to cancel.");
      break;
    }
    default: {
      await saveState(from, "IDLE", { cart: [] });
      await sendText(from, "Something went wrong. Reply 'shops' to start.");
    }
  }
}

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");
  const { verifyToken } = await import("@/lib/whatsapp");
  if (mode === "subscribe" && verifyToken(token)) {
    return new NextResponse(challenge ?? "", { status: 200 });
  }
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const entry = body?.entry?.[0]?.changes?.[0]?.value;
  const messages = entry?.messages ?? [];
  for (const m of messages) {
    const from = m.from as string;
    const text = (m.text?.body as string | undefined) ?? "";
    if (!from) continue;
    try {
      await handleMessage(from, text);
    } catch (e) {
      console.error("[whatsapp] error", e);
      await sendText(from, "Sorry, something went wrong. Reply 'reset' to start over.").catch(() => {});
    }
  }
  return NextResponse.json({ ok: true });
}
