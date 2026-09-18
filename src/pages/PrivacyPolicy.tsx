import SiteNavigation from "@/components/SiteNavigation";
import Footer from "@/components/Footer";

const PrivacyPolicy = () => (
  <>
    <SiteNavigation />
    <section className="pt-28 pb-16 bg-background min-h-screen">
      <div className="container max-w-3xl">
        <h1 className="font-display text-3xl font-bold mb-8">Privacy Policy</h1>
        <div className="prose prose-sm max-w-none text-foreground/80 space-y-6">
          <p>Last updated: March 2026</p>
          <h2 className="font-display text-xl font-bold text-foreground">1. Information We Collect</h2>
          <p>We collect your name, phone number, email, delivery address, and payment details when you place an order on Amma Home Pickles.</p>
          <h2 className="font-display text-xl font-bold text-foreground">2. How We Use Your Information</h2>
          <p>Your information is used to process orders, arrange delivery via our courier partners, send order updates via WhatsApp/SMS, and improve our services.</p>
          <h2 className="font-display text-xl font-bold text-foreground">3. Data Sharing</h2>
          <p>We share necessary details with payment processors (Razorpay), shipping partners (Shiprocket), and communication services for order fulfillment. We never sell your data.</p>
          <h2 className="font-display text-xl font-bold text-foreground">4. Data Security</h2>
          <p>We use industry-standard encryption and secure servers to protect your personal data.</p>
          <h2 className="font-display text-xl font-bold text-foreground">5. Contact</h2>
          <p>For privacy inquiries, contact us at ammahomefoods02@gmail.com or call +91 6300787801.</p>
        </div>
      </div>
    </section>
    <Footer />
  </>
);

export default PrivacyPolicy;
