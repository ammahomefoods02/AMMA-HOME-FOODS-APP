import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://ammahomepickles.in",
  "https://www.ammahomepickles.in",
  "https://app.ammahomepickles.in",
  "capacitor://localhost",
  "https://localhost",
  "http://localhost:5173",
  "http://localhost:8080",
]);

function corsHeaders(origin: string | null): HeadersInit {
  if (!origin || !ALLOWED_ORIGINS.has(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function jsonResponse(status: number, body: Record<string, unknown>, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function requireUser(req: Request) {
  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) throw new Error("UNAUTHENTICATED");

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anonKey) throw new Error("AUTH_CONFIGURATION_MISSING");

  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new Error("UNAUTHENTICATED");
  return data.user;
}

function serviceClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) throw new Error("DATABASE_CONFIGURATION_MISSING");
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function validUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function requestAllowed(req: Request): Response | null {
  const origin = req.headers.get("Origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return jsonResponse(403, { error: "Origin not allowed" }, null);
  }
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed" }, origin);
  }
  return null;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const rejected = requestAllowed(req);
  if (rejected) return rejected;

  try {
    const user = await requireUser(req);
    const body = await req.json();
    const orderId = body?.order_id;
    if (!validUuid(orderId)) return jsonResponse(400, { error: "Invalid order ID" }, origin);

    const supa = serviceClient();
    const { data: order, error: orderError } = await supa
      .from("orders")
      .select("id,user_id,order_number,total_amount,payment_method,payment_status,status,razorpay_order_id")
      .eq("id", orderId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (orderError) {
      console.error("Order lookup failed:", orderError.code || "database_error");
      return jsonResponse(503, { error: "Unable to load order" }, origin);
    }
    if (!order) return jsonResponse(404, { error: "Order not found" }, origin);
    if (order.payment_method !== "razorpay" || order.status === "cancelled") {
      return jsonResponse(409, { error: "Order is not eligible for Razorpay payment" }, origin);
    }
    if (order.payment_status === "paid") {
      return jsonResponse(409, { error: "Order is already paid" }, origin);
    }
    if (order.payment_status !== "pending") {
      return jsonResponse(409, { error: "Order is not awaiting payment" }, origin);
    }
    if (order.razorpay_order_id) {
      return jsonResponse(200, {
        razorpay_order_id: order.razorpay_order_id,
        key_id: Deno.env.get("RAZORPAY_KEY_ID"),
      }, origin);
    }

    const keyId = Deno.env.get("RAZORPAY_KEY_ID");
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keyId || !keySecret) {
      return jsonResponse(503, { error: "Payment service is not configured" }, origin);
    }
    const rupees = Number(order.total_amount);
    if (!Number.isSafeInteger(rupees) || rupees <= 0 || rupees > 10000000) {
      return jsonResponse(400, { error: "Invalid order amount" }, origin);
    }

    const authorization = btoa(`${keyId}:${keySecret}`);
    const providerResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: `Basic ${authorization}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: rupees * 100,
        currency: "INR",
        receipt: String(order.order_number).slice(0, 40),
        notes: { order_id: order.id, user_id: user.id },
      }),
    });
    const providerOrder = await providerResponse.json();
    if (!providerResponse.ok || !providerOrder?.id) {
      console.error("Razorpay order creation failed:", providerResponse.status);
      return jsonResponse(502, { error: "Payment order could not be created" }, origin);
    }

    const { data: saved, error: saveError } = await supa
      .from("orders")
      .update({ razorpay_order_id: providerOrder.id })
      .eq("id", order.id)
      .eq("user_id", user.id)
      .eq("payment_status", "pending")
      .is("razorpay_order_id", null)
      .select("razorpay_order_id")
      .maybeSingle();

    if (saveError || !saved?.razorpay_order_id) {
      // Another request may have won the race; only return the persisted ID.
      const { data: latest } = await supa
        .from("orders")
        .select("razorpay_order_id,payment_status")
        .eq("id", order.id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (latest?.payment_status === "pending" && latest.razorpay_order_id) {
        return jsonResponse(200, {
          razorpay_order_id: latest.razorpay_order_id,
          key_id: keyId,
        }, origin);
      }
      return jsonResponse(409, { error: "Order payment state changed; refresh and try again" }, origin);
    }

    return jsonResponse(200, { razorpay_order_id: saved.razorpay_order_id, key_id: keyId }, origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHENTICATED") return jsonResponse(401, { error: "Authentication required" }, origin);
    console.error("Create Razorpay order failed:", message || "unknown_error");
    return jsonResponse(500, { error: "Unable to create payment order" }, origin);
  }
});
