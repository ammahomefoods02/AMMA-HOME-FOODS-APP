import InAppPolicyFrame from "@/components/InAppPolicyFrame";

type PolicyDocumentProps = { policy: "refund" | "shipping" };

const documents = {
  refund: {
    title: "Refund & Cancellation Policy",
    subtitle: "Cancellations, refunds and order support",
    url: "https://www.ammahomepickles.in/legal/Cancellation-and-Refund-Policy.pdf",
  },
  shipping: {
    title: "Shipping & Delivery Policy",
    subtitle: "Shipping, dispatch and delivery information",
    url: "https://www.ammahomepickles.in/legal/Shipping-and-Delivery-Policy.pdf",
  },
};

export default function PolicyDocument({ policy }: PolicyDocumentProps) {
  const document = documents[policy];

  return (
    <InAppPolicyFrame title={document.title} subtitle={document.subtitle}>
      <div className="overflow-hidden rounded-xl border border-[#e7ece5] bg-white">
        <iframe
          title={document.title}
          src={document.url}
          className="block h-[68vh] min-h-[520px] w-full bg-white"
          loading="eager"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
      <p className="mt-3 text-center text-[10px] leading-4 text-[#778378]">
        This is the original Amma Home Foods PDF. Its wording and file are unchanged.
      </p>
    </InAppPolicyFrame>
  );
}
