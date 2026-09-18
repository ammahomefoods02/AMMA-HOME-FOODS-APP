import "https://deno.land/x/xhr@0.1.0/mod.ts";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const { order_id, amount } = await req.json();
    const key_id = Deno.env.get("RAZORPAY_KEY_ID");
    const key_secret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!key_id || !key_secret) {
      return new Response(JSON.stringify({ error: "Razorpay not configured" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });
    }
    const auth = btoa(`${key_id}:${key_secret}`);
    const r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify({ amount: amount * 100, currency: "INR", receipt: order_id }),
    });
    const data = await r.json();
    return new Response(JSON.stringify({ razorpay_order_id: data.id, key_id }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
