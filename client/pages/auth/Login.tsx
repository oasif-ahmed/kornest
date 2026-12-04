import { useState, useEffect } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import type { User } from "@/contexts/AuthContext";
import { getPostLoginPath } from "@/lib/authRouting";
import { Eye, EyeOff, Mail, Lock, Loader2, Code2, Users, Zap } from "lucide-react";
import { Logo } from "@/components/shared/Logo";

export default function Login() {
  const { login: authLogin } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [requires2FA, setRequires2FA] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [twoFactorMethod, setTwoFactorMethod] = useState<"email" | "authenticator">("email");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const wasRemoved = searchParams.get("removed") === "1";

  useEffect(() => {
    if (wasRemoved) {
      toast({
        title: "Access removed",
        description: "You have been removed from your organization. Sign in to continue.",
        variant: "destructive",
      });
    }
  }, [wasRemoved, toast]);

  const completeLogin = (data: { user?: unknown; token?: string }) => {
    if (!data.user || !data.token) {
      throw new Error("Invalid login response from server");
    }
    const loggedInUser = data.user as User;
    authLogin(loggedInUser, data.token);

    if (!loggedInUser.organizationId) {
      toast({
        title: "No organization",
        description: "Your account is not linked to an organization.",
      });
      navigate("/no-organization");
      return;
    }

    toast({
      title: "Welcome back! 🎉",
      description: "You have been logged in successfully.",
    });
    navigate(getPostLoginPath(loggedInUser));
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.toLowerCase(),
          password,
          ...(requires2FA && twoFactorCode
            ? { twoFactorCode: twoFactorCode.trim() }
            : {}),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (errorData.requiresEmailVerification) {
          localStorage.setItem(
            "pendingVerificationEmail",
            (errorData.email || email).toLowerCase()
          );
          toast({
            title: "Verify your email",
            description: "Enter the verification code we sent you to continue.",
          });
          navigate("/verify-email-pending", {
            state: { email: (errorData.email || email).toLowerCase() },
          });
          return;
        }
        throw new Error(errorData.error || "Login failed");
      }

      const data = await response.json();

      if (data.requires2FA) {
        setRequires2FA(true);
        setTwoFactorMethod(data.method === "authenticator" ? "authenticator" : "email");
        toast({
          title: "Verification required",
          description:
            data.method === "email"
              ? "Enter the 6-digit code sent to your email."
              : "Enter the code from your authenticator app.",
        });
        return;
      }

      completeLogin(data);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description:
          error instanceof Error ? error.message : "Login failed",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const features = [
    { icon: Code2, title: "Real-time Collaboration", desc: "Code together seamlessly" },
    { icon: Users, title: "Team Management", desc: "Organize your projects" },
    { icon: Zap, title: "Lightning Fast", desc: "Optimized performance" },
  ];

  return (
    <div className="min-h-screen flex">
      {/* Left Panel - Branding */}
      <motion.div 
        initial={{ opacity: 0, x: -50 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6 }}
        className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#021523] via-[#032a45] to-[#021523] relative overflow-hidden"
      >
        {/* Animated Background Elements */}
        <div className="absolute inset-0">
          <div className="absolute top-20 left-20 w-72 h-72 bg-[#0195FF]/15 rounded-lg blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-20 w-96 h-96 bg-[#0195FF]/10 rounded-lg blur-3xl animate-pulse delay-1000" />
          <div className="absolute top-1/2 left-1/3 w-64 h-64 bg-white/5 rounded-lg blur-3xl animate-pulse delay-500" />
        </div>

        {/* Grid Pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:50px_50px]" />

        <div className="relative z-10 flex flex-col justify-center px-12 xl:px-20">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="mb-8"
          >
            <Logo size="lg" href="/" invert />
          </motion.div>

          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
            className="text-4xl xl:text-5xl font-bold text-white leading-tight mb-6"
          >
            Build Amazing
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#0195FF] to-sky-300">
              Products Together
            </span>
          </motion.h1>

          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.5 }}
            className="text-lg text-white/80 mb-12 max-w-md"
          >
            Join thousands of developers who collaborate, share, and build the future of software.
          </motion.p>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.5 }}
            className="space-y-4"
          >
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.7 + index * 0.1, duration: 0.4 }}
                className="flex items-center gap-4 bg-white/10 backdrop-blur-sm rounded-lg p-4 border border-border/40"
              >
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <feature.icon className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-white font-semibold">{feature.title}</h3>
                  <p className="text-white/60 text-sm">{feature.desc}</p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </motion.div>

      {/* Right Panel - Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-muted dark:bg-background">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md"
        >
          {/* Mobile Logo */}
          <div className="lg:hidden mb-8 flex justify-center">
            <Logo size="lg" href="/" />
          </div>

          <div className="text-center lg:text-left mb-8">
            <h2 className="text-3xl font-bold text-foreground mb-2">Welcome back</h2>
            <p className="text-muted-foreground dark:text-muted-foreground">
              Enter your credentials to access your account
            </p>
          </div>

          {wasRemoved && (
            <div className="mb-6 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm text-rose-800 dark:text-rose-300">
              You have been removed from your organization. Sign in to view your account status or accept a new invitation.
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-foreground dark:text-muted-foreground font-medium">
                Email Address
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={isLoading}
                  className="h-12 pl-11 bg-card border-border dark:border-border text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-foreground dark:text-muted-foreground font-medium">
                Password
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={isLoading}
                  className="h-12 pl-11 pr-11 bg-card border-border dark:border-border text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-muted-foreground dark:hover:text-muted-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {requires2FA && (
              <div className="space-y-2">
                <Label htmlFor="twoFactorCode" className="text-foreground dark:text-muted-foreground font-medium">
                  {twoFactorMethod === "email" ? "Email verification code" : "Authenticator code"}
                </Label>
                <Input
                  id="twoFactorCode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  required
                  disabled={isLoading}
                  className="h-12 bg-card border-border dark:border-border"
                />
              </div>
            )}

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Checkbox 
                  checked={rememberMe}
                  onCheckedChange={(checked) => setRememberMe(checked as boolean)}
                  className="border-border dark:border-border"
                />
                <Label htmlFor="remember" className="text-sm text-muted-foreground dark:text-muted-foreground cursor-pointer">
                  Remember me
                </Label>
              </div>
              <Link
                to="/forgot-password"
                className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium transition-colors"
              >
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 bg-gradient-to-r from-primary to-primary hover:bg-primary/90 text-white font-semibold shadow-lg shadow-primary/30 hover:shadow-primary/40 transition-all duration-200"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Signing in...
                </>
              ) : requires2FA ? (
                "Verify & Sign In"
              ) : (
                "Sign In"
              )}
            </Button>
          </form>

          <p className="text-center text-muted-foreground dark:text-muted-foreground mt-8">
            Don't have an account?{" "}
            <Link 
              to="/signup" 
              className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-semibold transition-colors"
            >
              Sign up for free
            </Link>
          </p>

          <p className="text-center text-sm text-muted-foreground dark:text-muted-foreground mt-6">
            By signing in, you agree to our{" "}
            <Link to="/terms" className="underline hover:text-blue-600">Terms of Service</Link>
            {" "}and{" "}
            <Link to="/privacy" className="underline hover:text-blue-600">Privacy Policy</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
