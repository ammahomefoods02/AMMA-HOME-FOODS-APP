import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://ammahomepickles.in", "https://www.ammahomepickles.in",
  "https://app.ammahomepickles.in", "capacitor://localhost", "https://localhost",
  "http://localhost:5173", "http://localhost:8080", "http://localhost:8100",
]);
function corsHeaders(origin: string | null): HeadersInit {
  return origin && ALLOWED_ORIGINS.has(origin) ? {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin",
  } : {};
}
function reply(status: number, body: Record<string, unknown>, origin: string | null) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
function preflight(req: Request): Response | null {
  const origin = req.headers.get("Origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) return reply(403, { error: "Origin not allowed" }, null);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" }, origin);
  return null;
}
function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
async function getUser(req: Request) {
  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) throw new Error("UNAUTHENTICATED");
  const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anon) throw new Error("AUTH_CONFIGURATION_MISSING");
  const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new Error("UNAUTHENTICATED");
  return data.user;
}
function adminClient() {
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("DATABASE_CONFIGURATION_MISSING");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
function signatureBytes(value: string): Uint8Array | null {
  if (!/^[0-9a-f]{64}$/i.test(value)) return null;
  return new Uint8Array(value.match(/.{2}/g)!.map((part) => Number.parseInt(part, 16)));
}
async function verifySignature(secret: string, orderId: string, paymentId: string, signature: string) {
  const bytes = signatureBytes(signature);
  if (!bytes) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const signatureBuffer = new ArrayBuffer(bytes.length);
  new Uint8Array(signatureBuffer).set(bytes);
  return crypto.subtle.verify("HMAC", key, signatureBuffer, new TextEncoder().encode(`${orderId}|${paymentId}`));
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const rejected = preflight(req);
  if (rejected) return rejected;
  try {
    const user = await getUser(req);
    const body = await req.json();
    const orderId = body?.order_id, razorpayOrderId = body?.razorpay_order_id;
    const paymentId = body?.razorpay_payment_id, signature = body?.razorpay_signature;
    if (!isUuid(orderId) || typeof razorpayOrderId !== "string" ||
        typeof paymentId !== "string" || typeof signature !== "string" ||
        !/^order_[A-Za-z0-9]+$/.test(razorpayOrderId) || !/^pay_[A-Za-z0-9]+$/.test(paymentId)) {
      return reply(400, { error: "Invalid payment verification request" }, origin);
    }

    const supa = adminClient();
    const { data: order, error } = await supa.from("orders")
      .select("id,user_id,total_amount,payment_method,payment_status,status,razorpay_order_id,razorpay_payment_id")
      .eq("id", orderId).eq("user_id", user.id).maybeSingle();
    if (error) return reply(503, { error: "Unable to verify payment" }, origin);
    if (!order) return reply(404, { error: "Order not found" }, origin);
    if (order.payment_method !== "razorpay" || !order.razorpay_order_id || order.razorpay_order_id !== razorpayOrderId) {
      return reply(400, { error: "Payment does not belong to this order" }, origin);
    }
    if (order.payment_status === "paid") {
      return order.razorpay_payment_id === paymentId
        ? reply(200, { verified: true, already_verified: true }, origin)
        : reply(409, { error: "Order has already been paid" }, origin);
    }
    if (order.payment_status !== "pending" || order.status === "cancelled") {
      return reply(409, { error: "Order is not awaiting payment" }, origin);
    }

    const keyId = Deno.env.get("RAZORPAY_KEY_ID"), keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keyId || !keySecret) return reply(503, { error: "Payment service is not configured" }, origin);
    if (!await verifySignature(keySecret, razorpayOrderId, paymentId, signature)) {
      return reply(400, { error: "Invalid payment signature" }, origin);
    }

    const providerResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}` },
    });
    const payment = await providerResponse.json();
    if (!providerResponse.ok) return reply(502, { error: "Unable to confirm payment with provider" }, origin);
    const expectedAmount = Number(order.total_amount) * 100;
    if (payment.order_id !== razorpayOrderId || payment.amount !== expectedAmount ||
        payment.currency !== "INR" || payment.status !== "captured") {
      return reply(400, { error: "Payment is not captured for the expected order amount" }, origin);
    }

    const { data: updated, error: updateError } = await supa.from("orders")
      .update({ razorpay_payment_id: paymentId, payment_status: "paid", status: "confirmed", updated_at: new Date().toISOString() })
      .eq("id", order.id).eq("user_id", user.id).eq("razorpay_order_id", razorpayOrderId)
      .eq("payment_status", "pending").select("id").maybeSingle();
    if (updateError) return reply(503, { error: "Payment verified but order update needs retry" }, origin);
    if (!updated) {
      const { data: latest } = await supa.from("orders").select("payment_status,razorpay_payment_id")
        .eq("id", order.id).eq("user_id", user.id).maybeSingle();
      if (latest?.payment_status === "paid" && latest.razorpay_payment_id === paymentId) {
        return reply(200, { verified: true, already_verified: true }, origin);
      }
      return reply(409, { error: "Order payment state changed; refresh and check your order" }, origin);
    }
    return reply(200, { verified: true }, origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHENTICATED") return reply(401, { error: "Authentication required" }, origin);
    console.error("Verify Razorpay payment failed:", message || "unknown_error");
    return reply(500, { error: "Unable to verify payment" }, origin);
  }
});
