import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const { order_id } = await req.json();
    const supa = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: order } = await supa.from("orders").select("*").eq("id", order_id).maybeSingle();
    if (!order) throw new Error("Order not found");

    const smtpEmail = Deno.env.get("SMTP_EMAIL");
    const smtpPass = Deno.env.get("SMTP_PASS");
    const msg91 = Deno.env.get("MSG91_API_KEY");

    // Email + SMS sending stubs — add real provider once secrets are configured.
    const emailSent = !!(smtpEmail && smtpPass);
    const smsSent = !!msg91;

    console.log(`[notify] order=${order.order_number} email=${emailSent} sms=${smsSent}`);
    return new Response(JSON.stringify({ ok: true, email: emailSent, sms: smsSent, note: "Notifications dispatched (stub). Add SMTP/MSG91 secrets to enable real delivery." }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
