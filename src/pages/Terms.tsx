import SiteNavigation from "@/components/SiteNavigation";
import Footer from "@/components/Footer";

const Terms = () => (
  <>
    <SiteNavigation />
    <section className="pt-28 pb-16 bg-background min-h-screen">
      <div className="container max-w-3xl">
        <h1 className="font-display text-3xl font-bold mb-8">Terms & Conditions</h1>
        <div className="prose prose-sm max-w-none text-foreground/80 space-y-6">
          <p>Last updated: March 2026</p>
          <h2 className="font-display text-xl font-bold text-foreground">1. General</h2>
          <p>By using Amma Home Pickles website and services, you agree to these terms. All products are homemade pickles prepared with fresh, natural ingredients.</p>
          <h2 className="font-display text-xl font-bold text-foreground">2. Orders & Payments</h2>
          <p>Orders can be placed online with Cash on Delivery (COD) or online payment via Razorpay. Prices are in Indian Rupees (₹) and include applicable taxes.</p>
          <h2 className="font-display text-xl font-bold text-foreground">3. Delivery</h2>
          <p>We deliver across India via Shiprocket courier partners. Delivery times vary by location (typically 3-7 business days). Free delivery on all orders.</p>
          <h2 className="font-display text-xl font-bold text-foreground">4. Returns & Refunds</h2>
          <p>Due to the perishable nature of our products, returns are accepted only for damaged or wrong items within 24 hours of delivery with photographic evidence.</p>
          <h2 className="font-display text-xl font-bold text-foreground">5. Contact</h2>
          <p>For any queries regarding terms, reach us at ammahomefoods02@gmail.com or +91 6300787801.</p>
        </div>
      </div>
    </section>
    <Footer />
  </>
);

export default Terms;

