import Navbar from "@/components/landing-page/Navbar";
import Footer from "@/components/landing-page/Footer";
import FeaturesHero from "@/components/features-page/FeaturesHero";
import CoreModulesBento from "@/components/features-page/CoreModulesBento";
import PlatformCapabilities from "@/components/features-page/PlatformCapabilities";
import FeaturesCTA from "@/components/features-page/FeaturesCTA";

export default function Features() {
    return (
        <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/20">
            <Navbar />
            <FeaturesHero />
            <CoreModulesBento />
            <PlatformCapabilities />
            <FeaturesCTA />
            <Footer />
        </div>
    );
}
