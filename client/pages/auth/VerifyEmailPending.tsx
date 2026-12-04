import { useState, useEffect, useCallback } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import type { User } from "@/contexts/AuthContext";
import { Mail, RefreshCw, Loader2, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { getPostLoginPath } from "@/lib/authRouting";

export default function VerifyEmailPending() {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { login: authLogin } = useAuth();
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [code, setCode] = useState("");

  const email =
    (location.state as { email?: string } | null)?.email ||
    localStorage.getItem("pendingVerificationEmail") ||
    "";

  useEffect(() => {
    if (email) {
      localStorage.setItem("pendingVerificationEmail", email);
    }
  }, [email]);

  useEffect(() => {
    if (!email) {
      navigate("/signup", { replace: true });
    }
  }, [email, navigate]);

  const handleResendVerification = async () => {
    if (resendCooldown > 0 || !email) return;

    setIsResending(true);
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      if (response.ok) {
        toast({
          title: "Code sent",
          description: "A new verification code has been sent to your email.",
        });
        setResendCooldown(60);
        const interval = setInterval(() => {
          setResendCooldown((prev) => {
            if (prev <= 1) {
              clearInterval(interval);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      } else {
        const data = await response.json();
        throw new Error(data.error || "Failed to resend code");
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to resend verification code",
      });
    } finally {
      setIsResending(false);
    }
  };

  const verifyCode = useCallback(
    async (submittedCode: string) => {
      if (!email || submittedCode.length !== 6) return;

      setIsVerifying(true);
      try {
        const response = await fetch("/api/auth/verify-email-code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, code: submittedCode }),
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Invalid verification code");
        }

        if (!data.user || !data.token) {
          throw new Error("Invalid verification response from server");
        }

        localStorage.removeItem("pendingVerificationEmail");
        authLogin(data.user as User, data.token);

        toast({
          title: "Email verified",
          description: "Your account is ready. Welcome to Kornest!",
        });
        navigate(getPostLoginPath(data.user as User));
      } catch (error) {
        toast({
          variant: "destructive",
          title: "Verification failed",
          description:
            error instanceof Error ? error.message : "Could not verify your code",
        });
        setCode("");
      } finally {
        setIsVerifying(false);
      }
    },
    [authLogin, email, navigate, toast]
  );

  useEffect(() => {
    if (code.length === 6) {
      void verifyCode(code);
    }
  }, [code, verifyCode]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-muted to-muted dark:from-background dark:to-card p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <div className="bg-card rounded-lg shadow-2xl shadow-muted/50 dark:shadow-background/50 p-8 text-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
            className="w-20 h-20 bg-gradient-to-br from-primary to-primary rounded-lg flex items-center justify-center mx-auto mb-6 shadow-lg shadow-primary/30"
          >
            <Mail className="w-10 h-10 text-white" />
          </motion.div>

          <h1 className="text-2xl font-bold text-foreground mb-2">Enter verification code</h1>
          <p className="text-muted-foreground mb-2">
            We sent a 6-digit code to
          </p>
          <div className="bg-muted dark:bg-muted rounded-lg px-4 py-3 mb-6">
            <p className="font-medium text-foreground break-all">{email}</p>
          </div>

          <div className="mb-6 flex justify-center">
            <InputOTP
              maxLength={6}
              value={code}
              onChange={setCode}
              disabled={isVerifying}
            >
              <InputOTPGroup>
                {Array.from({ length: 6 }).map((_, index) => (
                  <InputOTPSlot key={index} index={index} className="h-12 w-11 text-lg" />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </div>

          <Button
            onClick={() => verifyCode(code)}
            disabled={isVerifying || code.length !== 6}
            className="w-full h-12 bg-gradient-to-r from-primary to-primary hover:bg-primary/90 text-white font-semibold shadow-lg shadow-primary/30 mb-3"
          >
            {isVerifying ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Verifying...
              </>
            ) : (
              <>
                <ShieldCheck className="w-5 h-5 mr-2" />
                Verify email
              </>
            )}
          </Button>

          <Button
            variant="outline"
            onClick={handleResendVerification}
            disabled={isResending || resendCooldown > 0}
            className="w-full h-12 border-border dark:border-border"
          >
            {isResending ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Sending...
              </>
            ) : resendCooldown > 0 ? (
              <>
                <RefreshCw className="w-5 h-5 mr-2" />
                Resend in {resendCooldown}s
              </>
            ) : (
              <>
                <RefreshCw className="w-5 h-5 mr-2" />
                Resend code
              </>
            )}
          </Button>

          <p className="text-sm text-muted-foreground mt-6">
            Wrong email?{" "}
            <Link
              to="/signup"
              className="text-primary hover:text-primary dark:text-primary font-medium"
            >
              Sign up with a different email
            </Link>
          </p>
          <p className="text-xs text-muted-foreground mt-3">
            Check spam if the code does not arrive within a minute.
          </p>
        </div>

        <div className="mt-8 flex justify-center">
          <Logo size="md" href={null} />
        </div>
      </motion.div>
    </div>
  );
}
