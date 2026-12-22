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

function hexToBytes(value: string): Uint8Array | null {
  if (!/^[0-9a-f]{64}$/i.test(value)) return null;
  const bytes = new Uint8Array(32);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function verifyCheckoutSignature(secret: string, orderId: string, paymentId: string, signature: string) {
  const signatureBytes = hexToBytes(signature);
  if (!signatureBytes) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  return await crypto.subtle.verify(
    "HMAC",
    key,
    signatureBytes,
    new TextEncoder().encode(`${orderId}|${paymentId}`),
  );
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const rejected = requestAllowed(req);
  if (rejected) return rejected;

  try {
    const user = await requireUser(req);
    const body = await req.json();
    const orderId = body?.order_id;
    const razorpayOrderId = body?.razorpay_order_id;
    const paymentId = body?.razorpay_payment_id;
    const signature = body?.razorpay_signature;

    if (!validUuid(orderId) || typeof razorpayOrderId !== "string" ||
        typeof paymentId !== "string" || typeof signature !== "string") {
      return jsonResponse(400, { error: "Invalid payment verification request" }, origin);
    }
    if (!/^order_[A-Za-z0-9]+$/.test(razorpayOrderId) ||
        !/^pay_[A-Za-z0-9]+$/.test(paymentId)) {
      return jsonResponse(400, { error: "Invalid payment identifiers" }, origin);
    }

    const supa = serviceClient();
    const { data: order, error: orderError } = await supa
      .from("orders")
      .select("id,user_id,total_amount,payment_method,payment_status,status,razorpay_order_id,razorpay_payment_id")
      .eq("id", orderId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (orderError) {
      console.error("Payment order lookup failed:", orderError.code || "database_error");
      return jsonResponse(503, { error: "Unable to verify payment" }, origin);
    }
    if (!order) return jsonResponse(404, { error: "Order not found" }, origin);
    if (order.payment_method !== "razorpay" || !order.razorpay_order_id ||
        order.razorpay_order_id !== razorpayOrderId) {
      return jsonResponse(400, { error: "Payment does not belong to this order" }, origin);
    }
    if (order.payment_status === "paid") {
      if (order.razorpay_payment_id === paymentId) {
        return jsonResponse(200, { verified: true, already_verified: true }, origin);
      }
      return jsonResponse(409, { error: "Order has already been paid" }, origin);
    }
    if (order.payment_status !== "pending" || order.status === "cancelled") {
      return jsonResponse(409, { error: "Order is not awaiting payment" }, origin);
    }

    const keyId = Deno.env.get("RAZORPAY_KEY_ID");
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keyId || !keySecret) {
      return jsonResponse(503, { error: "Payment service is not configured" }, origin);
    }
    const signatureValid = await verifyCheckoutSignature(keySecret, razorpayOrderId, paymentId, signature);
    if (!signatureValid) return jsonResponse(400, { error: "Invalid payment signature" }, origin);

    const authorization = btoa(`${keyId}:${keySecret}`);
    const providerResponse = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
      { headers: { Authorization: `Basic ${authorization}` } },
    );
    const payment = await providerResponse.json();
    if (!providerResponse.ok) {
      console.error("Razorpay payment lookup failed:", providerResponse.status);
      return jsonResponse(502, { error: "Unable to confirm payment with provider" }, origin);
    }

    const expectedAmount = Number(order.total_amount) * 100;
    if (payment.order_id !== razorpayOrderId ||
        payment.amount !== expectedAmount ||
        payment.currency !== "INR" ||
        payment.status !== "captured") {
      return jsonResponse(400, { error: "Payment is not captured for the expected order amount" }, origin);
    }

    const { data: updated, error: updateError } = await supa
      .from("orders")
      .update({
        razorpay_payment_id: paymentId,
        payment_status: "paid",
        status: "confirmed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id)
      .eq("user_id", user.id)
      .eq("razorpay_order_id", razorpayOrderId)
      .eq("payment_status", "pending")
      .select("id")
      .maybeSingle();

    if (updateError) {
      console.error("Payment state update failed:", updateError.code || "database_error");
      return jsonResponse(503, { error: "Payment verified but order update needs retry" }, origin);
    }
    if (!updated) {
      const { data: latest } = await supa
        .from("orders")
        .select("payment_status,razorpay_payment_id")
        .eq("id", order.id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (latest?.payment_status === "paid" && latest.razorpay_payment_id === paymentId) {
        return jsonResponse(200, { verified: true, already_verified: true }, origin);
      }
      return jsonResponse(409, { error: "Order payment state changed; refresh and check your order" }, origin);
    }

    return jsonResponse(200, { verified: true }, origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHENTICATED") return jsonResponse(401, { error: "Authentication required" }, origin);
    console.error("Verify Razorpay payment failed:", message || "unknown_error");
    return jsonResponse(500, { error: "Unable to verify payment" }, origin);
  }
});
