import { Navigate } from "react-router-dom";
import Navbar from "@/components/landing-page/Navbar";
import Hero from "@/components/landing-page/Hero";
import Features from "@/components/landing-page/Features";
import Pricing from "@/components/landing-page/Pricing";
import CTA from "@/components/landing-page/CTA";
import Footer from "@/components/landing-page/Footer";
import { useAuth } from "@/hooks/useAuth";
import { getPostLoginPath } from "@/lib/authRouting";

export default function Index() {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background text-foreground font-sans" />
    );
  }

  if (isAuthenticated && user) {
    return <Navigate to={getPostLoginPath(user)} replace />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/20">
      <Navbar />
      <Hero />
      <Features />
      <Pricing />
      <CTA />
      <Footer />
    </div>
  );
}
