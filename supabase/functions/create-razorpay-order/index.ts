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

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const rejected = preflight(req);
  if (rejected) return rejected;
  try {
    const user = await getUser(req);
    const body = await req.json();
    if (!isUuid(body?.order_id)) return reply(400, { error: "Invalid order ID" }, origin);

    const supa = adminClient();
    const { data: order, error } = await supa.from("orders")
      .select("id,user_id,order_number,total_amount,payment_method,payment_status,status,razorpay_order_id")
      .eq("id", body.order_id).eq("user_id", user.id).maybeSingle();
    if (error) return reply(503, { error: "Unable to load order" }, origin);
    if (!order) return reply(404, { error: "Order not found" }, origin);
    if (order.payment_method !== "razorpay" || order.status === "cancelled" || order.payment_status !== "pending") {
      return reply(409, { error: "Order is not awaiting Razorpay payment" }, origin);
    }
    const keyId = Deno.env.get("RAZORPAY_KEY_ID"), keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keyId || !keySecret) return reply(503, { error: "Payment service is not configured" }, origin);
    if (order.razorpay_order_id) return reply(200, { razorpay_order_id: order.razorpay_order_id, key_id: keyId }, origin);

    const rupees = Number(order.total_amount);
    if (!Number.isSafeInteger(rupees) || rupees <= 0 || rupees > 10000000) {
      return reply(400, { error: "Invalid order amount" }, origin);
    }
    const providerResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`, "Content-Type": "application/json" },
      body: JSON.stringify({ amount: rupees * 100, currency: "INR", receipt: String(order.order_number).slice(0, 40), notes: { order_id: order.id, user_id: user.id } }),
    });
    const providerOrder = await providerResponse.json();
    if (!providerResponse.ok || !providerOrder?.id) {
      console.error("Razorpay order creation failed:", providerResponse.status);
      return reply(502, { error: "Payment order could not be created" }, origin);
    }

    const { data: saved, error: saveError } = await supa.from("orders")
      .update({ razorpay_order_id: providerOrder.id })
      .eq("id", order.id).eq("user_id", user.id).eq("payment_status", "pending")
      .is("razorpay_order_id", null).select("razorpay_order_id").maybeSingle();
    if (saveError || !saved?.razorpay_order_id) {
      const { data: latest } = await supa.from("orders").select("razorpay_order_id,payment_status")
        .eq("id", order.id).eq("user_id", user.id).maybeSingle();
      if (latest?.payment_status === "pending" && latest.razorpay_order_id) {
        return reply(200, { razorpay_order_id: latest.razorpay_order_id, key_id: keyId }, origin);
      }
      return reply(409, { error: "Order payment state changed; refresh and try again" }, origin);
    }
    return reply(200, { razorpay_order_id: saved.razorpay_order_id, key_id: keyId }, origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHENTICATED") return reply(401, { error: "Authentication required" }, origin);
    console.error("Create Razorpay order failed:", message || "unknown_error");
    return reply(500, { error: "Unable to create payment order" }, origin);
  }
});
