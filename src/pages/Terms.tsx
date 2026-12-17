import InAppPolicyFrame from "@/components/InAppPolicyFrame";

const Terms = () => (
  <InAppPolicyFrame
    title="Terms & Conditions"
    subtitle="Terms for using Amma Home Foods services"
  >
    <article className="prose prose-sm max-w-none space-y-5 text-[#46564b]">
      <p className="text-xs font-medium text-[#7b857d]">Last updated: March 2026</p>
      <section>
        <h2 className="font-display text-lg font-bold text-[#294333]">1. General</h2>
        <p>By using Amma Home Pickles website and services, you agree to these terms. All products are homemade pickles prepared with fresh, natural ingredients.</p>
      </section>
      <section>
        <h2 className="font-display text-lg font-bold text-[#294333]">2. Orders & Payments</h2>
        <p>Orders can be placed online with Cash on Delivery (COD) or online payment via Razorpay. Prices are in Indian Rupees (₹) and include applicable taxes.</p>
      </section>
      <section>
        <h2 className="font-display text-lg font-bold text-[#294333]">3. Delivery</h2>
        <p>We deliver across India via Shiprocket courier partners. Delivery times vary by location (typically 3-7 business days). Free delivery on all orders.</p>
      </section>
      <section>
        <h2 className="font-display text-lg font-bold text-[#294333]">4. Returns & Refunds</h2>
        <p>Due to the perishable nature of our products, returns are accepted only for damaged or wrong items within 24 hours of delivery with photographic evidence.</p>
      </section>
      <section>
        <h2 className="font-display text-lg font-bold text-[#294333]">5. Contact</h2>
        <p>For any queries regarding terms, reach us at ammahomefoods02@gmail.com or +91 6300787801.</p>
      </section>
    </article>
  </InAppPolicyFrame>
);

export default Terms;
