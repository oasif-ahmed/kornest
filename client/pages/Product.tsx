import Navbar from "@/components/landing-page/Navbar";
import Footer from "@/components/landing-page/Footer";
import ProductHero from "@/components/product-page/ProductHero";
import ProductPillars from "@/components/product-page/ProductPillars";
import ProductShowcase from "@/components/product-page/ProductShowcase";
import UnifiedCanvas from "@/components/product-page/UnifiedCanvas";
import ProductCTA from "@/components/product-page/ProductCTA";

export default function Product() {
    return (
        <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/20">
            <Navbar />
            <ProductHero />
            <ProductPillars />
            <ProductShowcase />
            <UnifiedCanvas />
            <ProductCTA />
            <Footer />
        </div>
    );
}
