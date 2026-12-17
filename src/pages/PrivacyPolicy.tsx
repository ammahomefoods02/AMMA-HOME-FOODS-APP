import InAppPolicyLayout from "@/components/InAppPolicyLayout";

const PrivacyPolicy = () => (
  <InAppPolicyLayout
    title="Privacy Policy"
    subtitle="How Amma Home Foods handles customer information"
  >
    <p>Last updated: March 2026</p>
    <section>
      <h2>1. Information We Collect</h2>
      <p>We collect your name, phone number, email, delivery address, and payment details when you place an order on Amma Home Pickles.</p>
    </section>
    <section>
      <h2>2. How We Use Your Information</h2>
      <p>Your information is used to process orders, arrange delivery via our courier partners, send order updates via WhatsApp/SMS, and improve our services.</p>
    </section>
    <section>
      <h2>3. Data Sharing</h2>
      <p>We share necessary details with payment processors (Razorpay), shipping partners (Shiprocket), and communication services for order fulfillment. We never sell your data.</p>
    </section>
    <section>
      <h2>4. Data Security</h2>
      <p>We use industry-standard encryption and secure servers to protect your personal data.</p>
    </section>
    <section>
      <h2>5. Contact</h2>
      <p>For privacy inquiries, contact us at ammahomefoods02@gmail.com or call +91 6300787801.</p>
    </section>
  </InAppPolicyLayout>
);

export default PrivacyPolicy;
