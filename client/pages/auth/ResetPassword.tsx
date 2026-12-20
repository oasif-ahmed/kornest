import { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft } from "lucide-react";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [done, setDone] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const hasUppercase = /[A-Z]/.test(password);
    const hasLowercase = /[a-z]/.test(password);
    if (password.length < 6 || !hasUppercase || !hasLowercase) {
      toast({
        variant: "destructive",
        title: "Weak password",
        description: "Password must be at least 6 characters and include both uppercase and lowercase letters (e.g. Oasif123).",
      });
      return;
    }

    if (password !== confirmPassword) {
      toast({
        variant: "destructive",
        title: "Passwords do not match",
        description: "Please enter the same password in both fields.",
      });
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.error || "Failed to reset password");
      }

      setDone(true);
      toast({
        title: "Password updated",
        description: "You can now log in with your new password.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to reset password",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#021523] to-[#032a45] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-card text-card-foreground border border-border rounded-lg shadow-2xl p-8">
        <button
          onClick={() => navigate("/login")}
          className="flex items-center gap-2 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 mb-6 font-medium"
        >
          <ArrowLeft size={20} />
          Back to Login
        </button>

        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-foreground">Choose a new password</h1>
          <p className="text-foreground mt-2 font-medium">
            {done
              ? "Your password has been reset"
              : token
                ? "Enter a new password for your account"
                : "This reset link is invalid"}
          </p>
        </div>

        {done ? (
          <div className="text-center space-y-4">
            <p className="text-sm text-muted-foreground">
              Use your new password the next time you sign in.
            </p>
            <Button
              onClick={() => navigate("/login")}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5"
              size="lg"
            >
              Back to Login
            </Button>
          </div>
        ) : !token ? (
          <div className="text-center space-y-4">
            <p className="text-sm text-muted-foreground">
              The link may be expired or missing its token. Request a fresh one.
            </p>
            <Link to="/forgot-password">
              <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5" size="lg">
                Request a new link
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="new-password" className="text-foreground font-semibold">
                New Password
              </Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                placeholder="e.g. Oasif123"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                pattern="(?=.*[a-z])(?=.*[A-Z]).{6,}"
                title="Must be at least 6 characters and include both uppercase and lowercase letters"
                required
                disabled={isLoading}
                className="text-foreground placeholder:text-muted-foreground"
              />
              <p className="text-xs text-muted-foreground">Must include uppercase + lowercase letters.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password" className="text-foreground font-semibold">
                Confirm New Password
              </Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={6}
                required
                disabled={isLoading}
                className="text-foreground placeholder:text-muted-foreground"
              />
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5"
              size="lg"
            >
              {isLoading ? "Resetting..." : "Reset Password"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
