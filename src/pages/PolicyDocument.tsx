import InAppPolicyFrame from "@/components/InAppPolicyFrame";

type PolicyDocumentProps = { policy: "refund" | "shipping" };

const documents = {
  refund: {
    title: "Cancellation & Refund Policy",
    subtitle: "Order cancellations, returns, replacements and refunds",
  },
  shipping: {
    title: "Shipping & Delivery Policy",
    subtitle: "Shipping, processing, tracking and delivery information",
  },
};

export default function PolicyDocument({ policy }: PolicyDocumentProps) {
  const document = documents[policy];

  return (
    <InAppPolicyFrame title={document.title} subtitle={document.subtitle}>
      <article className="prose prose-sm max-w-none space-y-5 text-[#46564b]">
        <p className="text-xs font-medium text-[#7b857d]">Last Updated: 03 September 2026</p>
        {policy === "refund" ? (
          <>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">1. Cancellation</h2>
              <p>Customers should contact us as soon as possible if they need to cancel an order. Cancellation may not be possible once packing, shipment creation, or dispatch has begun.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">2. Food Product Returns</h2>
              <p>Because our products are food items, returns are handled carefully for hygiene and food-safety reasons. A return or replacement may be considered for an incorrect product, damaged package received in transit, or another verified fulfillment problem, subject to review.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">3. Damaged or Incorrect Order</h2>
              <p>If you receive a damaged, leaking, tampered, or incorrect product, contact us promptly with the order number and clear photographs of the package/product. Additional information may be requested for verification.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">4. Refunds</h2>
              <p>Where a refund is approved, the method and processing time may depend on the original payment method and relevant payment provider or banking system. COD refunds, where approved, may require additional information.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">5. Non-Refundable Situations</h2>
              <ul>
                <li>A change of mind after dispatch may not qualify for cancellation or refund.</li>
                <li>Damage caused after successful delivery due to improper storage or handling may not qualify.</li>
                <li>Claims may require sufficient information for verification.</li>
              </ul>
            </section>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">6. Delivery Refusal</h2>
              <p>Refusing delivery does not automatically create a refund entitlement. The circumstances, product condition, courier charges, and order status may be considered.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">7. Contact</h2>
              <p>For cancellation, return, replacement, or refund requests, contact us with your order number using the contact details below.</p>
              <p>Contact: ammahomefoods02@gmail.com | +91 6300787801 | Bellampalli, Telangana – 504251</p>
              <p>Website: ammahomepickles.in</p>
            </section>
          </>
        ) : (
          <>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">1. Shipping Coverage</h2>
              <p>We aim to provide delivery across serviceable locations in India. Actual availability depends on courier serviceability for the customer’s pincode.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">2. Processing</h2>
              <p>Orders are processed after order confirmation and, for prepaid orders, successful payment verification. COD orders follow our confirmation and fulfillment procedures.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">3. Delivery Time</h2>
              <p>Estimated delivery times vary by destination, courier, product availability, holidays, weather, and operational conditions. Estimates are not guaranteed delivery dates.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">4. Tracking</h2>
              <p>Once a shipment is created with our logistics partner, customers may receive AWB/courier information and can use the Track Order feature where available.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">5. Address Accuracy</h2>
              <p>Customers must provide a complete and accurate delivery address, phone number, city, state, and pincode. Delays caused by incorrect or incomplete information may be outside our control.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">6. Failed Delivery</h2>
              <p>If delivery fails because of an incorrect address, unavailable recipient, refused delivery, serviceability issue, or repeated failed attempts, the order may be returned or handled according to the courier process and our applicable refund policy.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">7. Shipping Charges</h2>
              <p>Any applicable shipping charges will be displayed during checkout or otherwise communicated before order completion.</p>
            </section>
            <section>
              <h2 className="font-display text-lg font-bold text-[#294333]">8. Contact</h2>
              <p>For delivery questions, contact us with your order number using the contact details below.</p>
              <p>Contact: ammahomefoods02@gmail.com | +91 6300787801 | Bellampalli, Telangana – 504251</p>
              <p>Website: ammahomepickles.in</p>
            </section>
          </>
        )}
      </article>
    </InAppPolicyFrame>
  );
}
