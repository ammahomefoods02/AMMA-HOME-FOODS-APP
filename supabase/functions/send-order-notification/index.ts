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
function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) return reply(403, { error: "Origin not allowed" }, null);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" }, origin);
  try {
    const user = await getUser(req);
    const body = await req.json();
    if (!isUuid(body?.order_id)) return reply(400, { error: "Invalid order ID" }, origin);
    const supa = adminClient();
    const { data: order, error } = await supa.from("orders")
      .select("id,user_id,order_number").eq("id", body.order_id)
      .eq("user_id", user.id).maybeSingle();
    if (error) return reply(503, { error: "Unable to load order" }, origin);
    if (!order) return reply(404, { error: "Order not found" }, origin);

    // This legacy endpoint is a stub; it does not dispatch messages.
    const emailConfigured = !!(Deno.env.get("SMTP_EMAIL") && Deno.env.get("SMTP_PASS"));
    const smsConfigured = !!Deno.env.get("MSG91_API_KEY");
    return reply(200, {
      ok: true, email: false, sms: false,
      email_configured: emailConfigured, sms_configured: smsConfigured,
      note: "Legacy notification endpoint does not send messages; actual delivery is handled by the shared Amma Home Foods API.",
    }, origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "UNAUTHENTICATED") return reply(401, { error: "Authentication required" }, origin);
    console.error("Order notification request failed:", message || "unknown_error");
    return reply(500, { error: "Unable to process notification request" }, origin);
  }
});
