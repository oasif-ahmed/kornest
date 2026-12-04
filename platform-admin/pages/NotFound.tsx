import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@ui/button";
import { BRAND_CONSOLE_NAME } from "@shared/brand";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background text-center px-4">
      <div className="space-y-4">
        <h1 className="text-6xl font-bold text-foreground">404</h1>
        <p className="text-lg text-muted-foreground">
          This page doesn't exist in {BRAND_CONSOLE_NAME}.
        </p>
        <Button asChild variant="outline">
          <Link to="/">
            <ArrowLeft size={16} className="mr-2" />
            Back to Overview
          </Link>
        </Button>
      </div>
    </div>
  );
}
