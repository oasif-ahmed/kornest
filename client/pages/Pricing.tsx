import { useState } from "react";
import Navbar from "@/components/landing-page/Navbar";
import Footer from "@/components/landing-page/Footer";
import PricingHero from "@/components/pricing-page/PricingHero";
import PricingCards from "@/components/pricing-page/PricingCards";
import FeatureComparisonTable from "@/components/pricing-page/FeatureComparisonTable";
import FAQAddons from "@/components/pricing-page/FAQAddons";

export default function Pricing() {
  const [isAnnual, setIsAnnual] = useState(true);
  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/20">
      {/* Navbar */}
      <Navbar />

      {/* Pricing Hero */}
      <PricingHero isAnnual={isAnnual} setIsAnnual={setIsAnnual} />

      {/* Pricing Cards */}
      <PricingCards isAnnual={isAnnual} />

      {/* Feature Comparison Table */}
      <FeatureComparisonTable />

      {/* FAQ & Addons */}
      <FAQAddons />

      {/* Footer */}
      <Footer />
    </div>
  );
}
