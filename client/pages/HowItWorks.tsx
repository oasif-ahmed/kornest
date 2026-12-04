import Navbar from "@/components/landing-page/Navbar";
import Footer from "@/components/landing-page/Footer";
import HowItWorksHero from "@/components/how-it-works/HowItWorksHero";
import WorkflowSteps from "@/components/how-it-works/WorkflowSteps";
import ModulesFlow from "@/components/how-it-works/ModulesFlow";
import GettingStartedCTA from "@/components/how-it-works/GettingStartedCTA";

export default function HowItWorks() {
    return (
        <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/20">
            <Navbar />
            <HowItWorksHero />
            <WorkflowSteps />
            <ModulesFlow />
            <GettingStartedCTA />
            <Footer />
        </div>
    );
}
