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
    const { data: order, error } = await supa
      .from("orders")
      .select("id,user_id,order_number")
      .eq("id", orderId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      console.error("Notification order lookup failed:", error.code || "database_error");
      return jsonResponse(503, { error: "Unable to load order" }, origin);
    }
    if (!order) return jsonResponse(404, { error: "Order not found" }, origin);

    // This legacy endpoint is a stub. Keep its response non-sensitive and
    // avoid fetching or logging the customer's address, phone, or email.
    const emailConfigured = !!(Deno.env.get("SMTP_EMAIL") && Deno.env.get("SMTP_PASS"));
    const smsConfigured = !!Deno.env.get("MSG91_API_KEY");
    return jsonResponse(200, {
      ok: true,
      email: false,
      sms: false,
      email_configured: emailConfigured,
      sms_configured: smsConfigured,
      note: "Legacy notification endpoint does not send messages; actual delivery is handled by the shared Amma Home Foods API.",
    }, origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHENTICATED") return jsonResponse(401, { error: "Authentication required" }, origin);
    console.error("Order notification request failed:", message || "unknown_error");
    return jsonResponse(500, { error: "Unable to process notification request" }, origin);
  }
});
